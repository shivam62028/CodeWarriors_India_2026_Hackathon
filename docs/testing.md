# Testing

## Unit tests

`npm test` runs 27 tests on the rules, conflicts, answers, question order, readiness and saved draft format. They use realistic client messages and need no setup beyond `npm ci`.

## Browser tests

`tests/journey.py` runs six journeys, each at 375 px and 1366 px wide.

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
| `bad_input` | Empty, short, long and unreadable text; malformed API requests; unknown pages; HTML in a message |
| `conflicts` | Selecting a statement, recording the answer, updating documents, reopening |
| `answers` | Recording answers, optional features, checklist and brief, reopening |
| `feedback` | Votes changing the order now and in the next review, reset, ask first |
| `drafts` | Save twice, automatic saving, refresh, reopen, copy, download, delete, expiry, damaged data |
| `offline` | Review without a connection, undo, clearing a review |

## Not covered

Gemini's answers vary, so the AI option is checked by hand. Tests run in Chromium only. No independent user study has been carried out.
