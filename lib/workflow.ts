import { z } from 'zod';
import type { Review, Item } from './review';

const item = z.object({
  id: z.string(),
  category: z.string(),
  status: z.enum(['confirmed', 'unclear', 'missing']),
  detail: z.string(),
  quote: z.string(),
  note: z.string(),
  kind: z.enum(['deliverable', 'decision', 'exclusion']).optional(),
});
const conflict = z
  .object({
    title: z.string(),
    options: z.array(item).min(2),
    question: z.string().optional(),
    choice: z.string(),
    answer: z.string(),
    applied: z.boolean(),
  })
  .refine((c) => !c.applied || (c.answer.trim() && c.options.some((o) => o.id === c.choice)));
export type Conflict = z.infer<typeof conflict>;
export const draftSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  saved: z.number(),
  days: z.number().int().min(1).max(90),
  source: z.string().min(5).max(5000),
  tab: z.enum(['brief', 'questions', 'checklist']),
  drafts: z.object({
    brief: z.string().optional(),
    checklist: z.string().optional(),
    questions: z.string().optional(),
  }),
  review: z.object({
    items: z.array(item),
    questions: z.array(z.string()),
    warning: z.string(),
    method: z.enum(['rules', 'ai']).optional(),
    notice: z.string().optional(),
  }),
  first: z.number().int().nullable().optional(),
  conflicts: z.array(conflict),
});
export type Draft = z.infer<typeof draftSchema>;
export const expires = (d: Draft) => d.saved + d.days * 86400000;

export function prepare(review: Review) {
  const conflicts: Conflict[] = [];
  const taken = new Set<string>();
  function group(title: string, options: Item[]) {
    options.forEach((i) => taken.add(i.id));
    conflicts.push({ title, options, choice: '', answer: '', applied: false });
  }
  const dates = review.items.filter(
    (i) => i.category === 'Deadline' && i.status === 'unclear' && !i.id.startsWith('ai-'),
  );
  const dateOptions = dates.flatMap((i) => {
    const values =
      i.quote.match(
        /\b\d{1,2}(?:\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?|[/-]\d{1,2}(?:[/-]\d{2,4})?)\b/gi,
      ) ?? [];
    if (values.length < 2) return [{ ...i, detail: i.quote }];
    taken.add(i.id);
    return values.map((quote, n) => ({ ...i, id: i.id + '-' + n, quote, detail: quote }));
  });
  if (dateOptions.length > 1) group('Delivery date', dateOptions);
  const alternatives = new Set<string>();
  for (const i of review.items) {
    if (
      i.status !== 'unclear' ||
      !i.detail.startsWith('The client has offered alternatives.') ||
      taken.has(i.id)
    )
      continue;
    const options = review.items.filter((o) => o.quote === i.quote && o.detail === i.detail);
    if (options.length < 2) continue;
    group(
      'Project type',
      options.map((o) => ({ ...o, kind: 'deliverable', detail: o.category })),
    );
    alternatives.add(i.quote);
  }
  const scope = review.items.filter((i) => i.kind === 'deliverable' || i.kind === 'exclusion');
  const topics = new Map<string, Item[]>();
  for (const i of scope) {
    const title =
      i.category === 'Pages and features'
        ? i.detail.toLowerCase().replace(/^payments?$/, 'payments')
        : i.category;
    if (i.kind === 'deliverable') topics.set(title, [...(topics.get(title) ?? []), i]);
  }
  for (const [title, positive] of topics) {
    const pattern = new RegExp('\\b' + (title === 'payments' ? 'payments?' : title) + '\\b', 'i');
    const negatives = scope.filter(
      (i) =>
        i.kind === 'exclusion' &&
        (i.category === title || (i.category === 'Scope exclusions' && pattern.test(i.detail))),
    );
    if (!negatives.length) continue;
    group(title[0].toUpperCase() + title.slice(1), [
      ...positive,
      ...negatives.map((i) => ({ ...i, detail: 'Exclude ' + title })),
    ]);
  }
  return {
    conflicts,
    review: {
      ...review,
      items: review.items.filter((i) => !taken.has(i.id)),
      questions: review.questions.filter(
        (q) =>
          (dateOptions.length < 2 || !q.includes('calendar date')) &&
          ![...alternatives].some((quote) => q.includes('“' + quote + '”')),
      ),
    },
  };
}

export function project(review: Review, conflicts: Conflict[]) {
  const items = [...review.items];
  const decisions: string[] = [];
  for (const c of conflicts) {
    const selected = c.options.find((o) => o.id === c.choice);
    if (c.applied && selected) {
      items.push({ ...selected, status: 'confirmed' });
      decisions.push('• ' + c.title + ' — ' + c.answer + ' (Selected: “' + selected.quote + '”)');
    } else {
      items.push({
        ...c.options[0],
        kind: 'decision',
        status: 'unclear',
        category: c.title,
        detail:
          'Check with the client. Options include ' +
          c.options.map((o) => (o.category === 'Deadline' ? o.quote : o.detail)).join(' / '),
      });
    }
  }
  return { items, record: decisions.length ? '\n\nClient decisions\n' + decisions.join('\n') : '' };
}

export function ranked(review: Review, conflicts: Conflict[], first: number | null = null) {
  const rows = conflicts.flatMap((c, index) =>
    c.applied
      ? []
      : [
          {
            index: -index - 1,
            priority: 0,
            decision:
              c.title === 'Project type'
                ? 'Which product to build'
                : c.title === 'Delivery date'
                  ? 'Agreed delivery date'
                  : 'Whether to include ' + c.title.toLowerCase(),
            text:
              c.question ??
              (c.title === 'Project type'
                ? 'Which should we build first, ' +
                  c.options.map((o) => o.category.toLowerCase()).join(' or ') +
                  '?'
                : c.title === 'Delivery date'
                  ? 'Which of the proposed delivery dates should we use? ' +
                    c.options.map((o) => '“' + o.quote + '”').join(' or ')
                  : 'Should we include ' + c.title.toLowerCase() + ' in the first release?'),
          },
        ],
  );
  const rules: [RegExp, number, string][] = [
    [/payment|checkout|preorder|delivery option/i, 1, 'Which ordering features to build'],
    [/budget|cost|price/i, 1, 'What fits the available budget'],
    [/scope|pages|features|include|part of|screens|option/i, 1, 'What the first release includes'],
    [/calendar|deadline|when|launch|date/i, 1, 'When the first version is due'],
    [/complete|approv|accept/i, 2, 'How the client will sign off'],
    [/provide|supply|images|content|photos/i, 2, 'Who supplies the project materials'],
    [/style|visual|examples|design/i, 3, 'Which visual direction to follow'],
  ];
  review.questions.forEach((text, index) => {
    const match = rules.find(([re]) => re.test(text));
    rows.push({
      index,
      text,
      priority: match?.[1] ?? 2,
      decision: match?.[2] ?? 'Client clarification on ' + text.replace(/\?$/, ''),
    });
  });
  return rows.sort(
    (a, b) => Number(b.index === first) - Number(a.index === first) || a.priority - b.priority,
  );
}
