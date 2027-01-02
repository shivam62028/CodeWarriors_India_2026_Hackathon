import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { load } from './load.mjs';
const { reviewWithAi } = load('ai-review');

const text = 'Need a website for our bakery. Customers can order cakes online.';
const item = { category: 'Delivery', detail: 'Ask whether cakes are delivered.', quote: 'order cakes online' };
const reply = (value) => Response.json({ candidates: [{ content: { parts: [{ text: typeof value === 'string' ? value : JSON.stringify(value) }] } }] });
const failure = (status) => Response.json({ error: { message: 'Not available' } }, { status });

// Stands in for Gemini: each call takes the next reply. Returns the models that were asked.
const realFetch = globalThis.fetch;
function gemini(...replies) {
  const asked = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url).match(/models\/([^:]+):/)[1]);
    const next = replies.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return asked;
}
const suggested = (review) => review.items.filter((i) => i.id.startsWith('ai-'));

beforeEach(() => (process.env.GEMINI_API_KEY = 'test'));
afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.GEMINI_API_KEY;
});

test('AI questions are accepted as text or as objects', async () => {
  gemini(reply({ items: [item], questions: ['Do you deliver?', { question: 'Which areas?' }, { text: 'Who bakes on Sunday?' }, { id: 1 }, null] }));
  const review = await reviewWithAi(text);
  assert.equal(review.method, 'ai');
  const asked = review.questions.map((q) => q.text);
  for (const q of ['Do you deliver?', 'Which areas?', 'Who bakes on Sunday?']) assert(asked.includes(q), q);
  assert.equal(suggested(review)[0].status, 'unclear');
});

test('one bad AI suggestion does not lose the others', async () => {
  gemini(reply({ items: [{ category: 'Broken' }, { ...item, quote: 'invented words' }, item] }));
  assert.deepEqual(suggested(await reviewWithAi(text)).map((i) => i.quote), [item.quote]);
});

test('a second model is asked when the first is unavailable or unreadable', async () => {
  for (const first of [failure(503), failure(404), failure(429), new Error('timed out'), reply('{"items": [')]) {
    const asked = gemini(first, reply({ items: [item], questions: [] }));
    assert.equal(suggested(await reviewWithAi(text)).length, 1);
    assert.equal(new Set(asked).size, 2);
  }
  // Both busy: the first model gets one more try.
  const asked = gemini(failure(503), failure(503), reply({ items: [item], questions: [] }));
  assert.equal(suggested(await reviewWithAi(text)).length, 1);
  assert.equal(asked[2], asked[0]);
});

test('the review fails cleanly when no model answers or the key is refused', async () => {
  gemini(failure(503), failure(503), failure(503));
  await assert.rejects(reviewWithAi(text), /503/);
  const asked = gemini(failure(403));
  await assert.rejects(reviewWithAi(text), /403/);
  assert.equal(asked.length, 1);
});
