# BriefReady

[Open BriefReady](https://briefready-codewarriors.vercel.app/) · CodeWarriors India 2026 · PowerRangersSPD · Shivam Kumar

BriefReady helps a freelancer decide what to quote for. Paste a client message, check the words behind each finding, and copy the brief, checklist or follow-up questions. No account is needed.

## Try the three Round 3 changes

1. Choose **Try conflicting instructions**, then **Review request**. Compare the two quoted dates and the two payment instructions. Open **Questions** to see the blockers. Payments stay out of the checklist while unresolved. Pick the exclusion, type “No online payments for launch” and apply it. Open **View brief** to see the decision. Reopen it to correct it.
2. Name the review and choose **Save draft**. Refresh, open it and check the answers and edits. Save again after edits to update that copy. Delete removes the stored version. The working copy stays open until reset or reload.
3. Use **Client questions** to see what each answer settles. Conflicts come first, then scope and timing, planning and visual preferences. Choose **Ask first** to override the order for this review. Reopen a decision to bring its question back. The brief and question export follow the order.

Manually edited outputs are independent. Use **Use generated text** to refresh one. Applying a decision asks before replacing manual output edits. Check the original message before sharing. Downloads contain the source request.

Try “Build a website or mobile app. Add a Contact page.” Select the product the client chose, enter their answer and apply it. Only the selected product and the Contact page become tasks.

## Run from a clean checkout

Use Node.js 22 and npm with internet access for packages and Google Fonts during build.

~~~sh
git clone https://github.com/shivam62028/CodeWarriors_India_2026_Hackathon.git
cd CodeWarriors_India_2026_Hackathon
npm ci
npm test
npm run dev
~~~

Open http://localhost:3000. For production, stop the development server, run `npm run build`, then `npm start`. Deploy the repository root as a Next.js project on Vercel.

## Implementation and data

- React and TypeScript manage findings, client answers, source highlights and editable outputs. The Next.js route in app/api/review validates requests with Zod. Standard mode uses lib/review.ts to extract common English features, exclusions, responsibilities, dates and vague terms.
- lib/workflow.ts groups competing dates, product alternatives and recognised scope conflicts, computes confirmed and pending items and orders questions. A user-selected quote and written answer are required to apply a choice. Original options remain visible. Decisions are recorded separately from client quotes.
- app/drafts.tsx stores explicitly saved reviews in localStorage for 1, 7, 30 or 90 days from the last save. The app clears expired entries on load and while open. Storage is browser-specific and readable by others using the same profile. No server database. Avoid confidential data.
- Optional AI uses Google Gemini 2.5 Flash with Flash-Lite on HTTP 503. Set GEMINI_API_KEY in .env.local or Vercel Production and restart or redeploy. Keep it server-side. AI mode sends the request to Google. Suggestions require matching quotes and start as unclear. Service errors fall back to rules.
- The interface uses IBM Plex Sans and Serif via next/font. The app supports copying, text downloads and starting over. It does not message clients.

## Verification and limits

Run npm test for 16 checks covering evidence, updates, scope, dates, rankings and validation. The browser test in tests/journey.py requires Python with Playwright and Chromium. Install with `python -m pip install playwright` and `python -m playwright install chromium`. With the server running, run `python -X utf8 tests/journey.py http://localhost:3000`. It uses a fresh temporary browser profile.

Unusual phrasing and separate milestones can confuse the rules. AI can misinterpret real quotes. Priority is heuristic with a user override. No independent user study has been completed. Next steps are timed freelancer walkthroughs, better milestone recognition and tests for more languages.

## Contribution and timing

Shivam Kumar is the solo participant. Significant AI assistance including OpenAI Codex was used for implementation, tests and documentation. The initial prototype files predated the Round 2 opening on 20 December at 10 AM IST. Round 3 changes were implemented on 26 December 2026 before the announced 11:59 PM IST opening. Eligibility is subject to organizer review.

[MIT license](LICENSE)
