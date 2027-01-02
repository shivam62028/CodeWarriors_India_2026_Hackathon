import { z } from 'zod';

export const requestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(5, 'Add a request of at least 5 characters.')
    .max(5000, 'Keep the request under 5,000 characters.'),
  mode: z.enum(['rules', 'ai']).optional(),
});

export type Status = 'confirmed' | 'unclear' | 'missing';
export type Item = {
  id: string;
  category: string;
  status: Status;
  detail: string;
  quote: string;
  note: string;
  kind?: 'deliverable' | 'decision' | 'exclusion';
  // Set when the point comes from a recorded client answer instead of the original message.
  answered?: boolean;
};
export type Topic =
  | 'scope'
  | 'timing'
  | 'budget'
  | 'platform'
  | 'include'
  | 'approval'
  | 'content'
  | 'style'
  | 'other';
// `items` lists the findings that an answer to this question settles.
export type Question = { id: string; text: string; topic: Topic; items: string[]; subject?: string };
export type Review = {
  items: Item[];
  questions: Question[];
  warning: string;
  method?: 'rules' | 'ai';
  notice?: string;
};

/* ---------- What the rules recognise ---------- */

// `named: true` uses the client's own words as the task ("5 Instagram posts") instead of a fixed sentence.
type Output = { category: string; pattern: RegExp; detail?: string; named?: boolean };
const outputs: Output[] = [
  {
    category: 'Website',
    pattern: /\b(?:web ?sites?|landing page|web ?pages?|web app(?:lication)?|portal|(?:new|our|my|the|this) site|site (?:like|for|with|where|that))\b/i,
    detail: 'A website or web page',
  },
  {
    category: 'Mobile app',
    pattern: /\b(?:(?:mobile|android|ios|iphone|flutter|react native) (?:app|application)|(?:app|application) for (?:android|ios|iphone))s?\b/i,
    detail: 'A mobile app',
  },
  { category: 'Dashboard', pattern: /\b(?:dashboard|admin panel)\b/i, detail: 'A dashboard' },
  {
    category: 'Online store',
    pattern: /\b(?:e-?commerce|online (?:store|shop)|web ?store|shopify(?: store)?)\b/i,
    detail: 'An online store',
  },
  { category: 'Logo', pattern: /\b(?:logo|brand identity|branding)\b/i, detail: 'A logo or brand identity' },
  { category: 'API', pattern: /\b(?:api|backend service)\b/i, detail: 'An API or backend service' },
  { category: 'Chatbot', pattern: /\b(?:whatsapp |telegram |ai )?(?:chat ?bot|bot)\b/i, named: true },
  {
    category: 'Social media',
    pattern: /\b(?:\d+ )?(?:instagram|facebook|linkedin|youtube|social media) (?:posts?|creatives?|reels?|ads?|carousels?|banners?|thumbnails?)\b/i,
    named: true,
  },
  {
    category: 'Graphic design',
    pattern: /\b(?:\d+ )?(?:posters?|flyers?|brochures?|pamphlets?|business cards?|visiting cards?|menu cards?|banners?)\b/i,
    named: true,
  },
  {
    category: 'Video',
    pattern: /\b(?:\d+ )?(?:(?:promo|promotional|explainer|product|intro|short) )?(?:videos?|animations?)\b(?! (?:gallery|page|call|section))/i,
    named: true,
  },
  { category: 'Presentation', pattern: /\b(?:pitch deck|presentation|slide deck)\b/i, named: true },
  { category: 'Interface design', pattern: /\b(?:ui\/ux design|ui design|ux design|figma designs?|wireframes?|mockups?)\b/i, named: true },
  {
    category: 'Software system',
    pattern: /\b(?:(?:inventory|billing|booking|school|hospital|library|hotel|student|employee|order|appointment|attendance|invoice) (?:management )?(?:system|software)|management (?:system|software)|crm|erp|pos system)\b/i,
    named: true,
  },
  { category: 'Written content', pattern: /\b(?:\d+ )?(?:blog posts?|articles?|copywriting|product descriptions?)\b/i, named: true },
  { category: 'Automation', pattern: /\b(?:browser extension|chrome extension|web scraper|automation(?: script)?|plugin)\b/i, named: true },
];
// A plain "app" counts only when the message never says which kind.
const plainApp = /(?<!\b(?:web|mobile|android|ios|iphone|flutter|native)\s)\b(?:app|application)s?\b(?!\s+(?:form|fee|deadline))/i;

