"""Browser tests for the main journeys.

Start the app, then run:  python tests/journey.py http://localhost:3000 [journey name]
"""
import json
import sys

from playwright.sync_api import expect, sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3000"
GYM = "Need an app for our gym. Members can book classes and pay online. Maybe add a newsletter later."


class Page:
    def __init__(self, browser, width):
        self.context = browser.new_context(
            viewport={"width": width, "height": 812},
            permissions=["clipboard-read", "clipboard-write"],
        )
        self.t = self.context.new_page()
        self.t.set_default_timeout(8000)
        self.t.set_default_navigation_timeout(30000)
        self.errors = []
        self.t.on("pageerror", lambda e: self.errors.append(str(e)))
        self.t.goto(URL + '/judge', wait_until="networkidle")

    def click(self, name, n=0):
        self.t.get_by_role("button", name=name, exact=True).nth(n).click()

    def review(self, text):
        self.t.fill("#request", text)
        self.click("Review message")

    def confirm(self, name):
        self.t.locator("dialog").get_by_role("button", name=name, exact=True).click()

    def doc(self, name):
        self.t.locator(".tabs").get_by_role("button", name=name, exact=True).click()
        return self.t.input_value("#output")

    def no_overflow(self):
        assert self.t.evaluate("document.documentElement.scrollWidth <= innerWidth"), "page scrolls sideways"


def bad_input(p):
    go = p.t.get_by_role("button", name="Review message", exact=True)
    for text in ["", "    ", "abc", "12345 67890", "A" * 5001]:
        p.t.fill("#request", text)
        expect(go).to_be_disabled()
    for body, code in [("{", 400), ('{"text":"hi"}', 400), (json.dumps({"text": "x" * 5001}), 400)]:
        r = p.context.request.post(URL + "/api/review", data=body, headers={"Content-Type": "application/json"})
        assert r.status == code, r.status
    assert p.context.request.get(URL + "/nothing-here").status == 404
    p.review("<script>alert(1)</script> Build a website")
    expect(p.t.locator("#reviewTitle")).to_be_visible()
    p.review("qwer asdf zxcv")
    p.confirm("Start new review")
    expect(p.t.get_by_text("No definite deliverable was found")).to_be_visible()


def conflicts(p):
    p.click("Conflicting instructions")
    p.click("Review message")
    boxes = p.t.locator(".conflict")
    expect(boxes).to_have_count(2)
    p.no_overflow()
    assert p.t.evaluate("(e => e.scrollWidth <= e.clientWidth)(document.querySelector('.jump'))"), "section links are cut off"
    assert "☐ Payments" not in p.doc("Checklist")
    for n, answer in enumerate(["Use 5 January", "No online payments at launch"]):
        box = boxes.nth(n)
        expect(box.get_by_role("button", name="Apply decision")).to_be_disabled()
        box.locator("input").nth(n).check()
        box.locator("textarea").fill(answer)
        box.get_by_role("button", name="Apply decision").click()
    brief = p.doc("Project brief")
    assert "Use 5 January" in brief and "No online payments at launch" in brief and "2 January" not in brief
    assert "☐ Payments" not in p.doc("Checklist")
    p.t.fill("#output", "My own checklist")
    p.click("Reopen decision")
    p.click("Replace my edits")
    assert p.t.input_value("#output") != "My own checklist"
    message = p.t.input_value("#request")
    p.t.fill("#request", message + " Changed")
    expect(p.t.get_by_role("button", name="Copy checklist")).to_be_disabled()
    p.click("Undo changes")
    expect(p.t.get_by_role("button", name="Copy checklist")).to_be_enabled()
    expect(p.t.locator("#sourceTitle")).to_be_visible()
    assert "Competing statements" in p.doc("Project brief")


def bakery_export(p):
    p.click("Conflicting instructions")
    source = p.t.input_value("#request")
    p.click("Review message")
    for n, answer in enumerate(["Use 5 January", "No online payments at launch"]):
        box = p.t.locator(".conflict").nth(n)
        box.locator("input").nth(n).check()
        box.locator("textarea").fill(answer)
        box.get_by_role("button", name="Apply decision").click()
    budget = "₹25,000 including design and development"
    approval = "Client approves after checking the menu, mobile layout and links."
    for label, answer in [("How much work", budget), ("sign off", approval)]:
        row = p.t.locator(".questionList > li").filter(has_text=label)
        row.get_by_role("button", name="Record answer").click()
        expect(p.t.get_by_role("button", name="Save answer")).to_be_disabled()
        row.locator(".answerForm textarea").fill(answer)
        p.click("Save answer")
    expect(p.t.get_by_text("Ready to quote", exact=True)).to_be_visible()
    docs = []
    for name in ["Project brief", "Checklist", "Client message"]:
        value = p.doc(name)
        assert value.strip()
        docs.append(value)
        p.click("Copy " + name.lower())
        p.t.wait_for_function("async text => (await navigator.clipboard.readText()).replaceAll('\\r','') === text", arg=value)
    assert budget in docs[0] and approval in docs[0], docs[0]
    with p.t.expect_download() as download:
        p.click("Download all as .txt")
    saved = download.value.path().read_text(encoding="utf8")
    assert all(value in saved for value in [source, *docs])
    p.no_overflow()


