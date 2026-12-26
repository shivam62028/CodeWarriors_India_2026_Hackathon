from pathlib import Path
from reportlab.platypus import Image, KeepTogether, PageBreak, Paragraph, SimpleDocTemplate, Table
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
root = Path(__file__).resolve().parent
pdfmetrics.registerFont(TTFont('Segoe', 'C:/Windows/Fonts/segoeui.ttf'))
pdfmetrics.registerFont(TTFont('SegoeBold', 'C:/Windows/Fonts/segoeuib.ttf'))
styles = {
 'title': ParagraphStyle('title', fontName='SegoeBold', fontSize=29, leading=36, textColor=HexColor('#173d37'), spaceAfter=16),
 'h': ParagraphStyle('h', fontName='SegoeBold', fontSize=12, leading=17, textColor=HexColor('#173d37'), spaceBefore=12, spaceAfter=6),
 'p': ParagraphStyle('p', fontName='Segoe', fontSize=10.5, leading=16, textColor=HexColor('#243e37'), spaceAfter=9),
 'small': ParagraphStyle('small', fontName='Segoe', fontSize=9, leading=13, textColor=HexColor('#52645f'), spaceAfter=9),
 'caption': ParagraphStyle('caption', fontName='Segoe', fontSize=8.5, leading=12, textColor=HexColor('#52645f'), spaceBefore=4, spaceAfter=6),
}
story=[]
def p(t,s='p'): story.append(Paragraph(t,styles[s]))
def h(t): p(t,'h')
def page(): story.append(PageBreak())
def picture(name, width):
 path = str(root/'images'/name)
 w, h_ = ImageReader(path).getSize()
 return Image(path, width, width*h_/w)
def figure(name, width, caption):
 image = picture(name, width); image.hAlign = 'LEFT'
 story.append(KeepTogether([image, Paragraph(caption, styles['caption'])]))
p('ROUND 3 / FINAL PRODUCT REPORT','small')
p('BriefReady','title')
p('Know what to ask before you quote')
p('PowerRangersSPD · Shivam Kumar · CodeWarriors India 2026','small')
p('Updated 27 December 2026','small')
h('Working product and source code')
p('<link href="https://briefready-codewarriors.vercel.app/">briefready-codewarriors.vercel.app</link>')
p('<link href="https://github.com/shivam62028/CodeWarriors_India_2026_Hackathon">github.com/shivam62028/CodeWarriors_India_2026_Hackathon</link>','small')
h('Why I built it')
p('Freelancers often receive a short client message that mixes firm requirements with vague ideas and conflicting instructions. Quoting too early can lead to extra work and disagreements about what was agreed. BriefReady helps review that message before the freelancer commits to a price or delivery date.')
p('The app separates confirmed requirements, unclear wording and missing decisions. It keeps the client’s original words as evidence and turns the result into an editable project brief, deliverables checklist and message to the client. No account is needed.')
h('The journey a judge can try')
p('Choose Conflicting instructions and select Review message. The bakery example asks for a website and Menu page, both requests and refuses payments, and gives two launch dates. Resolve the conflicts by choosing 5 January and no payments at launch, then record what the client confirmed.')
p('Record a budget of ₹25,000 and approval criteria covering the Menu page, mobile layout and website links. The brief updates with those answers and the status becomes Ready to quote. The user can edit, copy or download the documents, save a draft and reopen it after a refresh.')
p('Ready to quote reflects the app’s checks. The user still reviews the result against the client’s request before sharing it.','small')
figure('review.png', 285, 'The bakery example after review: the original message on the left, the conflicts to settle on the right.')
page()
p('The three promised improvements','title')
p('All three commitments carried forward from Round 2 are implemented in the live product.','small')
h('1. Resolve competing requirements')
p('Competing statements appear together in the client’s own words. The user selects the statement that applies and records the client’s answer. The brief, checklist and questions update from that decision. A decision can be reopened if the client changes their mind.')
p('The bakery tests confirmed both date and payment conflicts. Selecting 5 January removed the competing date from agreed terms. Refusing payments kept them off the checklist and placed them out of scope.')
h('2. Resume drafts')
p('Saving is optional. Users can name a draft, choose a retention period of 1, 7, 30 or 90 days, reopen it after a refresh, update it and delete it with confirmation. Automatic saving of further changes is available after the first save.')
p('Each saved draft shows the date it expires. Tests covered repeated saving, automatic saving, restoration of edits, cancelled and confirmed deletion, expiry and damaged records. Drafts remain in the same browser profile.')
h('3. Make questions more useful')
p('Each question shows the decision its answer unlocks. Conflicts lead the standard order, followed by information needed for a quote and planning. Ask first puts one question on top. Useful and Less useful change the order and retain preferences for that question type in the browser.')
p('Tests checked ranking changes, reset behaviour and feedback affecting a later review. The bakery budget question could be moved ahead of the remaining questions.')
story.append(Table([[picture('conflict.png', 262), picture('questions.png', 215)],
 [Paragraph('Choosing the statement that applies.', styles['caption']), Paragraph('Each question names the decision it unlocks.', styles['caption'])]],
 colWidths=[276, 215], hAlign='LEFT', style=[('VALIGN',(0,0),(-1,-1),'TOP'),('LEFTPADDING',(0,0),(-1,-1),0),('TOPPADDING',(0,0),(-1,-1),2),('BOTTOMPADDING',(0,0),(-1,-1),0)]))
