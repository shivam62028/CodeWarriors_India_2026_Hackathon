import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

function load(name) {
  const source = readFileSync(new URL('../lib/' + name + '.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function('exports', 'require', outputText)(exports, createRequire(import.meta.url));
  return exports;
}
const { prepare, project, ranked, draftSchema } = load('workflow');
const { reviewRequest, makeChecklist, requestSchema } = load('review');

test('conflicting scope requires a choice and can be reopened', () => {
  const { review, conflicts } = prepare(
    reviewRequest('Build a website. Include payments. Do not add payments.'),
  );
  const checklist = () => makeChecklist(project(review, conflicts).items);
  assert.doesNotMatch(checklist(), /☐ payments/);
  const c = conflicts[0];
  Object.assign(c, { choice: c.options[0].id, answer: 'Yes, at launch', applied: true });
  assert.match(checklist(), /☐ payments/);
  assert.match(project(review, conflicts).record, /Yes, at launch/);
  c.applied = false;
  assert.doesNotMatch(checklist(), /☐ payments/);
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
  assert.equal(ranked(review, conflicts, last.index)[0].text, last.text);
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
