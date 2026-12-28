"""Builds docs/BriefReady_Round3.pdf. Run: python docs/update_pdf.py (needs reportlab, Windows fonts)."""
from pathlib import Path

from reportlab.lib.colors import HexColor
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Image, KeepTogether, ListFlowable, ListItem, PageBreak, Paragraph, SimpleDocTemplate, Spacer, Table

ROOT = Path(__file__).resolve().parent
SITE = 'https://briefready-codewarriors.vercel.app/'
REPO = 'https://github.com/shivam62028/CodeWarriors_India_2026_Hackathon'
WIDTH = 595.28 - 2 * 62

for name, file in [('Body', 'calibri'), ('Body-Bold', 'calibrib'), ('Body-Italic', 'calibrii'), ('Body-BoldItalic', 'calibriz')]:
    pdfmetrics.registerFont(TTFont(name, f'C:/Windows/Fonts/{file}.ttf'))
pdfmetrics.registerFontFamily('Body', normal='Body', bold='Body-Bold', italic='Body-Italic', boldItalic='Body-BoldItalic')

INK, NAVY, GREY, LINE = HexColor('#1c1c1c'), HexColor('#1e3a5f'), HexColor('#5a5a5a'), HexColor('#bfc5cc')
body = ParagraphStyle('body', fontName='Body', fontSize=11, leading=15.2, textColor=INK, spaceAfter=8)
title = ParagraphStyle('title', parent=body, fontName='Body-Bold', fontSize=26, leading=31, textColor=NAVY, spaceAfter=2)
subtitle = ParagraphStyle('subtitle', parent=body, fontSize=13.5, leading=18, textColor=GREY, spaceAfter=10)
h1 = ParagraphStyle('h1', parent=body, fontName='Body-Bold', fontSize=15.5, leading=20, textColor=NAVY, spaceBefore=13, spaceAfter=5, keepWithNext=1)
h2 = ParagraphStyle('h2', parent=body, fontName='Body-Bold', fontSize=11.5, leading=16, spaceBefore=5, spaceAfter=2, keepWithNext=1)
caption = ParagraphStyle('caption', parent=body, fontName='Body-Italic', fontSize=9.5, leading=12.5, textColor=GREY, spaceBefore=4, spaceAfter=10)
cell = ParagraphStyle('cell', parent=body, fontSize=10.3, leading=13.6, spaceAfter=0)

story = []


def text(value, style=body):
    story.append(Paragraph(value, style))


def link(url):
    return f'<link href="{url}" color="#1a56a0">{url.removeprefix("https://").rstrip("/")}</link>'


def bullets(items):
    story.append(ListFlowable([ListItem(Paragraph(i, ParagraphStyle('li', parent=body, spaceAfter=3)), leftIndent=16) for i in items],
                              bulletType='bullet', bulletFontSize=8, bulletOffsetY=-2, leftIndent=16))
    story.append(Spacer(1, 6))


def table(rows, widths, header=True):
    data = [[Paragraph(f'<b>{c}</b>' if (header and r == 0) else c, cell) for c in row] for r, row in enumerate(rows)]
    style = [('VALIGN', (0, 0), (-1, -1), 'TOP'), ('LINEBELOW', (0, 0), (-1, -1), 0.5, LINE),
             ('LEFTPADDING', (0, 0), (-1, -1), 4), ('RIGHTPADDING', (0, 0), (-1, -1), 8),
             ('TOPPADDING', (0, 0), (-1, -1), 4), ('BOTTOMPADDING', (0, 0), (-1, -1), 5)]
    if header:
        style.append(('LINEBELOW', (0, 0), (-1, 0), 1, NAVY))
    story.append(Table(data, colWidths=widths, hAlign='LEFT', style=style))
    story.append(Spacer(1, 10))


def figure(file, width, words):
    path = str(ROOT / 'images' / file)
    w, h = ImageReader(path).getSize()
    frame = Table([[Image(path, width, width * h / w)]], hAlign='LEFT',
                  style=[('BOX', (0, 0), (-1, -1), 0.5, LINE)] + [(f'{s}PADDING', (0, 0), (-1, -1), 0) for s in ('LEFT', 'RIGHT', 'TOP', 'BOTTOM')])
    story.append(KeepTogether([frame, Paragraph(words, caption)]))


text('BriefReady', title)
text('Know what to ask before you quote', subtitle)
table([
    ['<b>Submission</b>', 'CodeWarriors India 2026, Round 3'],
    ['<b>Team</b>', 'PowerRangersSPD (solo): Shivam Kumar'],
    ['<b>Live project</b>', link(SITE)],
    ['<b>Source code</b>', link(REPO)],
    ['<b>Updated</b>', '28 December 2026'],
], [88, WIDTH - 88], header=False)

