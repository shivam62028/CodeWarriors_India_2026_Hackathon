from playwright.sync_api import sync_playwright
import sys
with sync_playwright() as p:
 b=p.chromium.launch()
 t=b.new_page(viewport=dict(width=375,height=812),permissions=['clipboard-read','clipboard-write'])
 errors=[]
 t.on('pageerror',lambda e:errors.append(str(e)))
 t.on('dialog',lambda d:d.accept())
 t.set_default_timeout(9000)
 t.goto(sys.argv[1],wait_until='networkidle')
 click=lambda name:t.get_by_role('button',name=name,exact=True).first.click()
 out=lambda:t.input_value('#output')
 t.fill('#request','    ')
 assert t.get_by_text('Review request',exact=True).is_disabled()
 t.fill('#request','A'*5001)
 assert t.get_by_text('Review request',exact=True).is_disabled()
 t.fill('#request','')
 click('Try conflicting instructions')
 click('Review request')
 t.wait_for_selector('.conflict')
 assert t.evaluate('document.documentElement.scrollWidth')==375
 assert t.locator('.conflict').count()==2
 click('Checklist')
 assert '☐ payments' not in out()
 click('Client questions')
 print(out())
 assert 'delivery dates' in out().splitlines()[1]
 t.get_by_text('Ask first',exact=True).last.click()
 assert 'complete' in out().splitlines()[1]
 click('Undo priority')
 for n in [0,1]:
  box=t.locator('.conflict').nth(n)
  box.locator('input').nth(n).check()
  box.locator('textarea').fill(['Use 5 January','No online payments at launch'][n])
  box.get_by_text('Apply decision').click()
 click('View brief')
 assert 'No online payments at launch' in out() and 'Use 5 January' in out()
 assert '2 January' not in out()
 click('Checklist')
 assert '☐ payments' not in out()
 t.fill('#output','Edited copy')
 click('Review request')
 assert out()=='Edited copy'
 t.fill('[aria-label="Draft name"]','Bakery')
 click('Save draft')
 click('Save draft')
 assert t.locator('.saved').count()==1
 t.reload(wait_until='networkidle')
 click('Open')
 assert out()=='Edited copy'
 click('Copy checklist')
 assert t.evaluate('navigator.clipboard.readText()')=='Edited copy'
 with t.expect_download() as download:click('Download all as .txt')
 assert 'No online payments at launch' in download.value.path().read_text(encoding='utf8')
 click('Delete')
 t.reload(wait_until='networkidle')
 assert not t.locator('.saved').count()
 t.set_viewport_size(dict(width=1366,height=850))
 click('Try the bakery example')
 click('Review request')
 t.wait_for_selector('#output')
 assert 'Menu page' in out()
 t.fill('#request','Changed message')
 assert t.get_by_text('Copy project brief',exact=True).is_disabled()
 t.fill('#request','Build a website or mobile app. Add a Contact page.')
 click('Review request')
 t.get_by_text('Project type',exact=False).first.wait_for()
 t.locator('.options input').last.check()
 t.locator('.conflict textarea').fill('Mobile only')
 click('Apply decision')
 click('Checklist')
 assert '☐ Mobile app' in out() and '☐ Website' not in out()
 click('Reopen decision')
 assert '☐ Mobile app' not in out()
 click('Save draft')
 t.evaluate("""() => {
 const k=Object.keys(localStorage).find(k=>k.startsWith('briefready:v1:'));
 const d=JSON.parse(localStorage[k]);
 d.saved=1;
 localStorage[k]=JSON.stringify(d);
 localStorage['briefready:v1:broken']='{';
 }""")
 t.reload(wait_until='networkidle')
 assert t.locator('.saved').count()==0
 assert t.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('briefready:v1:')).length")==1
 click('Try the bakery example')
 click('Review request')
 t.wait_for_selector('#output')
 t.locator('.categoryInput').first.fill('')
 assert t.get_by_text('Copy project brief',exact=True).is_disabled()
 assert not errors,errors
 print('PASS')
 b.close()
