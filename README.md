# BriefReady

**[Open the app](https://briefready-codewarriors.vercel.app/)** | CodeWarriors India 2026 | Team PowerRangersSPD (Shivam Kumar)

Freelancers often quote from a chat message that is vague, incomplete or contradicts itself. BriefReady reads that message, shows what the client confirmed and what is still open, and helps you settle the open points before you quote. Users sign in before reviewing. Judges can enter through the public evaluation option without an account.

## Try it in two minutes

1. Choose **Conflicting instructions**, then **Review message**. The message gives two launch dates and both asks for and refuses payments.
2. Under **Findings**, pick the statement that applies, type what the client said and choose **Apply decision**.
3. Under **Questions for the client**, choose **Record answer** on the budget question and enter an amount.
4. Under **Documents**, open the project brief, checklist or client message. Copy or download them.
5. Choose **Save draft**, refresh the page and open the draft again.

## The three improvements promised at Round 2

| Promised | What the app does now |
| --- | --- |
| **Resolve competing requirements.** Let the user record a client answer and select which statement applies. | Competing dates, budgets, product choices and features that are both requested and refused appear as conflicts with the client's exact words. You select one and record the answer. The brief, checklist and questions update, and a decision can be reopened. |
| **Resume drafts.** Opt-in local saving, reopening and deletion with a clear retention setting. | Nothing is saved until you choose **Save draft**. You pick 1, 7, 30 or 90 days and see the deletion date. Drafts can be reopened, updated, saved automatically if you tick the box, and deleted. |
| **Make questions more useful.** Rank them using user feedback and show the decision each question unlocks. | Each question names the decision it unlocks. **Useful** and **Less useful** change the order now and in later reviews. **Ask first** puts one question on top. |

## Features

- Findings sorted into confirmed, unclear and missing, each backed by a quote highlighted in the original message
- Recognises websites, apps, stores, dashboards, chatbots, logos, social posts, print design, video and more, along with common features, dates, budgets, exclusions and content responsibilities
- A "ready to quote" check for scope, delivery date and budget
- Client answers recorded against any question, turned into tasks or terms, and reversible
- Editable findings, questions and documents, with undo after a removal
- Project brief, deliverables checklist and a polite message to the client; copy, download, or open the message in email or WhatsApp
- Optional suggestions from Google Gemini, limited to exact quotes from the message
- Falls back to rules in the browser if the server or AI cannot be reached
- Works on phones and with a keyboard

## Run it yourself

You need Node.js 20.9 or newer, npm, and an internet connection for packages and fonts.

```sh
git clone https://github.com/shivam62028/CodeWarriors_India_2026_Hackathon.git
cd CodeWarriors_India_2026_Hackathon
npm ci
npm run dev
```

Before starting the app, create `.env.local` with a private `JUDGE_SESSION_SECRET` of at least 32 random characters, as described under Accounts and judge access. This enables the local judge workflow. Add the two public Supabase connection settings to enable regular user accounts too.

Open http://localhost:3000. For a production build, run `npm run build` and then `npm start`.

**Optional AI.** Create `.env.local` with `GEMINI_API_KEY=your-key` and restart. Without a key the AI button is hidden and everything else works.

**Deploy.** Import the repository into Vercel as a Next.js project. Add `GEMINI_API_KEY` there if you want AI suggestions.

## Test it

```sh
npm test            # unit tests
npm run typecheck
```

Browser tests need Python. See [docs/testing.md](docs/testing.md). The design is explained in [docs/architecture.md](docs/architecture.md), and the full product summary is in [docs/BriefReady_Round3.pdf](docs/BriefReady_Round3.pdf).

## Accounts and judge access

Regular users must sign in before opening the workspace. The server also validates access to the review API. Choose **Continue as judge** or open `/judge` (the existing `/?mode=judge` link also works) for public evaluation access. This is a self-selected guest mode, with no administrative permissions. It does not verify a visitor’s identity as a judge. Judge sessions last four hours and can be ended explicitly.

Configure `JUDGE_SESSION_SECRET` as a private server environment variable containing at least 32 random characters. Generate one with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`. Store it only in `.env.local` or Vercel, never in Git. Supabase uses browser cookies through `@supabase/ssr`; middleware refreshes and validates user sessions, and signed, HttpOnly cookies authorize judge sessions.

The `/login` page supports email/password sign-in, registration, email confirmation and password reset using Supabase Auth. It is active only when `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are configured. Never use a service-role or secret key in a public variable. Set the Supabase Site URL to the deployed app URL and allow `/login` as a redirect destination. Configure confirmation and password-recovery email delivery in Supabase before claiming these flows are ready for public use.

Registration now verifies email ownership with an OTP entered in the app. In Supabase Authentication > Emails > Confirm sign up, use `docs/signup-email.html` as the body and `Your BriefReady verification code` as the subject. This uses `{{ .Token }}` instead of a confirmation link. The app accepts the provider's 6- to 8-digit code, supports resend with a cooldown and restores the pending email after a refresh. Successful verification opens a signed-in workspace. Later sign-ins use the account's email and password. Password reset continues to use a recovery link. Judge access remains immediate.

Live verification on 3 January 2027 covered a delivered eight-digit OTP, successful account verification, subsequent password sign-in and direct judge entry. Invalid-code and incomplete-code handling and the verification screen after refresh were also checked. SMTP delivery uses the dedicated BriefReady key and the approved source IP in Brevo's allowlist.

Without that service connection, the page explains that accounts are unavailable and offers working judge access. Drafts remain browser-local even after sign-in. There is no account-based draft sync.

Run `python -X utf8 tests/access.py http://localhost:3000` to check server redirects, unauthenticated and forged-cookie API access, judge entry/exit and light/dark mode at mobile and desktop widths. Browser journeys enter through `/judge`.

The theme switch is available on login and workspace pages. It follows the system preference initially and saves a manual light/dark selection in this browser. This preference is independent of account state.

## Privacy

- The standard review sends the message to the app's server, which does not store it.
- The AI option sends the message to Google Gemini.
- Drafts and question preferences stay in the browser. Anyone using the same browser profile can open the drafts.
- Remove passwords and confidential details before pasting a message.

## Known limits

- The rules understand common English phrasing. Unusual wording, long multi-stage plans and other languages can be missed. Check the brief against the original message.
- Drafts do not move between devices.
- The AI request limit is counted separately by each server instance, so it is a basic safeguard.
- No independent user study has been carried out.

## Roadmap

1. Watch five freelancers use BriefReady on real messages, and fix what slows them down.
2. Support Hindi and Hinglish messages.
3. Recognise milestones, so that a project can have more than one date.
4. Let the client answer the questions through a private link.
5. Offer accounts for people who want drafts on several devices.

## Contribution and timing

Shivam Kumar is the solo participant. AI coding assistants, including OpenAI Codex, were used significantly for implementation, tests and documentation. The first prototype files predate the Round 2 opening on 20 December at 10 AM IST. Work on the Round 3 changes began on 26 December 2026, before the announced 11:59 PM IST opening; the commit history shows the times. Eligibility is subject to organizer review.

[MIT license](LICENSE)
