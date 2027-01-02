# Testing

## Unit tests

`npm test` runs 34 tests on the rules, conflicts, answers, question order, readiness, saved draft format and the handling of Gemini replies (with a stand-in for Gemini). They use realistic client messages and need no setup beyond `npm ci`.

## Browser tests

`tests/journey.py` runs seven journeys, each at 375 px and 1366 px wide.

```sh
python -m pip install playwright
python -m playwright install chromium
npm run build
npm start
```

In a second terminal:

```sh
python -X utf8 tests/journey.py http://localhost:3000
```

Add a journey name to run only that one, for example `drafts`.

| Journey | What it checks |
| --- | --- |
| `bakery_export` | Budget and approval answers, ready-to-quote status, all three clipboard outputs, complete download |
| `bad_input` | Empty, short, long and unreadable text; malformed API requests; unknown pages; HTML in a message |
| `conflicts` | Selecting a statement, recording the answer, updating documents, reopening |
| `answers` | Recording answers, optional features, checklist and brief, reopening |
| `feedback` | Votes changing the order now and in the next review, reset, ask first |
| `drafts` | Save twice, automatic saving, refresh, reopen, copy, download, delete, expiry, damaged data |
| `offline` | Review without a connection, undo, clearing a review |

## Not covered

On 26 December 2026, all 14 browser runs passed on the live site and locally. Separate live Gemini checks returned AI suggestions at both widths and verified their source quotes and Unclear status. Responses vary. Some live connections timed out before later successful checks. Tests run in Chromium only. No independent user study has been carried out.

## Login gate and themes

Run `python -X utf8 tests/access.py http://localhost:3000`. The checks cover the server-side login redirect, unauthorized review requests, forged judge cookies, explicit judge entry/exit, saved light/dark preference across reloads and pages, system dark preference, and layouts at 375 px and 1366 px. The existing review journeys enter through /judge. Account verification and a real email/password session are checked separately against the live service.

Live checks on 3 January 2027 passed for the server gate and themes at both widths. A separate test account completed OTP verification, password sign-in, authenticated API access, a review in dark mode, session persistence across refresh and sign-out. After sign-out, both page and API access were denied. The four-hour judge expiry is enforced by signed-token verification, but the browser test did not wait four hours.
