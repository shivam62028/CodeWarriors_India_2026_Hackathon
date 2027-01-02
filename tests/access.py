"""Server access, judge entry and saved theme preference checks."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:3138'
with sync_playwright() as pw:
 browser=pw.chromium.launch()
 for width in [375,1366]:
  context=browser.new_context(viewport={'width':width,'height':812},color_scheme='light')
  page=context.new_page()
  page.set_default_navigation_timeout(30000)
  errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.goto(url,wait_until='networkidle')
  expect(page).to_have_url(url+'/login')
  expect(page.locator('#request')).to_have_count(0)
  r=context.request.post(url+'/api/review',data={'text':'Build a website.'})
  assert r.status==401,r.status
  context.add_cookies([{'name':'briefready-judge','value':'forged','url':url}])
  assert context.request.post(url+'/api/review',data={'text':'Build a website.'}).status==401
  context.clear_cookies()
  page.get_by_role('button',name='Switch to dark mode',exact=True).click()
  expect(page.locator('html')).to_have_attribute('data-theme','dark')
  page.reload(wait_until='networkidle')
  expect(page.locator('html')).to_have_attribute('data-theme','dark')
  Path('tmp/pdfs').mkdir(parents=True,exist_ok=True)
  page.screenshot(path='tmp/pdfs/login-dark-'+str(width)+'.png',full_page=True)
  page.get_by_role('link',name='Continue as judge',exact=True).click()
  expect(page.get_by_text('Judge workspace',exact=True)).to_be_visible()
  expect(page.locator('html')).to_have_attribute('data-theme','dark')
  assert context.request.post(url+'/api/review',data={'text':'Build a website.'}).status==200
  cookie=next(c for c in context.cookies() if c['name']=='briefready-judge')
  assert cookie['httpOnly'] and cookie['sameSite']=='Lax'
  page.get_by_role('button',name='Conflicting instructions',exact=True).click()
  page.get_by_role('button',name='Review message',exact=True).click()
  expect(page.locator('.conflict')).to_have_count(2)
  page.screenshot(path='tmp/pdfs/workspace-dark-'+str(width)+'.png',full_page=True)
  page.get_by_role('button',name='Switch to light mode',exact=True).click()
  page.reload(wait_until='networkidle')
  expect(page.locator('html')).to_have_attribute('data-theme','light')
  expect(page.get_by_text('Judge workspace',exact=True)).to_be_visible()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.get_by_role('button',name='Exit judge mode',exact=True).click()
  expect(page).to_have_url(url+'/login')
  assert context.request.post(url+'/api/review',data={'text':'Build a website.'}).status==401
  page.goto(url+'/?mode=judge',wait_until='networkidle')
  expect(page.get_by_text('Judge workspace',exact=True)).to_be_visible()
  assert not errors,errors
  context.close()
  print('PASS server gate, API authorization, judge entry/exit and theme',width,flush=True)
 context=browser.new_context(color_scheme='dark')
 page=context.new_page()
 page.goto(url+'/login',wait_until='networkidle')
 expect(page.locator('html')).to_have_attribute('data-theme','dark')
 print('PASS system dark-mode preference',flush=True)
 context.close()
 browser.close()