text('1. The problem', h1)
text('A freelancer often gets a job as a few lines on WhatsApp or email. The message might ask for a website, mention payments, rule payments out again two lines later, and give two different launch dates. If the freelancer quotes from that, the missing details turn into unpaid work or an argument.')
text('BriefReady reads the message before the quote goes out. It sorts what the client said into confirmed, unclear and missing, and keeps the client’s exact words next to each point. From there it writes a project brief, a checklist and a message to send back to the client. There is nothing to sign up for.')

text('2. Try it in two minutes', h1)
story.append(ListFlowable([ListItem(Paragraph(i, ParagraphStyle('li', parent=body, spaceAfter=3)), leftIndent=18) for i in [
    'Open the site, choose the <b>Conflicting instructions</b> example and press <b>Review message</b>. A bakery wants a website, but has asked for payments and refused them, and has given two launch dates.',
    'Settle both conflicts. For example, pick 5 January and no payments at launch, and note what the client said.',
    'Under Questions, record a budget of ₹25,000 and what the client will check before approving the work.',
    'The status changes to <b>Ready to quote</b>. Copy or download the documents, or save the draft and refresh the page to see it come back.',
]], bulletType='1', bulletFormat='%s.', bulletFontName='Body', bulletFontSize=11, leftIndent=18))
story.append(Spacer(1, 8))
figure('review.png', 330, 'Figure 1. The bakery message on the left and the two conflicts found in it on the right.')

text('3. The three improvements promised in Round 2', h1)
text('Resolve competing requirements', h2)
text('When a message contradicts itself, both statements are shown side by side in the client’s words. You choose the one that applies and write down the client’s answer. The brief, checklist and remaining questions follow that choice, and it can be reopened if the client changes their mind. In the bakery example, refusing payments takes them off the checklist and lists them as out of scope.')
figure('conflict.png', 360, 'Figure 2. Choosing between two launch dates.')
text('Resume drafts', h2)
text('A review can be saved under a name and kept for 1, 7, 30 or 90 days. It survives a refresh, shows its expiry date, and asks before it is deleted. After the first save, later changes can be saved automatically. Drafts stay in the browser, so client messages are not kept on a server.')
text('Make questions more useful', h2)
text('Every question says which decision it unlocks. Conflicts come first, then whatever is needed for a price, then planning details. <b>Ask first</b> moves a question to the top. Marking questions <b>Useful</b> or <b>Less useful</b> changes the order, and the browser remembers this for later reviews.')
figure('questions.png', 320, 'Figure 3. Questions in order, each with the decision it unlocks.')

story.append(PageBreak())
text('4. Other changes since Round 2', h1)
bullets([
    'Client answers can be recorded against any open question, and they update the documents.',
    'The original request stays on screen with the matching phrases highlighted.',
    'Removing a finding can be undone, and leaving with unsaved work gives a warning.',
    'Damaged drafts, bad input and a lost connection are handled with a clear message.',
    'The layout was redone for phones as well as laptops.',
    'The review understands more everyday wording. Testing on 27 December showed that “customers should order cakes online and pay by card” was reported as having no features. That is fixed, and the sentence is now one of the tests.',
])

text('5. Complete feature list', h1)
table([
    ['Area', 'What it does'],
    ['Review', 'Takes messages of 5 to 5,000 characters. Finds deliverables, pages, features, dates, budgets, exclusions and who supplies the content, each with its source quote.'],
    ['Conflicts', 'Shows contradicting dates, budgets and features together, records the decision and lets it be reopened.'],
    ['Questions', 'Ranks open questions, explains each one, records answers and learns from Useful and Less useful.'],
    ['Editing', 'Findings, questions and documents can be edited. Missing points can be added and removals undone.'],
    ['Documents', 'Project brief, deliverables checklist and client message. Copy each one, or download all three with the original request.'],
    ['Sending', 'Opens the client message in email or WhatsApp. The user reads it and sends it.'],
    ['Drafts', 'Save, reopen, update and delete, with an expiry date and optional automatic saving.'],
    ['Readiness', 'Shows whether scope, date and budget are settled enough to quote.'],
    ['AI option', 'Adds suggestions from Google Gemini. They are marked Unclear until the user checks them.'],
    ['Fallback', 'Uses the standard review if Gemini fails, and runs in the browser if the server cannot be reached.'],
], [76, WIDTH - 76])

