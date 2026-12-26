import { z } from 'zod';
import { featureName, findDates, topicOf, type Item, type Question, type Review, type Topic } from './review';

/* ---------- Saved draft format ---------- */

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

const topics = ['scope', 'timing', 'budget', 'platform', 'include', 'approval', 'content', 'style', 'other'] as const;
const question = z.object({
  id: z.string(),
  text: z.string(),
  topic: z.enum(topics),
  items: z.array(z.string()),
  subject: z.string().optional(),
});
const answer = z.object({ text: z.string(), scope: z.enum(['in', 'out']).optional() });
export type Answer = z.infer<typeof answer>;
export type Answers = Record<string, Answer>;
export type Votes = Record<string, 1 | -1>;

export const draftSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(80),
  saved: z.number(),
  days: z.number().int().min(1).max(90),
  auto: z.boolean().default(false),
  source: z.string().min(5).max(5000),
  tab: z.enum(['brief', 'questions', 'checklist']),
  drafts: z.object({
    brief: z.string().optional(),
    checklist: z.string().optional(),
    questions: z.string().optional(),
  }),
  review: z.object({
    items: z.array(item),
    // Drafts saved by the first Round 3 build stored questions as plain text.
    questions: z
      .array(z.union([question, z.string()]))
      .transform((all): Question[] =>
        all.map((q, n) => (typeof q === 'string' ? { id: `q-${n + 1}`, text: q, topic: topicOf(q), items: [] } : q)),
      ),
    warning: z.string(),
    method: z.enum(['rules', 'ai']).optional(),
    notice: z.string().optional(),
  }),
  first: z
    .union([z.string(), z.number()])
    .nullish()
    .transform((v) => (typeof v === 'string' ? v : null)),
  answers: z.record(z.string(), answer).default({}),
  conflicts: z.array(conflict),
});
export type Draft = z.infer<typeof draftSchema>;
export const expires = (d: Pick<Draft, 'saved' | 'days'>) => d.saved + d.days * 86400000;

/* ---------- Competing statements ---------- */

export function prepare(review: Review) {
  const conflicts: Conflict[] = [];
  const taken = new Set<string>();
  function group(title: string, options: Item[]) {
    options.forEach((i) => taken.add(i.id));
    conflicts.push({ title, options, choice: '', answer: '', applied: false });
  }
  const own = review.items.filter((i) => !i.id.startsWith('ai-'));

  const dates = own.filter((i) => i.category === 'Deadline' && i.status === 'unclear');
  const dateOptions = dates.flatMap((i) => {
    const values = findDates(i.quote);
    if (new Set(values.map((v) => v.key)).size < 2) return [{ ...i, detail: i.quote }];
    return values.map((v, n) => ({ ...i, id: i.id + '-' + n, quote: v.text, detail: v.text }));
  });
  if (dateOptions.length > 1) {
    dates.forEach((i) => taken.add(i.id));
    group('Delivery date', dateOptions);
  }

  const budgets = own.filter((i) => i.category === 'Budget' && i.status === 'unclear' && i.note.includes('competing'));
  if (budgets.length > 1) group('Budget', budgets);

  for (const i of own) {
    if (i.status !== 'unclear' || !i.detail.startsWith('The client has offered alternatives.') || taken.has(i.id)) continue;
    const options = own.filter((o) => o.quote === i.quote && o.detail === i.detail);
    if (options.length < 2) continue;
    group('Project type', options.map((o) => ({ ...o, kind: 'deliverable', detail: o.category })));
  }

  // The same thing both requested and excluded.
  const subject = (i: Item) => (i.category === 'Pages and features' ? featureName(i.detail) : i.category);
  const topicItems = new Map<string, Item[]>();
  for (const i of own)
    if (i.kind === 'deliverable') topicItems.set(subject(i), [...(topicItems.get(subject(i)) ?? []), i]);
  for (const [title, wanted] of topicItems) {
    const refused = own.filter(
      (i) =>
        i.kind === 'exclusion' &&
        (i.category === title ||
          (i.category === 'Scope exclusions' &&
            (featureName(i.detail) === title || i.detail.toLowerCase().endsWith(' ' + title.toLowerCase())))),
    );
    if (!refused.length) continue;
    group(title[0].toUpperCase() + title.slice(1), [
      ...wanted,
      ...refused.map((i) => ({ ...i, detail: 'Exclude ' + title })),
    ]);
  }

  return {
    conflicts,
    review: {
      ...review,
      items: review.items.filter((i) => !taken.has(i.id)),
      // A question whose findings all moved into a conflict is asked there instead.
      questions: review.questions.filter((q) => !q.items.length || q.items.some((id) => !taken.has(id))),
    },
  };
}

/* ---------- Applying the client's decisions ---------- */

const answerCategory: Record<Topic, string> = {
  scope: 'Pages and features',
  timing: 'Deadline',
  budget: 'Budget',
  platform: 'Platform',
  include: 'Scope decision',
  approval: 'Approval',
  content: 'Content owner',
  style: 'Style',
  other: 'Client answer',
};

