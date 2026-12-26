import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';
const { prepare, project, ranked, readiness, draftSchema, expires } = load('workflow');
const { reviewRequest, makeBrief, makeChecklist, requestSchema } = load('review');

test('conflicting scope requires a choice and can be reopened', () => {
  const { review, conflicts } = prepare(
    reviewRequest('Build a website. Include payments. Do not add payments.'),
  );
  const checklist = () => makeChecklist(project(review, conflicts).items);
  assert.doesNotMatch(checklist(), /☐ payments/i);
  const c = conflicts[0];
  Object.assign(c, { choice: c.options[0].id, answer: 'Yes, at launch', applied: true });
  assert.match(checklist(), /☐ payments/i);
  assert.match(project(review, conflicts).record, /Yes, at launch/);
  c.applied = false;
  assert.doesNotMatch(checklist(), /☐ payments/i);
});
test('dates in one sentence have separate choices', () => {
  const { conflicts } = prepare(reviewRequest('Launch on 2 January or 5 January.'));
  assert.deepEqual(
    conflicts[0].options.map((o) => o.quote),
    ['2 January', '5 January'],
  );
});
test('priorities respond to user feedback and resolution', () => {
  const { review, conflicts } = prepare(
    reviewRequest('Build a modern website. Launch by 2 January. Launch by 6 January.'),
  );
  assert.equal(ranked(review, conflicts)[0].priority, 0);
  const last = ranked(review, conflicts).at(-1);
  assert.equal(last.priority, 3);
  assert.equal(ranked(review, conflicts, last.id)[0].text, last.text);
  conflicts[0].applied = true;
  assert.ok(ranked(review, conflicts).every((q) => q.priority > 0 && q.decision));
});
test('reject invalid requests and broken local records', () => {
  for (const text of ['   ', 'a'.repeat(5001)])
    assert.equal(requestSchema.safeParse({ text }).success, false);
  assert.equal(draftSchema.safeParse({ source: 'broken' }).success, false);
});

test('choosing a product replaces the open choice with a single deliverable', () => {
  const { review, conflicts } = prepare(reviewRequest('Build a website or mobile app. Add a Contact page.'));
  const c = conflicts[0];
  assert.equal(c.title, 'Project type');
  Object.assign(c, { choice: c.options[1].id, answer: 'Mobile only', applied: true });
  const list = makeChecklist(project(review, conflicts).items);
  assert.match(list, /Mobile app/);
  assert.doesNotMatch(list, /Website/);
  assert.ok(!ranked(review, conflicts).some((q) => q.text.includes('website')));
});
test('resolving payments preserves the separate analytics exclusion', () => {
  const { review, conflicts } = prepare(
    reviewRequest('Include payments. Do not add payments and analytics.'),
  );
  assert.equal(conflicts.length, 1);
  assert.ok(review.items.some((i) => i.kind === 'exclusion' && i.detail === 'Exclude analytics'));
});
test('a requested website with a by-date has a deadline', () => {
  const { items } = reviewRequest('Build a website by 12 March.');
  assert.ok(items.some((i) => i.category === 'Deadline' && i.status === 'confirmed'));
});

const answerTo = (review, topic, a) => ({ [review.questions.find((q) => q.topic === topic).id]: a });

test('a recorded answer settles its finding and can be reopened', () => {
  const { review, conflicts } = prepare(reviewRequest('Build a website quickly.'));
  const answers = {
    ...answerTo(review, 'scope', { text: 'Home\nMenu, Contact' }),
    ...answerTo(review, 'timing', { text: '15 March 2027' }),
  };
  const { items } = project(review, conflicts, answers);
  assert.match(makeChecklist(items), /☐ Home\n☐ Menu\n☐ Contact/);
  assert.match(makeBrief(items, []), /Deadline: 15 March 2027 \(Client’s answer\)/);
  assert(!items.some((i) => i.category === 'Timeline'));
  assert(!ranked(review, conflicts, null, answers).some((r) => r.topic === 'timing'));
  assert(ranked(review, conflicts).some((r) => r.topic === 'timing'));
  assert.doesNotMatch(makeChecklist(project(review, conflicts).items), /☐ Menu/);
});

test('an optional feature can be placed in or out of scope', () => {
  const { review, conflicts } = prepare(reviewRequest('Build a website. Maybe add a newsletter later.'));
  const list = (scope) => project(review, conflicts, answerTo(review, 'include', { text: '', scope })).items;
  assert.match(makeChecklist(list('in')), /☐ Newsletter/);
  assert.doesNotMatch(makeChecklist(list('out')), /Newsletter/);
  assert.match(makeBrief(list('out'), []), /Out of scope\n• Newsletter/);
});

test('feedback moves questions up or down but never above a conflict', () => {
  const { review, conflicts } = prepare(reviewRequest('Build a modern website. Launch by 2 January. Launch by 6 January.'));
  const order = (votes) => ranked(review, conflicts, null, {}, votes).map((r) => r.topic);
  assert.equal(order({}).at(-1), 'style');
  assert.deepEqual(order({ style: 1 }).slice(0, 2), ['conflict', 'style']);
  assert.equal(order({ scope: -1 }).at(-1), 'scope');
});

test('a review is ready to quote only when scope, date and budget are settled', () => {
  const { review, conflicts } = prepare(reviewRequest('Build a website.'));
  assert.equal(readiness(review.items, conflicts).ready, false);
  const answers = {
    ...answerTo(review, 'scope', { text: 'Home' }),
    ...answerTo(review, 'timing', { text: '1 March' }),
    ...answerTo(review, 'budget', { text: '₹20,000' }),
  };
  assert.deepEqual(readiness(project(review, conflicts, answers).items, conflicts).blockers, []);
});

test('competing budgets need a decision', () => {
  const { conflicts } = prepare(reviewRequest('Build a website. Budget 20k. Actually budget is 50k max.'));
  assert.deepEqual(conflicts.map((c) => c.title), ['Budget']);
});

test('drafts saved by the earlier version still open', () => {
  const { review, conflicts } = prepare(reviewRequest('Build a website.'));
  const old = {
    id: '3f0b1f0e-8b1a-4c57-9f0e-2f4f3c0f9a11',
    name: 'Old',
    saved: 1000,
    days: 7,
    source: 'Build a website.',
    tab: 'brief',
    drafts: {},
    review: { ...review, questions: ['What calendar date do you need?'] },
    first: 2,
    conflicts,
  };
  const d = draftSchema.parse(old);
  assert.equal(d.review.questions[0].topic, 'timing');
  assert.deepEqual([d.first, d.answers, d.auto], [null, {}, false]);
  assert.equal(expires(d), 1000 + 7 * 86400000);
});
