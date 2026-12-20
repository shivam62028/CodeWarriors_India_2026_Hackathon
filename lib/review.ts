import { z } from 'zod';

export const requestSchema = z.object({ text: z.string().trim().min(5, 'Add a request of at least 5 characters.').max(5000, 'Keep the request under 5,000 characters.') });
export type Status = 'confirmed' | 'unclear' | 'missing';
export type Item = { id: string; category: string; status: Status; detail: string; quote: string; note: string; kind?: 'deliverable' | 'decision' };
export type Review = { items: Item[]; questions: string[]; warning: string };

const outputs = [
  { category: 'Website', pattern: /\b(?:website|web site|landing page|web app|portal)\b/i, detail: 'A website or web page is requested.' },
  { category: 'Mobile app', pattern: /\b(?:mobile app|android app|ios app|iphone app)\b/i, detail: 'A mobile app is requested.' },
  { category: 'Dashboard', pattern: /\b(?:dashboard|admin panel)\b/i, detail: 'A dashboard is requested.' },
  { category: 'Online store', pattern: /\b(?:e-commerce|ecommerce|online store|shopify store)\b/i, detail: 'An online store is requested.' },
  { category: 'Logo', pattern: /\b(?:logo|brand identity)\b/i, detail: 'A logo or brand identity is requested.' },
  { category: 'API', pattern: /\b(?:api|backend service)\b/i, detail: 'An API or backend service is requested.' },
];
const vague = [
  { category: 'Style', pattern: /\b(?:modern|clean|beautiful|professional|sleek|premium)\b/i, detail: 'Visual style needs examples or preferences.', note: 'The adjective does not define a specific design.' },
  { category: 'Timeline', pattern: /\b(?:quickly|asap|soon|urgent|fast)\b/i, detail: 'Timing needs a calendar date.', note: 'The phrase does not specify a deadline.' },
  { category: 'Scope', pattern: /\b(?:simple|basic|full[- ]featured|everything|etc\.)\b/i, detail: 'Scope needs specific inclusions and exclusions.', note: 'The phrase can mean different things to each person.' },
];
const add = (items: Item[], item: Omit<Item, 'id'>) => items.push({ ...item, id: `item-${items.length + 1}` });

