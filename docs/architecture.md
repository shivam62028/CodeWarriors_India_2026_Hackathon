# Architecture

BriefReady is one Next.js 15 application written in TypeScript. Review data is not stored in a database. Supabase Auth manages user accounts.

```
Browser                                    Server (Vercel)
app/page.tsx  ── message ──────────────▶  app/api/review/route.ts
   │                                         ├─ lib/review.ts      rules
   │  ◀────────── findings, questions ────   └─ lib/ai-review.ts   Gemini (optional)
   ├─ lib/workflow.ts   conflicts, answers, question order
   ├─ lib/review.ts     documents, and the rules when offline
   └─ localStorage      saved drafts, question feedback
```

## From message to brief

1. **Validate.** The route accepts 5 to 5,000 characters and checks the body with Zod.
2. **Read.** `reviewRequest` splits the message into clauses and matches each one against patterns for deliverables, features, dates, budgets, responsibilities and approval. Tentative or negative wording never becomes confirmed work.
3. **Prove.** Every confirmed or unclear finding carries a quote. `hasValidEvidence` checks that the quote appears in the message.
4. **Group.** `prepare` moves competing statements out of the findings and into conflicts.
5. **Decide.** `project` combines findings, applied decisions and recorded answers. It is recalculated from the originals each time, so any decision can be reopened without loss.
6. **Write.** `makeBrief`, `makeChecklist` and `makeMessage` turn the result into text.

## Files

| File | Purpose |
| --- | --- |
| `lib/review.ts` | Rules, questions, evidence check, documents |
| `lib/workflow.ts` | Conflicts, answers, question order, readiness, draft format |
| `lib/ai-review.ts` | Gemini request and filtering of its suggestions |
| `app/api/review/route.ts` | Validation, AI limit, fallback to rules |
| `app/page.tsx` | Page state and layout |
| `app/findings.tsx`, `conflicts.tsx`, `questions.tsx`, `drafts.tsx`, `dialog.tsx` | Interface sections |

## Question order

Open conflicts come first because they block a quote. Next come questions about scope, timing and budget, then planning, then style. A **Useful** vote moves that type of question up and **Less useful** moves it down. Only the type and the vote are stored. **Ask first** overrides the order for one review.

## Drafts

Each draft is one `localStorage` record under `briefready:v1:`. Zod checks it when it is read, so a damaged record is skipped and the others still load. Expired drafts are deleted on load and once a minute while the page is open. Drafts saved by earlier versions still open.

## When something fails

| Problem | Result |
| --- | --- |
| Invalid request | A message says what to change |
| Server unreachable or slow | The same rules run in the browser |
| AI error, timeout or limit reached | Standard review with a notice |
| AI returns a quote that is not in the message | The suggestion is dropped |
| Storage blocked or full | A message suggests downloading instead |
| Closing the page with unsaved work | The browser asks first |

## Access and appearance

Next.js middleware validates a Supabase cookie session before serving the workspace or review API. The browser and middleware use @supabase/ssr for cookie handling and token refresh. Authenticated responses are private and not cached.

The public /judge entry issues a signed, HttpOnly evaluation cookie lasting four hours. The middleware verifies its signature, issuer, audience and expiry. This is self-selected evaluation access, not proof of a judge identity or an administrative role. Exit judge mode removes the cookie. The old ?mode=judge link redirects to the same entry.

A global theme control applies light or dark CSS variables on login and workspace pages. It uses the system setting initially and stores a manual choice in local storage. A small initial script applies the saved theme before the first paint.
