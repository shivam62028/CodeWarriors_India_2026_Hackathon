import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../lib/review.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const module = { exports: {} };
new Function('require', 'module', 'exports', js)(requireShim, module, module.exports);
function requireShim(name) { if (name === 'zod') return requireZod(); throw Error(name); }
function requireZod() { return { z: { object: () => ({}) , enum: () => ({ optional: () => ({}) }), string: () => ({ trim: () => ({ min: () => ({ max: () => ({}) }) }) }) } }; }
const { reviewRequest, hasValidEvidence, makeBrief, makeChecklist } = module.exports;

test('vague wording stays unclear and every supported item has a source quote', () => {
  const text = 'Build a modern website quickly.';
  const result = reviewRequest(text);
  assert(result.items.some(i => i.category === 'Website' && i.status === 'confirmed'));
  assert(result.items.some(i => i.category === 'Style' && i.status === 'unclear'));
  assert(result.items.some(i => i.category === 'Timeline' && i.status === 'unclear'));
  assert(result.items.every(i => hasValidEvidence(text, i)));
  assert(!result.items.some(i => i.status === 'confirmed' && /date|style/i.test(i.category)));
});

test('removing an item changes generated outputs', () => {
  const result = reviewRequest('Build a website and logo.');
  const filtered = result.items.filter(i => i.category !== 'Logo');
  assert.match(makeBrief(result.items, result.questions), /logo/i);
  assert.doesNotMatch(makeBrief(filtered, result.questions), /^• A logo/m);
  assert.doesNotMatch(makeChecklist(filtered), /logo/i);
});

test('extracts explicitly requested pages and separates handoff details from deliverables', () => {
  const text = 'Build a Home page and a Contact page. We will supply the copy. Launch by 15 January.';
  const { items } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  assert.match(makeChecklist(items), /☐ Home page\n☐ Contact page/);
  assert.doesNotMatch(makeChecklist(items), /January|supply/);
  assert(items.some(item => item.category === 'Deadline' && item.status === 'confirmed'));
  assert(items.some(item => item.category === 'Content owner' && item.status === 'confirmed'));
});

test('competing dates and excluded or tentative features stay out of commitments', () => {
  const text = 'Launch on 5 January. Actually, we might need it on 2 January. Do not add payments. Maybe add a booking form later.';
  const { items, questions } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  assert.equal(items.filter(item => item.category === 'Deadline' && item.status === 'unclear').length, 2);
  assert(!items.some(item => item.status === 'confirmed' && item.kind === 'deliverable'));
  assert.doesNotMatch(makeChecklist(items), /payments|booking/);
  assert(questions.some(question => /calendar date/.test(question)));
});

test('explicit exclusions stay in the brief and out of the deliverables checklist', () => {
  const text = 'Build a website, but do not add payments. Add a Contact page. It is complete when the contact form sends an email.';
  const { items, questions } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  const checklist = makeChecklist(items);
  assert.match(checklist, /☐ A website/);
  assert.match(checklist, /☐ Contact page/);
  assert.doesNotMatch(checklist, /payments|contact form/i);
  assert.match(makeBrief(items, questions), /Out of scope\n• do not add payments/);
  assert(!questions.some(question => /decide that the work is complete/.test(question)));
});

test('meeting and asset dates do not become a project deadline', () => {
  const { items, questions } = reviewRequest('Build a website. Meet on 10 January. We will supply the photos by 15 January.');
  assert(items.some(item => item.category === 'Content owner' && item.status === 'confirmed'));
  assert(items.some(item => item.category === 'Deadline' && item.status === 'missing'));
  assert(!items.some(item => item.category === 'Deadline' && item.status === 'confirmed'));
  assert(questions.some(question => /calendar date/.test(question)));
});

test('alternative deliverables become a client question and stay open in the checklist', () => {
  const text = 'Build a website or mobile app. Create a Contact page.';
  const { items, questions } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  assert(!items.some(item => item.status === 'confirmed' && ['Website', 'Mobile app'].includes(item.category)));
  assert.match(questions[0], /Which option.*website or mobile app/i);
  const checklist = makeChecklist(items);
  assert.match(checklist, /Contact page/);
  assert.match(checklist, /Website: To be confirmed/);
  assert.match(checklist, /Mobile app: To be confirmed/);
});

test('a tentative add-on does not weaken a firm deliverable in the same sentence', () => {
  const text = 'Build a website and maybe add payments later.';
  const { items } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  assert(items.some(item => item.category === 'Website' && item.status === 'confirmed'));
  assert.match(makeChecklist(items), /☐ A website/);
  assert.doesNotMatch(makeChecklist(items), /☐ payments/i);
});

test('a firm request and an exclusion stay separate without punctuation', () => {
  const text = 'Build a website without payments.';
  const { items, questions } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  assert(items.some(item => item.category === 'Website' && item.status === 'confirmed'));
  assert.match(makeBrief(items, questions), /Out of scope\n• without payments/);
  assert.doesNotMatch(makeChecklist(items), /payments/i);
});