const datePattern = /\b(?:by|before|on|due(?:\s+on)?)\s+(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?)\b/i;
const tentative = /\b(?:maybe|might|possibly|optional|could (?:add|include|need)|if possible|if time allows|later|not sure)\b/i;
const negative = /\b(?:no|not|never|exclude|excluded|without|skip|avoid|remove|unnecessary|out of scope)\b|n['’]t\b/i;
const directRequest = /\b(?:build|create|design|develop|need|want|add|include|deliver|redesign|make|set up|launch)\b/i;
const existing = /\b(?:existing|current|already have|own|example|reference)\b/i;
const scopePatterns = [
  /\b(?:home|about(?: us)?|contact(?: us)?|services|pricing|menu|product|booking|faq|gallery|blog)\s+page\b/i,
  /\b(?:contact|booking|registration|sign[- ]?up|feedback|quote|enquiry|inquiry)\s+form\b/i,
  /\b(?:payments?|checkout|search|authentication|user accounts|analytics|notifications|file uploads?)\b/i,
];

export function reviewRequest(text: string): Review {
  const items: Item[] = [];
  const clauses = text.split(/(?<=[.!?;])\s+|\r?\n+/).map(part => part.trim()).filter(Boolean);
  const seen = new Set<string>();
  const dates: string[] = [];
  let scopeFound = false;
  let contentFound = false;
  let approvalFound = false;

  for (const clause of clauses) {
    const choice = /\b(?:or|either|and\/or)\b/i.test(clause);
    const uncertain = tentative.test(clause) || clause.endsWith('?') || choice;
    const excluded = negative.test(clause);
    const isRequest = directRequest.test(clause) && !existing.test(clause);
    for (const output of outputs) {
      if (!output.pattern.test(clause)) continue;
      const key = output.category + ':' + clause.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (excluded || uncertain || !isRequest) {
        add(items, { category: output.category, status: 'unclear', detail: choice ? 'The client has offered alternatives. Ask which option to build.' : 'Clarify whether this belongs in scope.', quote: clause, note: 'The wording does not establish a firm deliverable.', kind: 'decision' });
      } else {
        add(items, { category: output.category, status: 'confirmed', detail: output.detail, quote: clause, note: 'The request names this deliverable.', kind: 'deliverable' });
      }
    }
    const scope = scopePatterns.flatMap(pattern => Array.from(clause.matchAll(new RegExp(pattern.source, 'gi')), match => match[0]));
    if (scope.length) {
      const safe = !uncertain && !excluded && isRequest;
      const included = safe ? [...new Set(scope)].join(', ') : '';
      scopeFound ||= safe;
      add(items, { category: excluded ? 'Scope exclusions' : 'Pages and features', status: safe ? 'confirmed' : 'unclear', detail: safe ? included : 'Confirm which of these items are in or out of scope.', quote: clause, note: 'Review the wording before sharing.', kind: safe ? 'deliverable' : 'decision' });
    }
    if (/\b(?:I|we|client|you)\s+(?:will\s+)?(?:provide|supply|send)\s+(?:the\s+)?(?:content|text|images|photos|copy)\b/i.test(clause)) {
      contentFound ||= !uncertain && !excluded;
      add(items, { category: 'Content owner', status: uncertain || excluded ? 'unclear' : 'confirmed', detail: clause, quote: clause, note: 'Responsibility is drawn from the source wording.', kind: 'decision' });
    }
    if (/\b(?:approved when|complete when|acceptance criteria\s*:)\s*\S/i.test(clause) && !uncertain && !excluded) {
      approvalFound = true;
      add(items, { category: 'Approval', status: 'confirmed', detail: clause, quote: clause, note: 'The request states a condition for approval.', kind: 'decision' });
    }
    if (datePattern.test(clause)) dates.push(clause);
  }
  const dateValues = new Set(dates.flatMap(clause => Array.from(clause.matchAll(new RegExp(datePattern.source, 'gi')), match =>
    match[0].toLowerCase().replace(/^(?:by|before|on|due(?:\s+on)?)\s+/, ''))));
  const datesConflict = dateValues.size > 1;
  let hasDeadline = false;
  for (const clause of new Set(dates)) {
    const firm = !tentative.test(clause) && !negative.test(clause) && !/\b(?:or|either)\b/i.test(clause) && !clause.endsWith('?') && !datesConflict;
    hasDeadline ||= firm;
    const quote = clause.match(datePattern)![0];
    add(items, { category: 'Deadline', status: firm ? 'confirmed' : 'unclear', detail: firm ? quote : 'Ask the client to confirm the delivery date.', quote: clause, note: firm ? 'Check the year and time zone if they are missing.' : 'The request gives tentative or competing dates.', kind: 'decision' });
  }
  for (const term of vague) {
    const match = text.match(term.pattern);
    if (match) add(items, { category: term.category, status: 'unclear', detail: term.detail, quote: match[0], note: term.note });
  }
  const missing: [string, string, string][] = [
    ['Pages and features', 'Pages, screens, and key actions are to be confirmed.', 'Which pages or screens and key actions are required?'],
    ['Content owner', 'Who supplies text, images, and other assets is to be confirmed.', 'Who will provide the text, images, and other content?'],
    ['Deadline', 'A delivery date is to be confirmed.', 'What calendar date do you need the first usable version?'],
    ['Approval', 'Acceptance criteria are to be confirmed.', 'How will you decide that the work is complete?'],
  ];
  const scopeChoices = items.filter(item => item.status === 'unclear' && item.detail.startsWith('The client has offered alternatives.'));
  const questions: string[] = [...new Set(scopeChoices.map(item => item.quote))]
    .map(quote => `Which option should be in scope for “${quote}”?`);
  for (const [category, detail, question] of missing) {
    const resolved = category === 'Deadline' ? hasDeadline : category === 'Content owner' ? contentFound : category === 'Pages and features' ? scopeFound : approvalFound;
    if (resolved && !items.some(item => item.category === category && item.status === 'unclear')) continue;
    if (!items.some(item => item.category === category && item.status === 'unclear')) {
      add(items, { category, status: 'missing', detail, quote: '', note: 'To be confirmed with the client.' });
    }
    questions.push(question);
  }
  if (items.some(i => i.category === 'Style' && i.status === 'unclear')) questions.push('Can you share 2–3 examples or describe the style you want?');
  if (items.some(i => i.category === 'Timeline' && i.status === 'unclear') && !questions.some(q => q.includes('calendar date'))) questions.unshift('What calendar date do you need the first usable version?');
  if (items.some(i => i.category === 'Scope' && i.status === 'unclear')) questions.push('What is included in “simple” or “full featured” for this project?');
  const knownCategories = new Set([...missing.map(([category]) => category), 'Style', 'Timeline', 'Scope']);
  for (const item of items) {
    if (item.status !== 'unclear' || knownCategories.has(item.category) || scopeChoices.includes(item)) continue;
    const question = item.category === 'Scope exclusions'
      ? 'Can you confirm which features should stay out of scope?'
      : `Should ${item.category.toLowerCase()} be part of this project?`;
    if (!questions.includes(question)) questions.push(question);
  }
  return { items, questions: questions.slice(0, 7), warning: items.some(i => i.status === 'confirmed' && i.kind === 'deliverable') ? '' : 'No definite deliverable was found. Confirm what the client wants before sharing.' };
}

export function hasValidEvidence(text: string, item: Item) { return item.status === 'missing' ? !item.quote : Boolean(item.quote && text.includes(item.quote)); }
export function makeBrief(items: Item[], questions: string[]) {
  const lines = ['PROJECT BRIEF', '', 'Confirmed requirements', ...items.filter(i => i.status === 'confirmed').map(i => `• ${i.detail} (Source: “${i.quote}”)`), '', 'Open decisions', ...items.filter(i => i.status !== 'confirmed').map(i => `• ${i.category}: ${i.detail} — To be confirmed`), '', 'Questions for the client', ...questions.map((q, n) => `${n + 1}. ${q}`)];
  return lines.join('\n');
}
export function makeChecklist(items: Item[]) {
  const deliverables = items.filter(i => i.status === 'confirmed' && i.kind === 'deliverable');
  const open = [...new Set(items.filter(item => item.status !== 'confirmed').map(item => item.category))];
  return ['DELIVERABLES CHECKLIST', ...deliverables.map(i => `☐ ${i.detail}`),
    ...(deliverables.length ? [] : ['No deliverables confirmed yet.']),
    ...(open.length ? ['', 'Check with the client', ...open.map(category => `• ${category}: To be confirmed`)] : [])].join('\n');
}