function fromAnswer(q: Question, a: Answer): Item[] {
  const base = { status: 'confirmed' as const, quote: '', note: 'Recorded from the client’s answer.', answered: true };
  const text = a.text.trim();
  if (q.topic === 'include') {
    const name = q.subject ?? 'This item';
    const detail = name[0].toUpperCase() + name.slice(1) + (text ? ` – ${text}` : '');
    return [
      { ...base, id: 'answer-' + q.id, category: 'Pages and features', detail, kind: a.scope === 'out' ? 'exclusion' : 'deliverable' },
    ];
  }
  // One task for each page or feature the client lists.
  if (q.topic === 'scope')
    return text
      .split(/\r?\n|,|;/)
      .map((part) => part.trim().replace(/^(?:[-•*]|and\s)\s*/i, '').replace(/\.$/, ''))
      .filter(Boolean)
      .map((detail, n) => ({
        ...base,
        id: `answer-${q.id}-${n}`,
        category: 'Pages and features',
        detail: detail[0].toUpperCase() + detail.slice(1),
        kind: 'deliverable' as const,
      }));
  return [
    {
      ...base,
      id: 'answer-' + q.id,
      category: answerCategory[q.topic],
      detail: q.topic === 'other' ? `${q.text} ${text}` : text,
      kind: 'decision',
    },
  ];
}

export function project(review: Review, conflicts: Conflict[], answers: Answers = {}) {
  const answered = review.questions.filter((q) => answers[q.id]);
  const settled = new Set(answered.flatMap((q) => q.items));
  const items: Item[] = review.items.filter((i) => !settled.has(i.id));
  const decisions: string[] = [];
  for (const c of conflicts) {
    const selected = c.options.find((o) => o.id === c.choice);
    if (c.applied && selected) {
      items.push({ ...selected, status: 'confirmed' });
      decisions.push('• ' + c.title + ' — ' + c.answer.trim() + ' (Selected: “' + selected.quote + '”)');
    } else {
      items.push({
        ...c.options[0],
        kind: 'decision',
        status: 'unclear',
        category: c.title,
        detail: 'Competing statements: ' + c.options.map((o) => '“' + (c.title === 'Project type' ? o.detail : o.quote) + '”').join(' or '),
      });
    }
  }
  for (const q of answered) items.push(...fromAnswer(q, answers[q.id]));
  return { items, record: decisions.length ? '\n\nClient decisions\n' + decisions.join('\n') : '' };
}

/* ---------- Question order ---------- */

const topicInfo: Record<Topic, { priority: number; decision: string }> = {
  scope: { priority: 1, decision: 'What the first release includes' },
  timing: { priority: 1, decision: 'When the first version is due' },
  budget: { priority: 1, decision: 'How much work the quote can cover' },
  platform: { priority: 1, decision: 'Which devices to build and test for' },
  include: { priority: 1, decision: 'Whether this goes into the checklist' },
  approval: { priority: 2, decision: 'How the client will sign off' },
  content: { priority: 2, decision: 'Who supplies the project materials' },
  other: { priority: 2, decision: 'A detail the client needs to clarify' },
  style: { priority: 3, decision: 'Which visual direction to follow' },
};
// Feedback on a known topic carries over to later reviews. One-off questions are remembered only for this one.
export const voteKey = (q: { id: string; topic: Topic | 'conflict' }) => (q.topic === 'other' ? 'once:' + q.id : q.topic);

export type Row = { id: string; text: string; topic: Topic | 'conflict'; priority: number; decision: string; subject?: string };

export function ranked(review: Review, conflicts: Conflict[], first: string | null = null, answers: Answers = {}, votes: Votes = {}) {
  const open = new Set(review.items.filter((i) => i.status !== 'confirmed').map((i) => i.id));
  const rows: Row[] = [];
  conflicts.forEach((c, n) => {
    if (c.applied) return;
    const quotes = c.options.map((o) => '“' + o.quote.replace(/[.!]$/, '') + '”').join(' or ');
    const [decision, text] =
      c.title === 'Project type'
        ? ['Which product to build', 'Which should we build first: ' + c.options.map((o) => o.category.toLowerCase()).join(' or ') + '?']
        : c.title === 'Delivery date'
          ? ['Agreed delivery date', 'Which delivery date should we use: ' + quotes + '?']
          : c.title === 'Budget'
            ? ['Which budget the quote must fit', 'Which budget is correct: ' + quotes + '?']
            : ['Whether to include ' + c.title.toLowerCase(), 'Should we include ' + c.title.toLowerCase() + ' in the first release?'];
    rows.push({ id: 'conflict-' + n, topic: 'conflict', priority: 0, decision, text: c.question ?? text });
  });
  for (const q of review.questions) {
    // Hide questions already answered, or settled by editing or removing the finding.
    if (answers[q.id] || (q.items.length && !q.items.some((id) => open.has(id)))) continue;
    rows.push({ id: q.id, topic: q.topic, text: q.text, subject: q.subject, ...topicInfo[q.topic] });
  }
  // Conflicts block a quote, so they stay on top. After that, feedback outweighs the built-in order.
  const weight = (r: Row) => {
    if (r.topic === 'conflict') return -100;
    return r.priority - 10 * (votes[voteKey(r)] ?? 0);
  };
  return rows.sort((a, b) => Number(b.id === first) - Number(a.id === first) || weight(a) - weight(b));
}

/* ---------- Is there enough to quote? ---------- */

export function readiness(items: Item[], conflicts: Conflict[]) {
  const blockers: string[] = [];
  const clashes = conflicts.filter((c) => !c.applied).length;
  if (clashes) blockers.push(clashes === 1 ? '1 conflict to settle' : `${clashes} conflicts to settle`);
  if (!items.some((i) => i.status === 'confirmed' && i.kind === 'deliverable')) blockers.push('no confirmed deliverable');
  const open = (names: string[]) => items.some((i) => i.status !== 'confirmed' && names.includes(i.category));
  if (open(['Pages and features', 'Sizes and formats', 'Scope', 'Platform', 'Reference product'])) blockers.push('scope');
  if (open(['Deadline', 'Timeline'])) blockers.push('delivery date');
  if (open(['Budget']) && !conflicts.some((c) => c.title === 'Budget' && !c.applied)) blockers.push('budget');
  return { ready: !blockers.length, blockers };
}
