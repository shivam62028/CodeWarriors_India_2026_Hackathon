import assert from 'node:assert/strict';
import test from 'node:test';
import { load } from './load.mjs';
const { reviewRequest, hasValidEvidence, makeBrief, makeChecklist, makeMessage, findDates } = load('review');
const texts = (questions) => questions.map((q) => q.text);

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
  assert.match(makeBrief(result.items, texts(result.questions)), /logo/i);
  assert.doesNotMatch(makeBrief(filtered, texts(result.questions)), /^• A logo/m);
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
  assert(questions.some(question => /calendar date/.test(question.text)));
});

test('explicit exclusions stay in the brief and out of the deliverables checklist', () => {
  const text = 'Build a website, but do not add payments. Add a Contact page. It is complete when the contact form sends an email.';
  const { items, questions } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  const checklist = makeChecklist(items);
  assert.match(checklist, /☐ A website/);
  assert.match(checklist, /☐ Contact page/);
  assert.doesNotMatch(checklist, /payments|contact form/i);
  assert.match(makeBrief(items, texts(questions)), /Out of scope\n• do not add payments/);
  assert(!questions.some(question => /decide that the work is complete/.test(question.text)));
});

test('meeting and asset dates do not become a project deadline', () => {
  const { items, questions } = reviewRequest('Build a website. Meet on 10 January. We will supply the photos by 15 January.');
  assert(items.some(item => item.category === 'Content owner' && item.status === 'confirmed'));
  assert(items.some(item => item.category === 'Deadline' && item.status === 'missing'));
  assert(!items.some(item => item.category === 'Deadline' && item.status === 'confirmed'));
  assert(questions.some(question => /calendar date/.test(question.text)));
});

test('alternative deliverables become a client question and stay open in the checklist', () => {
  const text = 'Build a website or mobile app. Create a Contact page.';
  const { items, questions } = reviewRequest(text);
  assert(items.every(item => hasValidEvidence(text, item)));
  assert(!items.some(item => item.status === 'confirmed' && ['Website', 'Mobile app'].includes(item.category)));
  assert.match(questions[0].text, /Which option.*website or mobile app/i);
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
  assert.match(makeBrief(items, texts(questions)), /Out of scope\n• without payments/);
  assert.doesNotMatch(makeChecklist(items), /payments/i);
});

const firm = (text) =>
  reviewRequest(text).items.filter((i) => i.status === 'confirmed').map((i) => `${i.category}: ${i.detail}`);

test('everyday messages produce findings', () => {
  assert.deepEqual(
    firm('Hi, we need an app for our gym where members can book classes and pay online. Budget is around ₹50,000. Need it by January 15th.'),
    ['App: An app', 'Pages and features: Book classes', 'Pages and features: Pay online', 'Budget: around ₹50,000', 'Deadline: by January 15th'],
  );
  assert.deepEqual(firm('Need 5 Instagram posts and a poster for Diwali sale by 10 Feb 2027.'), [
    'Social media: 5 Instagram posts',
    'Graphic design: Poster',
    'Deadline: by 10 Feb 2027',
  ]);
  assert(firm('Can you make a WhatsApp chatbot for my clinic?').includes('Chatbot: WhatsApp chatbot'));
});

test('every finding from varied messages is backed by the message', () => {
  for (const text of [
    'Redesign our existing website and add online payments, booking form and a blog page.',
    'Requirements:\n- appointment booking\n- photo gallery\nNo payments please. Must go live by 20/02/2027.',
    'I want a food delivery app like Zomato. Budget 20k. Actually budget is 50k max. Launch in 2 weeks.',
    'asdf qwer zxcv',
    '🙂🙂 hello there 🙂',
  ]) {
    const { items, questions } = reviewRequest(text);
    assert(items.every((i) => hasValidEvidence(text, i)), text);
    const ids = new Set(items.map((i) => i.id));
    assert(questions.every((q) => q.items.every((id) => ids.has(id))), text);
  }
});

test('ordinary negatives do not turn a request into an exclusion', () => {
  const { items } = reviewRequest('Build a website. The website should not be slow. Launch no later than 5 March.');
  assert(items.some((i) => i.category === 'Website' && i.status === 'confirmed'));
  assert(!items.some((i) => i.category === 'Website' && i.status !== 'confirmed'));
  assert(items.some((i) => i.category === 'Deadline' && i.status === 'confirmed'));
});

test('the same day written two ways is not a conflict', () => {
  assert.equal(new Set(findDates('5 January, Jan 5th, 5/1/2027').map((d) => d.key)).size, 1);
  assert.equal(firm('Build a website by Jan 5, 2027. Launch on 5th January.').filter((f) => f.startsWith('Deadline')).length, 1);
});

test('the client message lists every question and copes with none', () => {
  assert.match(makeMessage(['One?', 'Two?']), /1\. One\?\n2\. Two\?/);
  assert.equal(makeMessage([]), 'No open questions remain.');
});

const confirmedFeatures = (text) => {
  const { items } = reviewRequest(text);
  assert(items.every((i) => hasValidEvidence(text, i)), text);
  return items.filter((i) => i.category === 'Pages and features' && i.status === 'confirmed' && i.kind === 'deliverable').map((i) => i.detail);
};

test('features are found in everyday wording', () => {
  const cases = [
    ['Need a website for our bakery. Customers should order cakes online and pay by card.', ['Order cakes online', 'Pay by card']],
    ['Need a website. Customers should be able to order cakes online.', ['Order cakes online']],
    ['We need an online store. People must log in and track their orders.', ['Log in', 'Track their orders']],
    ['Need a school website. It should have an admissions page and a gallery.', ['Admissions page', 'Gallery']],
    ['Need a restaurant website with online ordering, table booking and a menu.', ['Online ordering', 'Table booking', 'Menu']],
    ['Build a website with home, about and contact pages.', ['Home page', 'About page', 'Contact pages']],
    ['Need 5 pages: home, about us, services and contact.', ['Home page', 'About us page', 'Services page', 'Contact page']],
    ['Need an app. Students can upload homework and view their marks.', ['Upload homework', 'View their marks']],
    ['Build an app that lets drivers accept rides.', ['Accept rides']],
    ['Need an app for our gym. Members can book classes and pay online.', ['Book classes', 'Pay online']],
  ];
  for (const [text, want] of cases) assert.deepEqual(confirmedFeatures(text), want, text);
});

test('wording that is not a feature request adds no confirmed feature', () => {
  for (const text of [
    'Need an app for our gym. Members should not book more than two classes.',
    'Need a new website. Customers can already order cakes online.',
    'Need a logo. We will pay by card.',
    'Need a website. Customers will love it.',
    'Need a landing page for our shop.',
    'Need a website. Clients will review the design.',
    'Need an app. Maybe customers can track their orders later.',
  ])
    assert.deepEqual(confirmedFeatures(text), [], text);
});

test('paying by card conflicts with a request for no online payments', () => {
  const { conflicts } = load('workflow').prepare(reviewRequest('Need a website. Customers can pay by card. Do not add online payments.'));
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].options.length, 2);
});