story.append(PageBreak())
text('6. How it is built', h1)
text('BriefReady is a Next.js 15 app written in React and TypeScript and hosted on Vercel. It has no database. A review goes through these steps:')
table([
    ['Step', 'What happens', 'Code'],
    ['Check', 'The API validates the message with Zod.', 'app/api/review'],
    ['Review', 'The rules split the message into statements and return findings and questions.', 'lib/review.ts'],
    ['AI (optional)', 'The server asks Gemini for suggestions and drops any without an exact quote from the message.', 'lib/ai-review.ts'],
    ['Decide', 'Contradicting findings are grouped and combined with the client’s answers.', 'lib/workflow.ts'],
    ['Write', 'The documents are rebuilt from the current decisions, so any decision can be reversed.', 'lib/review.ts'],
], [76, WIDTH - 76 - 92, 92])
text('The standard review does not store the message. The AI option sends it to Google Gemini, and the page asks users to remove passwords and private details first. The Gemini key stays on the server. Drafts and question preferences are kept in the browser’s local storage.')

text('7. Testing', h1)
text('These checks were run from 26 to 28 December 2026.')
table([
    ['Check', 'Result'],
    ['Unit tests', '34 of 34 passed. They cover the review rules, conflicts, answers, question order, readiness, saved drafts and Gemini replies.'],
    ['Browser tests', '7 journeys at phone (375 px) and laptop (1366 px) width. All 14 runs passed on the live site and on a local production build.'],
    ['Full bakery journey', 'Budget and approval appeared in the brief, the status reached Ready to quote, and the copied and downloaded text matched the screen.'],
    ['Bad input', 'Empty, too short, too long and malformed requests were refused. Unknown pages returned a 404.'],
    ['Drafts', 'Saving twice, refreshing, automatic saving, deleting, expiry and damaged data all behaved correctly.'],
    ['AI review', 'Suggestions were marked Unclear and their quotes were found in the message. Checks on 28 December found that some Gemini replies were being rejected and the backup model had been withdrawn. Both were fixed and tested again.'],
], [104, WIDTH - 104])
text('A few page loads on the live site timed out during earlier testing and passed when repeated. The cause was not found. The browser tests use Chromium only: Safari, Firefox, real phones and heavy traffic have not been tested, and no freelancers outside the project have tried it yet.')
text('To repeat the checks, run <b>npm ci</b>, <b>npm test</b> and <b>npm run build</b>. The browser tests are explained in docs/testing.md.')

story.append(PageBreak())
text('8. Known limits', h1)
bullets([
    'The rules expect ordinary English. Unusual wording, Hindi and Hinglish can be missed, so the brief should be checked against the message.',
    'A project with several stages and dates has to be corrected by hand.',
    'Drafts do not move between devices, and anyone using the same browser profile can open them.',
    'Gemini is sometimes busy. The app tries again with a second model, then falls back to the standard review.',
    'The limit on AI requests is counted by each server separately, so it is only a basic safeguard.',
])

text('9. Roadmap', h1)
table([
    ['Next step', 'Why'],
    ['1. Sit with five freelancers', 'Watch them use it on real client messages and fix what it misses or what slows them down.'],
    ['2. Hindi and Hinglish', 'Many clients in India write in a mix of languages.'],
    ['3. Milestones', 'Larger jobs need separate deliverables, dates and approvals for each stage.'],
    ['4. Client answer link', 'Clients could answer the open questions themselves through a private link.'],
    ['5. Optional accounts', 'For people who want their drafts on more than one device. Using it without an account would stay possible.'],
], [140, WIDTH - 140])

text('10. Contribution and timing', h1)
text('I am the only participant in this team, and I directed the project from start to finish. My part of the work was:')
bullets([
    '<b>Product direction.</b> I set the goals for each round of changes and decided what went into the final version.',
    '<b>Design decisions.</b> I turned down an earlier design because it looked childish, and asked for the formal layout the app has now.',
    '<b>Review and corrections.</b> When a redesign dropped parts I wanted, I had them put back, including the original request panel and the finding totals.',
    '<b>Final checks.</b> I asked for the finished site to be tested again before submission and approved the wording fix described in section 4.',
])
text('I used AI coding assistants, including OpenAI Codex and Claude, as tools for a significant part of the code, tests and documentation. The product decisions were mine, and I am responsible for the work I am submitting.')
text('The first prototype files were made before Round 2 opened. Work on Round 3 began on 26 December 2026, before the announced 11:59 PM IST opening, and continued after it. The commit history shows the times. Eligibility is for the organisers to decide.')


def footer(canvas, doc):
    canvas.setFont('Body', 9)
    canvas.setFillColor(GREY)
    canvas.drawString(62, 32, 'BriefReady, Round 3 report')
    canvas.drawRightString(595.28 - 62, 32, f'Page {doc.page}')


SimpleDocTemplate(
    str(ROOT / 'BriefReady_Round3.pdf'), pagesize=(595.28, 841.89), leftMargin=56, rightMargin=56, topMargin=52, bottomMargin=54,
    title='BriefReady: Round 3 report', author='Shivam Kumar, PowerRangersSPD',
).build(story, onFirstPage=footer, onLaterPages=footer)