const features: { name: string; pattern: RegExp }[] = [
  { name: 'payments', pattern: /\b(?:online payments?|accept payments?|payment gateway|payments?|pay online|(?<!\b(?:we|i)(?:['’]ll| will| can)? )pay (?:by|with|via|using|through) (?:credit |debit )?(?:cards?|upi|paypal|wallet)|razorpay|stripe|upi)\b/i },
  { name: 'online ordering', pattern: /\b(?:online (?:\w+ )?(?:pre-?orders?|orders?|ordering)|(?<!\b(?:we|i) )order (?:[a-z]+ ){0,3}online|pre-?orders?)\b/i },
  {
    name: 'booking',
    pattern: /\b(?:(?:online |appointment |table |class |room )?bookings?|book (?:an? |their |a table |the )?(?:appointments?|class(?:es)?|tables?|slots?|tickets?|rooms?|sessions?|visits?|online))\b(?! (?:system|software))/i,
  },
  { name: 'checkout', pattern: /\b(?:checkout|shopping cart|cart)\b/i },
  { name: 'home delivery', pattern: /\b(?:home delivery|offer delivery|delivery options?|delivery tracking)\b/i },
  { name: 'order tracking', pattern: /\b(?:order tracking|track (?:their |an? |the |my )?orders?)\b/i },
  { name: 'menu', pattern: /\b(?:(?:food|digital|online|drinks) )?menu\b(?! (?:cards?|pages?|bar))/i },
  { name: 'login', pattern: /\b(?:log ?in|sign[- ]?in|authentication|user accounts?|customer accounts?)\b/i },
  { name: 'search', pattern: /\bsearch(?: bar| filters?)?\b(?! engine)/i },
  { name: 'analytics', pattern: /\b(?:analytics|reports?)\b/i },
  { name: 'notifications', pattern: /\b(?:(?:push |sms |email |whatsapp )?notifications?|(?:sms |email |whatsapp )?reminders?)\b/i },
  { name: 'file uploads', pattern: /\bfile uploads?\b/i },
  { name: 'live chat', pattern: /\b(?:live chat|whatsapp (?:chat|button|integration))\b/i },
  { name: 'map', pattern: /\b(?:google maps?|location map)\b/i },
  { name: 'reviews', pattern: /\b(?:customer reviews|reviews and ratings|ratings|testimonials)\b(?! page)/i },
  { name: 'photo gallery', pattern: /\b(?:photo |image )?gallery\b(?! page)/i },
  { name: 'newsletter', pattern: /\bnewsletter\b/i },
  { name: 'coupons', pattern: /\b(?:coupons?|discount codes?)\b/i },
  { name: 'blog', pattern: /\bblog\b(?! (?:page|posts?))/i },
  { name: 'multiple languages', pattern: /\b(?:multi-?lingual|multiple languages|bilingual|(?:hindi|english) version)\b/i },
  { name: 'SEO', pattern: /\bseo\b/i },
];
const pageNames =
  'home|about(?: us)?|contact(?: us)?|services?|pricing|menu|products?|booking|faqs?|gallery|blog|team|portfolio|testimonials?|events?|careers?|order|shop|login|privacy(?: policy)?|admissions?|courses?|donations?|support|locations?|reviews?|offers?|news';
const listGap = String.raw`(?:\s*,\s*(?:and\s+)?|\s+and\s+)`;
// "Home" and "about" in "home, about and contact pages".
const listedPage = new RegExp(String.raw`\b(?:${pageNames})(?=${listGap}(?:(?:${pageNames})${listGap})*(?:${pageNames})\s+pages\b)`, 'i');
// The names after "5 pages: home, about, contact".
const pageList = new RegExp(
  String.raw`(?<=\bpages\s*(?::|\(|-|–|like|such as|including)\s*(?:(?:${pageNames})${listGap})*)(?:${pageNames})(?=\s*(?:,|\band\b|[.)!;]|$))`,
  'i',
);
const pagePatterns = [
  new RegExp(String.raw`\b(?:${pageNames})\s+pages?\b`, 'i'),
  /\b(?:contact|booking|registration|sign[- ]?up|feedback|quote|enquiry|inquiry|order|appointment|application|lead)\s+form\b/i,
];

// "Students can upload homework and view their marks": what people can do is a feature too,
// even when it has no name in the list above.
const actor =
  '(?:users?|customers?|members?|people|admins?|visitors?|patients?|students?|parents?|guests?|staff|teachers?|doctors?|drivers?|buyers?|sellers?|employees?|shoppers?)';
const actorActions = new RegExp(
  String.raw`\b(?:${actor}\s+(?:can|should|must|will|(?:need|want)s? to)(?:\s+also)?(?:\s+be able to)?|(?:lets?|allows?)\s+(?:the\s+|our\s+)?${actor}(?:\s+to)?)\s+(?=([^.!?;\n]+))`,
  'gi',
);
const action =
  /^(?:order|buy|book|reserve|track|view|see|browse|upload|download|register|save|edit|manage|cancel|chat|message|apply|submit|compare|rate|donate|post|create|add|accept|choose|select|customi[sz]e|leave|schedule|renew|invite|share)\s+[^,]+/i;
const actionEnd = /\s+(?:so|because|when|if|by|before|after|without|which|while|but|later)\b.*$/i;

const vague = [
  {
    category: 'Style',
    pattern: /\b(?:modern|clean|beautiful|professional|sleek|premium|stylish|elegant|attractive|eye[- ]catching|minimal(?:ist)?|nice[- ]looking)\b/i,
    detail: 'Visual style needs examples or preferences.',
    note: 'The adjective does not define a specific design.',
  },
  {
    category: 'Timeline',
    pattern:
      /\b(?:quickly|asap|as soon as possible|soon|urgent(?:ly)?|as fast as possible|(?:in|within) (?:a|an|one|two|three|four|\d+(?:\s?-\s?\d+)?) (?:days?|weeks?|months?)|(?:by |before )?(?:next|this|end of (?:the|this|next)) (?:week|month|year)|month[- ]end|tomorrow|(?:by|before|next|this) (?:mon|tues|wednes|thurs|fri|satur|sun)day|(?:by|before|in) (?:january|february|march|april|june|july|august|september|october|november|december)(?! \d))\b/i,
    detail: 'Timing needs a calendar date.',
    note: 'The phrase does not specify a deadline.',
  },
  {
    category: 'Scope',
    pattern: /\b(?:simple|basic|full[- ]featured|everything|all (?:the )?(?:usual|standard|basic) features|etc|and so on)\b/i,
    detail: 'Scope needs specific inclusions and exclusions.',
    note: 'The phrase can mean different things to each person.',
  },
];
const referencePattern = /\b(?:like|similar to|same as)\s+((?!(?:I|We|My|Our|The|A|An|This|That|It|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b)[A-Z][A-Za-z0-9.]*[A-Za-z0-9])/;

/* ---------- Dates and money ---------- */

const months = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const monthName =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\\.(?=\\s\\d))?';
const dateSource =
  `(?:\\d{4}-\\d{1,2}-\\d{1,2}|\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?` +
  `|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${monthName}(?:,?\\s+\\d{4})?` +
  `|${monthName}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?)(?![\\d%])`;
const datedPhrase = new RegExp(
  `\\b(?:no later than|by|before|on|until|till|for|due(?:\\s+on)?|deadline(?:\\s+is|:)?)\\s+(?:the\\s+)?${dateSource}`,
  'i',
);

// "5 January", "Jan 5th" and "5/1" are the same day, so they must not look like a conflict.
export function findDates(text: string) {
  return Array.from(text.matchAll(new RegExp(`\\b${dateSource}`, 'gi')), (m) => {
    const raw = m[0];
    const named = raw.match(new RegExp(`(${months})`, 'i'));
    const numbers = raw.match(/\d+/g) ?? [];
    let key = raw.toLowerCase();
    if (named) key = `${+numbers[0]!}-${named[1].toLowerCase()}`;
    else if (numbers[0]?.length === 4) key = `${+numbers[2]!}-${months.split('|')[+numbers[1]! - 1]}`;
    else if (+numbers[1]! >= 1 && +numbers[1]! <= 12) key = `${+numbers[0]!}-${months.split('|')[+numbers[1]! - 1]}`;
    return { text: raw, key };
  });
}

const money =
  '(?:(?:₹|rs\\.?|inr|\\$|usd|€|£)\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?|lacs?|crores?|thousand)?|\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?|lacs?|crores?|thousand|rupees|dollars|inr|usd)(?:\\s(?:rupees|dollars|inr|usd))?|\\d[\\d,]{3,})(?![\\w])';
const moneyRange = new RegExp(`(?:between\\s+)?${money}(?:\\s?(?:-|–|to|and)\\s?${money})?`, 'i');
const looseRange = new RegExp(`\\d[\\d,]*\\s?(?:-|–|to)\\s?${money}`, 'i');
const budgetWords = /\b(?:budget|(?:we|i) can (?:pay|spend|afford)|willing to (?:pay|spend)|(?:max|maximum) spend)\b/i;

/* ---------- How a clause is worded ---------- */

const tentative =
  /\b(?:maybe|perhaps|might|possibly|optional(?:ly)?|could (?:add|include|need)|if possible|if time allows|later(?! than)|not sure|nice to have|in (?:the )?future|phase (?:2|two))\b/i;
const negative = /\b(?:no|not|never|exclude|excluded|without|skip|avoid|remove|unnecessary|out of scope)\b|n['’]t\b/i;
// Negative words that do not take anything out of scope.
const harmlessNegative =
  /\b(?:no later than|no more than|no less than|not only|not just|no rush|no problem|(?:do not|don['’]?t) (?:forget|worry|hesitate)|(?:should not|shouldn['’]t|must not|mustn['’]t) be)\b/gi;
const directRequest =
  /\b(?:build|create|design|develop|need|needs|want|wants|add|include|deliver|redesign|revamp|make|set up|launch|require|requires|looking for|would like|integrate|(?:do not|don['’]?t) forget|(?:we|i)['’]d like|(?:should|must) (?:have|include|be able|allow|support|show|let|answer|send|accept|also)|(?:users?|customers?|members?|clients?|people|admins?|visitors?|patients?|students?|parents?|guests?|staff) (?:can|should|must|will))\b/i;
const politeRequest =
  /\b(?:can|could|would|will) you\s+(?:(?:please|also|kindly|help(?: us| me)?(?: to)?)\s+)*(?:make|build|create|design|develop|add|include|redesign|revamp|set up|deliver|write|update|fix|integrate)\b|\bhow (?:much|long)\b.*\b(?:make|build|create|design|develop|redesign)\b/i;
const existing = /\b(?:existing|current|already have|(?:can|could) already|already (?:can|use|order|book|pay)|(?:we|i) have|have (?:our|my) own|for example|reference)\b/i;
const changesExisting = /\b(?:redesign|revamp|update|upgrade|rebuild|improve|migrate|refresh|fix)\b/i;
const explicitExclusion =
  /^(?:(?:we|i)\s+)?(?:(?:please\s+)?(?:do not|don['’]?t)\s+(?:add|include|build|implement|enable|use|want|need)\s+|(?:please\s+)?(?:skip|exclude|avoid)\s+|no\s+(?!later|more|less|rush|problem)|without\s+)/i;
const approvalPattern = /\b(?:approved when|complete when|done when|finished when|acceptance criteria\s*:)\s*\S/i;
const deliveryIntent =
  /\b(?:launch|go live|live|ship|deliver(?:y|ed)?|release|deadline|due|ready|finish(?:ed)?|done|completed?|submission)\b/i;
const contentPattern =
  /\b(?:I|we|client|you)(?:['’]ll|\s+will|\s+can)?\s+(?:provide|supply|send|share|give)\s+(?:you\s+)?(?:(?:the|all|our|some|my)\s+)*(?:\w+\s+)?(?:content|text|images|photos|pictures|copy|logo|materials?)\b/i;

// Break after sentence punctuation (not "Rs. 500" or "Jan. 5"), on new lines, and where one
// sentence moves from a request to an exclusion or a possible extra.
const clauseBreak =
  /(?<=[.!?;])(?<!\b(?:rs|no|approx|e\.g|i\.e|jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.)\s+|\r?\n+|,\s+(?=(?:(?:but|and)\s+)?(?:please\s+)?(?:do not|don['’]?t|no\s|add|include|skip|exclude)\b)|,?\s+but\s+(?=(?:please\s+)?(?:do not|don['’]?t|no\s+|add|include|skip|exclude|build|create|maybe|not\s)\b|(?:we|i)\s)|\s+and\s+(?=(?:maybe|perhaps|possibly|please\s+|do not|don['’]?t|add|include|skip|exclude|build|create|need|want)\b)|(?=\s+without\s+\w)/i;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const inList = (names: string[]) =>
  names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);

// The shared name for a feature, so "Include payments" and "no online payment" can be compared.
export function featureName(text: string) {
  return features.find((f) => f.pattern.test(text))?.name ?? text.toLowerCase().trim();
}

function findActions(clause: string) {
  return Array.from(clause.matchAll(actorActions)).flatMap((m) => {
    let at = m.index + m[0].length;
    return m[1].split(/(\s*,\s*(?:and\s+)?|\s+and\s+)/i).flatMap((part) => {
      const start = at;
      at += part.length;
      const text = part.match(action)?.[0].replace(actionEnd, '').trim();
      return text && /\s/.test(text) && text.split(/\s+/).length <= 8 ? [{ text, start, end: start + text.length }] : [];
    });
  });
}

// Pages, forms and features named in a clause. Longer matches win: "booking form" is not also "booking".
function findFeatures(clause: string) {
  const matches = (p: RegExp) =>
    Array.from(clause.matchAll(new RegExp(p.source, 'gi')), (m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }));
  const found = [
    ...[...pagePatterns, ...features.map((f) => f.pattern)].flatMap(matches),
    ...[listedPage, pageList].flatMap(matches).map((m) => ({ ...m, text: m.text + ' page' })),
  ]
    .sort((a, b) => b.text.length - a.text.length);
  const kept: typeof found = [];
  for (const f of found) if (!kept.some((k) => f.start < k.end && k.start < f.end)) kept.push(f);
  for (const a of findActions(clause)) if (!kept.some((k) => a.start < k.end && k.start < a.end)) kept.push(a);
  kept.sort((a, b) => a.start - b.start);
  const seen = new Set<string>();
  return kept.filter((f) => {
    const key = f.text.toLowerCase();
    return !seen.has(key) && Boolean(seen.add(key));
  }).map((f) => f.text);
}

export function topicOf(text: string): Topic {
  const rules: [RegExp, Topic][] = [
    [/budget|cost|price|pricing|spend/i, 'budget'],
    [/calendar|deadline|when |launch|date|timeline|how soon/i, 'timing'],
    [/android|ios|iphone|platform/i, 'platform'],
    [/complete|approv|accept|sign[- ]?off/i, 'approval'],
    [/who (?:will|should)|provide|supply|images|photos/i, 'content'],
    [/style|visual|look|colou?rs?|brand/i, 'style'],
    [/pages|screens|features|scope|include|payment|booking|integrat/i, 'scope'],
  ];
  return rules.find(([re]) => re.test(text))?.[1] ?? 'other';
}

/* ---------- The review ---------- */

export function reviewRequest(text: string): Review {
  const items: Item[] = [];
  const add = (item: Omit<Item, 'id'>) => {
    const full = { ...item, id: `item-${items.length + 1}` };
    items.push(full);
    return full;
  };
  const clauses = text
    .split(clauseBreak)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => ({
      text: part.replace(/^(?:[-•*–]|\d{1,2}[.)])\s+/, '').replace(/^(?:but|and)\s+/i, ''),
      bullet: /^(?:[-•*–]|\d{1,2}[.)])\s+/.test(part),
    }))
    .filter((c) => c.text);

  const kinds = [...outputs];
  if (plainApp.test(text) && !/\b(?:web|mobile|android|ios|iphone|flutter|native) app/i.test(text))
    kinds.push({ category: 'App', pattern: plainApp, detail: 'An app' });

  const mentions = new Set<string>(); // findings that only mention something, without asking for it
  const seen = new Set<string>();
  const dated: string[] = [];
  const budgets: { clause: string; amount: string }[] = [];
  let listRequest = false;

  for (const { text: clause, bullet } of clauses) {
    const isHeading = clause.endsWith(':');
    if (!bullet) listRequest = false;
    if (isHeading) {
      const heading = clause.replace(harmlessNegative, ' ');
      listRequest =
        !negative.test(heading) &&
        !tentative.test(heading) &&
        (directRequest.test(heading) || /\b(?:features?|pages?|requirements?|scope|deliverables?)\b/i.test(heading));
    }
    const polite = politeRequest.test(clause);
    const choice = /\b(?:or|either|and\/or)\b/i.test(clause);
    const uncertain = tentative.test(clause) || (clause.endsWith('?') && !polite) || choice;
    const excluded = negative.test(clause.replace(harmlessNegative, ' '));
    const isRequest =
      (polite || directRequest.test(clause) || changesExisting.test(clause) || (listRequest && bullet)) &&
      (!existing.test(clause) || changesExisting.test(clause));
    const isExclusion = !uncertain && explicitExclusion.test(clause) && !/\b(?:unless|until|if|except)\b/i.test(clause);
    const isApproval = approvalPattern.test(clause);
    const isContent = contentPattern.test(clause);
    const isBudget = budgetWords.test(clause);

    const optionCount = kinds.filter((o) => o.pattern.test(clause)).length;
    for (const output of kinds) {
      // "We already have a website" describes the client, not the work.
      if (isContent || isApproval || (existing.test(clause) && !isRequest && !uncertain && !excluded)) break;
      for (const [phrase] of clause.matchAll(new RegExp(output.pattern.source, 'gi'))) {
        const key = output.category + ':' + (output.named ? phrase.toLowerCase() : '') + ':' + clause.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        if (isExclusion) {
          add({ category: output.category, status: 'confirmed', detail: clause, quote: clause, note: 'The client explicitly excluded this work.', kind: 'exclusion' });
        } else if (excluded || uncertain || !isRequest) {
          const alternatives = choice && optionCount > 1;
          const item = add({
            category: output.category,
            status: 'unclear',
            detail: alternatives ? 'The client has offered alternatives. Ask which option to build.' : 'Clarify whether this belongs in scope.',
            quote: clause,
            note: 'The wording does not establish a firm deliverable.',
            kind: 'decision',
          });
          if (!excluded && !uncertain) mentions.add(item.id);
        } else {
          const detail = output.named ? capital(phrase) : output.detail!;
          if (!items.some((i) => i.kind === 'deliverable' && i.category === output.category && i.detail === detail))
            add({ category: output.category, status: 'confirmed', detail, quote: clause, note: 'The request names this deliverable.', kind: 'deliverable' });
        }
        if (!output.named) break;
      }
    }

    const named = isApproval || isContent ? [] : findFeatures(clause);
    if (named.length) {
      if (isExclusion) {
        for (const feature of named)
          add({ category: 'Scope exclusions', status: 'confirmed', detail: named.length === 1 ? clause : 'Exclude ' + feature, quote: clause, note: 'These features are outside the requested scope.', kind: 'exclusion' });
      } else if (!uncertain && !excluded && isRequest) {
        for (const feature of named) {
          if (items.some((i) => i.kind === 'deliverable' && i.detail.toLowerCase() === feature.toLowerCase())) continue;
          add({ category: 'Pages and features', status: 'confirmed', detail: capital(feature), quote: clause, note: 'The request includes this feature.', kind: 'deliverable' });
        }
      } else {
        const item = add({ category: 'Pages and features', status: 'unclear', detail: 'Confirm whether to include: ' + inList(named) + '.', quote: clause, note: 'Review the wording before sharing.', kind: 'decision' });
        if (!uncertain && !excluded) mentions.add(item.id);
      }
    }

    if (isContent)
      add({ category: 'Content owner', status: uncertain || excluded ? 'unclear' : 'confirmed', detail: clause, quote: clause, note: 'Responsibility is drawn from the source wording.', kind: 'decision' });
    if (isApproval && !uncertain && !excluded)
      add({ category: 'Approval', status: 'confirmed', detail: clause, quote: clause, note: 'The request states a condition for approval.', kind: 'decision' });

    if (isBudget) {
      const amount = clause.match(looseRange)?.[0] ?? clause.match(moneyRange)?.[0];
      if (amount) budgets.push({ clause, amount: amount.trim() });
      else
        add({ category: 'Budget', status: 'unclear', detail: 'A budget is mentioned without an amount.', quote: clause, note: 'Ask for a range before quoting.', kind: 'decision' });
    }

    const revisesDate = dated.length > 0 && /^(?:actually|instead|correction|sorry)\b/i.test(clause);
    const wantsBy = isRequest && /\b(?:by|before|no later than)\s/i.test(clause);
    if (datedPhrase.test(clause) && !isApproval && !isContent && (deliveryIntent.test(clause) || revisesDate || wantsBy || /^no later than\b/i.test(clause)))
      dated.push(clause);
  }

  // A passing mention adds nothing once the same thing has been asked for plainly.
  const firm = items.filter((i) => i.kind === 'deliverable');
  const useful = items.filter((i) => {
    if (!mentions.has(i.id)) return true;
    if (i.category !== 'Pages and features') return !firm.some((f) => f.category === i.category);
    return !findFeatures(i.quote).every((n) => firm.some((f) => featureName(f.detail) === featureName(n)));
  });
  items.splice(0, items.length, ...useful);
  let nextId = 0;
  items.forEach((i) => (i.id = `item-${++nextId}`));

  const amounts = new Set(budgets.map((b) => b.amount.toLowerCase().replace(/[\s,]/g, '')));
  for (const { clause, amount } of budgets)
    if (amounts.size > 1)
      add({ category: 'Budget', status: 'unclear', detail: amount, quote: clause, note: 'The request gives competing budgets.', kind: 'decision' });
    else if (!items.some((i) => i.category === 'Budget' && i.status === 'confirmed'))
      add({
        category: 'Budget',
        status: tentative.test(clause) || clause.endsWith('?') ? 'unclear' : 'confirmed',
        detail: (/\b(around|about|approx(?:imately)?|roughly|up ?to|under|max(?:imum)?)\b/i.exec(clause)?.[0].toLowerCase() ?? '') + ' ' + amount,
        quote: clause,
        note: 'Check whether this covers taxes, hosting and later changes.',
        kind: 'decision',
      });
  items.forEach((i) => (i.detail = i.detail.trim()));

  const datesConflict = new Set(dated.flatMap((c) => findDates(c).map((d) => d.key))).size > 1;
  for (const clause of new Set(dated)) {
    const sure =
      !tentative.test(clause) &&
      !negative.test(clause.replace(harmlessNegative, ' ')) &&
      !/\b(?:or|either)\b/i.test(clause) &&
      (!clause.endsWith('?') || politeRequest.test(clause)) &&
      !datesConflict;
    if (sure && items.some((i) => i.category === 'Deadline' && i.status === 'confirmed')) continue;
    add({
      category: 'Deadline',
      status: sure ? 'confirmed' : 'unclear',
      detail: sure ? clause.match(datedPhrase)![0] : 'Ask the client to confirm the delivery date.',
      quote: clause,
      note: sure ? 'Check the year and time zone if they are missing.' : 'The request gives tentative or competing dates.',
      kind: 'decision',
    });
  }

  for (const term of vague) {
    if (term.category === 'Timeline' && items.some((i) => i.category === 'Deadline')) continue;
    const match = text.match(term.pattern);
    if (match) add({ category: term.category, status: 'unclear', detail: term.detail, quote: match[0], note: term.note });
  }
  const reference = text.match(referencePattern);
  if (reference)
    add({ category: 'Reference product', status: 'unclear', detail: `“${reference[1]}” is an example, not a feature list.`, quote: reference[0], note: 'Copying a large product is rarely what a first version needs.' });

  /* ---------- Questions, each linked to the findings it settles ---------- */
  const questions: Question[] = [];
  const ask = (text: string, topic: Topic, linked: Item[], subject?: string) =>
    questions.push({ id: `q-${questions.length + 1}`, text, topic, items: linked.map((i) => i.id), ...(subject ? { subject } : {}) });
  const open = (category: string) => items.filter((i) => i.category === category && i.status === 'unclear');
  const has = (category: string) => items.some((i) => i.category === category && i.status === 'confirmed' && i.kind !== 'exclusion');
  const missing = (category: string, detail: string) =>
    add({ category, status: 'missing', detail, quote: '', note: 'To be confirmed with the client.' });

  const alternatives = items.filter((i) => i.status === 'unclear' && i.detail.startsWith('The client has offered alternatives.'));
  for (const quote of new Set(alternatives.map((i) => i.quote)))
    ask(`Which option should be in scope for “${quote}”?`, 'scope', alternatives.filter((i) => i.quote === quote));

  const openFeatures = open('Pages and features');
  const creative = ['Logo', 'Social media', 'Graphic design', 'Video', 'Presentation', 'Written content'];
  const work = items.filter((i) => i.status === 'confirmed' && i.kind === 'deliverable');
  if (work.length && work.every((i) => creative.includes(i.category))) {
    ask('What sizes, formats and quantities do you need?', 'scope', [missing('Sizes and formats', 'Sizes, file formats and quantities are to be confirmed.')]);
  } else if (!has('Pages and features')) {
    const gap = openFeatures.length ? [] : [missing('Pages and features', 'Pages, screens, and key actions are to be confirmed.')];
    ask('Which pages or screens and key actions are required?', 'scope', gap);
  }
  if (!has('Deadline')) {
    const vagueTiming = [...open('Deadline'), ...open('Timeline')];
    ask(
      'What calendar date do you need the first usable version?',
      'timing',
      vagueTiming.length ? vagueTiming : [missing('Deadline', 'A delivery date is to be confirmed.')],
    );
  }
  if (!has('Budget'))
    ask(
      'What budget range should the quote fit?',
      'budget',
      open('Budget').length ? open('Budget') : [missing('Budget', 'The amount available for this work is to be confirmed.')],
    );
  if (items.some((i) => i.category === 'App' && i.status === 'confirmed'))
    ask('Should the app run on Android, iPhone, the web, or all three?', 'platform', [missing('Platform', 'The devices the app must support are to be confirmed.')]);
  for (const i of openFeatures) {
    const subject = inList(findFeatures(i.quote).map((f) => (features.some((x) => x.pattern.test(f)) ? featureName(f) : f)));
    ask(`${capital(subject)}: should this be in the first release, or can it wait?`, 'include', [i], subject);
  }
  const named = new Set([...alternatives.map((i) => i.category), 'Pages and features', 'Deadline', 'Timeline', 'Budget', 'Content owner', 'Style', 'Scope', 'Reference product', 'Approval']);
  for (const category of new Set(items.filter((i) => i.status === 'unclear' && !named.has(i.category)).map((i) => i.category)))
    ask(`Is the ${/^[A-Z]{2}/.test(category) ? category : category.toLowerCase()} part of this project?`, 'include', open(category), category);
  if (open('Scope').length) ask(`What exactly is included in “${open('Scope')[0].quote}”?`, 'scope', open('Scope'));
  if (reference) ask(`Which parts of ${reference[1]} matter most for the first version?`, 'scope', open('Reference product'));
  if (!has('Content owner'))
    ask(
      'Who will provide the text, images, and other content?',
      'content',
      open('Content owner').length ? open('Content owner') : [missing('Content owner', 'Who supplies text, images, and other assets is to be confirmed.')],
    );
  if (!has('Approval'))
    ask('How will you decide that the work is complete?', 'approval', [missing('Approval', 'Acceptance criteria are to be confirmed.')]);
  if (open('Style').length) ask('Can you share 2–3 examples or describe the style you want?', 'style', open('Style'));

  return {
    items,
    questions,
    warning: items.some((i) => i.status === 'confirmed' && i.kind === 'deliverable')
      ? ''
      : 'No definite deliverable was found. Confirm what the client wants before sharing.',
  };
}

/* ---------- Documents ---------- */

export function hasValidEvidence(text: string, item: Item) {
  if (item.answered) return true;
  return item.status === 'missing' ? !item.quote : Boolean(item.quote && text.includes(item.quote));
}

export function makeBrief(items: Item[], questions: string[]) {
  const confirmed = items.filter((i) => i.status === 'confirmed' && i.kind !== 'exclusion');
  const work = confirmed.filter((i) => i.kind === 'deliverable');
  const terms = confirmed.filter((i) => i.kind !== 'deliverable');
  const exclusions = items.filter((i) => i.status === 'confirmed' && i.kind === 'exclusion');
  const open = items.filter((i) => i.status !== 'confirmed');
  const source = (i: Item) => (i.answered ? '(Client’s answer)' : `(Source: “${i.quote}”)`);
  const section = (title: string, rows: string[]) => (rows.length ? ['', title, ...rows] : []);
  return [
    'PROJECT BRIEF',
    '',
    'Confirmed requirements',
    ...(work.length ? work.map((i) => `• ${i.detail} ${source(i)}`) : ['To be confirmed with the client.']),
    ...section('Agreed terms', terms.map((i) => `• ${i.category}: ${i.detail} ${source(i)}`)),
    ...section('Out of scope', exclusions.map((i) => `• ${i.detail} ${source(i)}`)),
    ...section('Open decisions', open.map((i) => `• ${i.category}: ${i.detail} — To be confirmed${i.quote ? ` (Source: “${i.quote}”)` : ''}`)),
    ...section('Questions for the client', questions.map((q, n) => `${n + 1}. ${q}`)),
  ].join('\n');
}

export function makeChecklist(items: Item[]) {
  const deliverables = items.filter((i) => i.status === 'confirmed' && i.kind === 'deliverable');
  const open = [...new Set(items.filter((i) => i.status !== 'confirmed').map((i) => i.category))];
  return [
    'DELIVERABLES CHECKLIST',
    ...deliverables.map((i) => `☐ ${i.detail}`),
    ...(deliverables.length ? [] : ['No deliverables confirmed yet.']),
    ...(open.length ? ['', 'Check with the client', ...open.map((category) => `• ${category}: To be confirmed`)] : []),
  ].join('\n');
}

export function makeMessage(questions: string[]) {
  if (!questions.length) return 'No open questions remain.';
  return [
    'Hi,',
    '',
    'Thank you for the project details. Before I send a quote, could you please confirm:',
    '',
    ...questions.map((q, n) => `${n + 1}. ${q}`),
    '',
    'Short answers are fine. Once I have them I can confirm the scope, price and delivery date.',
    '',
    'Thank you',
  ].join('\n');
}
