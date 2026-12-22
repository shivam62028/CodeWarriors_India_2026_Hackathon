# BriefReady

CodeWarriors Round 2 working prototype by PowerRangersSPD. BriefReady converts one pasted client request into an evidence-backed, editable project brief, deliverables checklist, and client questions.

## Run

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Run `npm test` for focused behavior checks and `npm run build` for a production build.

## Demo

Open [the live demo](https://briefready-codewarriors.vercel.app), choose **Try the bakery example**, then **Review request**. The original message stays visible under **Original wording**, with confirmed phrases underlined and vague phrases highlighted. The website and named pages appear as confirmed. “Modern” and “quickly” remain unclear. Edit or remove a requirement and inspect the generated outputs. Each output has an editable copy. **Use generated text** replaces manual edits with the latest review. **Download all as .txt** saves the current brief, checklist, questions and source as a text file for offline inspection.

Try a second request: “Build a website or mobile app. Add a Contact page. Do not add payments.” The project type stays open, the Contact page appears in the checklist, and the exclusion appears under **Out of scope** in the brief.

**Review with AI suggestions** uses Google Gemini 2.5 Flash through the Gemini API to suggest additional project-specific points and questions. AI points stay Unclear, and any point without an exact quote from the request is discarded. The standard review works independently. Selecting AI sends the pasted request to Google; the app does not save it. To activate, create a Gemini API key in Google AI Studio, add it to the Vercel project as `GEMINI_API_KEY` for Production, and redeploy. The AI button stays hidden until the server detects the key.

The review also separates firm work from tentative add-ons in the same sentence. For example, “Build a website and maybe add payments later” confirms the website while keeping payments open. “Build a website without payments” confirms the website and lists payments as out of scope.

## How it works

The Next.js API route validates requests at 5–5,000 characters. Rules detect common deliverables, features, client content responsibilities, dates and vague wording. Where the rules see competing dates, tentative language or a possible exclusion, they ask for clarification. Confirmed and unclear cards cite exact words. The interface checks source quotes before copying. Outputs live in browser memory and project text is neither persisted by the app nor sent to a model provider.

Rules are tuned for common English project requests. They can miss unfamiliar terms or interpret compound sentences too conservatively. Review the source and edit the generated draft before sharing it. Manually edited output is free text and requires the user's review.

The automated tests cover quotes, editable requirements, vague requests, alternative deliverables, explicit exclusions, and calendar dates that should stay separate from the launch date.

## Deploy

Deploy the project directory to a Next.js host that supports server routes. Use Node.js 22, `npm ci`, and `npm run build`. For a self-hosted Node.js deployment, start the result with `npm start`. No credentials or environment variables are needed. Check the deployed URL in a signed-out browser before sharing it with judges.

## Stack and disclosure

Next.js, React, TypeScript and Zod. Fonts are Schibsted Grotesk and Source Serif 4 from Google Fonts, self-hosted at build time through `next/font`. The initial Round 2 prototype used deterministic rules in place of the optional hosted model proposed in Round 1. A later update added the optional Gemini API review; the rule-based path remains available. AI coding assistance was used to build the prototype. Implementation files were present on December 20, 2026 at approximately 1:08 a.m. IST, ahead of the 10:00 a.m. opening in the selection email. Ask the organizer how to declare the existing work before entering it for judging.

## Proposed Round 3 improvements

1. Let the user reconcile conflicting clauses and record which client answer supersedes each one.
2. Add opt-in local draft saving, reopening and deletion with a visible retention setting.
3. Improve question ordering using feedback from timed user walkthroughs, and show the decision each question will unblock.

## License

BriefReady is licensed under the [MIT License](LICENSE).