page()
p('Features and architecture','title')
h('Other improvements after Round 2')
p('Open questions now accept recorded client answers, including budget and approval. Scope answers can update the checklist and decisions can be reopened. The interface shows the original request, finding totals and a way to rebuild edited documents with confirmation.')
p('Other reliability work includes input errors, unsaved-work prompts, undo after removal, damaged-draft handling and mobile layout adjustments. Standard review remains available when AI or the review server cannot be reached.')
h('Complete feature list')
for t in [
'Review messages from 5 to 5,000 characters, with findings sorted into confirmed, unclear and missing.',
'Recognise common deliverables, features, dates, budgets, exclusions and content responsibilities, with source quotes highlighted in the original message.',
'Resolve conflicting instructions, record and reopen client answers, and check readiness to quote.',
'Rank questions, collect usefulness feedback and show the decision each answer unlocks.',
'Edit findings, questions and documents, add missing points and undo a removal.',
'Generate a project brief, deliverables checklist and client message. Copy each document or download all three with the original request.',
'Open the prepared client message in email or WhatsApp for the user to review and send.',
'Save, reopen, update and delete local drafts, with retention settings and optional automatic saving.',
'Request Google Gemini suggestions, filter them against exact source quotes and mark accepted suggestions Unclear.',
'Use the standard rules when AI fails, or run the rules in the browser when the review server is unreachable.'
]: p('• '+t,'small')
h('How the parts fit together')
p('BriefReady is a Next.js 15 application using React and TypeScript, hosted on Vercel. Zod validates API input and saved data. There is no database. The browser sends a message to the review API, which runs the rules engine and returns findings and questions.')
p('A decision layer groups competing statements and combines the findings with recorded answers. Documents are recalculated from that state, allowing a decision to be reversed without losing the original request. Drafts and question preferences use browser local storage.')
p('The AI option calls Gemini from the server using GEMINI_API_KEY. The key stays out of the browser. Suggestions without an exact quote from the message are dropped. If Gemini fails, the user receives the standard review with a notice.')
p('The standard API does not store client messages. AI review sends the message to Google Gemini. The interface asks users to remove passwords and private details first.','small')
page()
p('Testing and observed results','title')
p('Verified on 26 and 27 December 2026. These results describe the checks actually run.','small')
h('30 automated tests passed')
p('The suite covers review rules, evidence validation, conflicts, answers, question ordering, readiness and the saved-draft format. The production build also passed.')
h('14 browser runs passed on the live site')
p('Seven journeys ran at 375 px and 1366 px in Chromium. All 14 runs passed on the public Vercel URL and on the local production build. The journeys cover bakery export, bad input, conflicts, answers, feedback, drafts and offline review.')
h('Budget, approval and document checks')
p('The bakery journey recorded a ₹25,000 budget and approval criteria, verified both in the brief and checked Ready to quote. It copied the brief, checklist and client message and compared the clipboard text with each displayed document. The downloaded file was checked for the original request and all three documents.')
h('Live Gemini review')
p('Successful server responses reported method “ai” on both desktop and phone widths. The desktop request returned three suggestions and the phone request returned two. The checks confirmed that suggestions were marked Unclear and their quotes appeared in the source request. AI was tested separately from the repeatable browser suite.')
h('Draft and reliability checks')
p('Live draft checks confirmed the “Expires on” label. Saving twice, automatic saving, reopening after refresh, deletion confirmation, expired records and damaged data passed. Other checks covered invalid requests, stale output, undo, unknown pages and offline review.')
h('Observed limitations of verification')
p('Some live connections timed out during testing. Later requests and the complete live browser suite passed. The cause of the intermittent timeouts was not established. No uptime guarantee is claimed.')
p('Testing used Chromium at phone and desktop widths. Safari, Firefox, real-device testing, large-scale load testing and an independent user study were not part of this verification. Gemini responses vary and depend on availability and quota.','small')
h('Reproduce the checks')
p('Run npm ci, npm test and npm run build, then npm start. Install Python Playwright and its Chromium browser, then run python -X utf8 tests/journey.py http://localhost:3000. Full instructions are in README.md and docs/testing.md.','small')
page()
p('Limits and future development','title')
h('Current product limits')
p('The rules work best with common English project wording. Unusual phrasing, other languages and projects with multiple milestones may need manual corrections. The user should check the brief against the original message.')
p('Drafts do not sync between devices. Anyone using the same browser profile can open them, and clearing browser data removes them. The AI request limit is a basic per-server safeguard. The app prepares client messages but the user sends them.')
h('Roadmap')
for title, detail in [
('Test with freelancers','Observe five freelancers reviewing real client messages, then fix missed findings and confusing steps.'),
('Hindi and Hinglish','Extend request recognition and test common mixed-language messages.'),
('Milestones','Represent several stages with separate deliverables, dates and approval points.'),
('Client answer link','Let a client answer open questions through a private link, with clear access and retention controls.'),
('Optional account sync','Allow users who need it to carry drafts across devices while keeping the current account-free workflow.')]:
 h(title); p(detail)
h('Contribution and timing')
p('Shivam Kumar is the solo participant under team PowerRangersSPD. AI coding assistants, including OpenAI Codex and Claude, were used significantly for implementation, tests and documentation. The participant is responsible for reviewing and submitting the work.','small')
p('The first prototype files predate the Round 2 opening. Round 3 work began on 26 December 2026 before the announced 11:59 PM IST opening. The repository history records the timing. Eligibility remains subject to organizer review.','small')
def footer(c,d):
 c.setStrokeColor(HexColor('#d9a532')); c.setLineWidth(2); c.line(52,800,543,800)
 c.setFont('Segoe',8); c.setFillColor(HexColor('#52645f'))
 c.drawString(52,29,'BriefReady / PowerRangersSPD / Round 3')
 c.drawRightString(543,29,str(d.page))
doc=SimpleDocTemplate(str(root/'BriefReady_Round3.pdf'),pagesize=(595.28,841.89),leftMargin=52,rightMargin=52,topMargin=56,bottomMargin=49,title='BriefReady - Round 3 Final Product Report',author='Shivam Kumar | PowerRangersSPD')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