def answers(p):
    p.review(GYM)
    rows = p.t.locator(".questionList > li")
    expect(rows.first).to_be_visible()
    before = rows.count()
    date = rows.filter(has=p.t.locator("strong", has_text="When the first version is due"))
    date.get_by_role("button", name="Record answer").click()
    date.locator(".answerForm textarea").fill("15 March 2027")
    p.click("Save answer")
    expect(rows).to_have_count(before - 1)
    extra = rows.filter(has=p.t.locator("strong", has_text="Whether this goes"))
    extra.get_by_role("button", name="Record answer").click()
    p.t.get_by_label("In scope", exact=True).check()
    p.click("Save answer")
    assert "Deadline: 15 March 2027 (Client’s answer)" in p.doc("Project brief")
    assert "☐ Newsletter" in p.doc("Checklist")
    p.t.get_by_role("button", name="Reopen:").first.click()
    expect(rows).to_have_count(before - 1)
    p.no_overflow()


def feedback(p):
    p.review("Build a modern website.")
    rows = p.t.locator(".questionList > li")
    last = rows.last.locator("textarea").input_value()
    rows.last.get_by_role("button", name="Useful", exact=True).click()
    expect(rows.first.locator("textarea")).to_have_value(last)
    assert "1. " + last in p.doc("Client message")
    # The preference applies to the next review too, and holds no client text.
    stored = p.t.evaluate("localStorage.getItem('briefready:votes:v1')")
    assert stored == '{"style":1}', stored
    p.review("Build a clean logo.")
    p.confirm("Start new review")
    expect(rows.first).to_contain_text("Which visual direction")
    p.click("Reset to the standard order")
    expect(rows.last).to_contain_text("Which visual direction")
    rows.last.get_by_role("button", name="Ask first").click()
    expect(rows.first).to_contain_text("Asked first")


def drafts(p):
    p.click("Bakery website")
    p.click("Review message")
    p.doc("Checklist")
    p.t.fill("#output", "Edited copy")
    p.t.get_by_label("Draft name").fill("Bakery")
    p.click("Save draft")
    p.click("Save changes")
    expect(p.t.locator(".saved")).to_have_count(1)
    p.t.get_by_label("Save further changes automatically").check()
    p.t.fill("#output", "Edited again")
    expect(p.t.get_by_text("Changes saved automatically.")).to_be_visible()
    p.t.reload(wait_until="networkidle")
    expect(p.t.locator(".saved")).to_contain_text("Expires on")
    p.click("Open Bakery")
    assert p.t.input_value("#output") == "Edited again", "draft should reopen on the last document"
    assert p.doc("Checklist") == "Edited again"
    p.click("Copy checklist")
    assert p.t.evaluate("navigator.clipboard.readText()") == "Edited again"
    with p.t.expect_download() as d:
        p.click("Download all as .txt")
    saved = d.value.path().read_text(encoding="utf8")
    assert "Edited again" in saved and "ORIGINAL CLIENT REQUEST" in saved
    p.click("Delete Bakery")
    p.confirm("Cancel")
    expect(p.t.locator(".saved")).to_have_count(1)
    p.click("Delete Bakery")
    p.confirm("Delete draft")
    expect(p.t.locator(".saved")).to_have_count(0)
    # Expired and damaged records are handled without breaking the page.
    p.click("Save draft")
    p.t.evaluate("""() => {
      const k = Object.keys(localStorage).find(k => k.startsWith('briefready:v1:'));
      localStorage[k] = JSON.stringify({ ...JSON.parse(localStorage[k]), saved: 1 });
      localStorage['briefready:v1:broken'] = '{';
    }""")
    p.t.on("dialog", lambda d: d.accept())
    p.t.reload(wait_until="networkidle")
    expect(p.t.locator(".saved")).to_have_count(0)
    expect(p.t.get_by_text("A damaged draft could not be opened")).to_be_visible()


def offline(p):
    p.context.set_offline(True)
    p.review("Build a website by 12 March.")
    expect(p.t.get_by_text("this review ran in your browser")).to_be_visible()
    p.t.get_by_label("Remove Website").click()
    expect(p.t.get_by_label("Remove Website")).to_have_count(0)
    p.click("Undo")
    expect(p.t.get_by_label("Remove Website")).to_have_count(1)
    p.click("New review")
    p.confirm("Cancel")
    expect(p.t.locator("#reviewTitle")).to_be_visible()
    p.click("New review")
    p.confirm("Clear review")
    expect(p.t.locator("#request")).to_have_value("")


journeys = [bakery_export, bad_input, conflicts, answers, feedback, drafts, offline]
if __name__ == "__main__":
    chosen = sys.argv[2:]
    failed = False
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for n, journey in enumerate(j for j in journeys if not chosen or j.__name__ in chosen):
            for width in (375, 1366):
                page = Page(browser, width)
                try:
                    journey(page)
                    assert not page.errors, page.errors
                    print("PASS", journey.__name__, width, flush=True)
                except Exception as e:
                    failed = True
                    print("FAIL", journey.__name__, width, repr(e)[:900], flush=True)
                page.context.close()
        browser.close()
    sys.exit(failed)
