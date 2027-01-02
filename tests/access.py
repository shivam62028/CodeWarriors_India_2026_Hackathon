"""Judge access and honest unconfigured-account behaviour."""
import sys
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:3137'
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in [375, 1366]:
        page = browser.new_page(viewport={'width': width, 'height': 812})
        page.set_default_navigation_timeout(30000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(url, wait_until='networkidle')
        page.get_by_role('button', name='Continue as judge', exact=True).click()
        expect(page.get_by_text('Judge workspace', exact=True)).to_be_visible()
        page.reload(wait_until='networkidle')
        expect(page.get_by_text('Judge workspace', exact=True)).to_be_visible()
        page.get_by_role('button', name='Conflicting instructions', exact=True).click()
        page.get_by_role('button', name='Review message', exact=True).click()
        expect(page.locator('.conflict')).to_have_count(2)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_role('button', name='Exit judge mode', exact=True).click()
        expect(page.get_by_text('Judge workspace', exact=True)).to_have_count(0)
        page.get_by_role('link', name='Sign in', exact=True).click()
        expect(page.get_by_role('heading', name='Welcome back')).to_be_visible()
        if '--configured' in sys.argv:
            expect(page.get_by_label('Email address')).to_be_visible()
            page.get_by_role('button', name='Create an account', exact=True).click()
            expect(page.get_by_role('heading', name='Create your account')).to_be_visible()
            assert page.get_by_label('Password', exact=True).get_attribute('minlength') == '12'
            page.get_by_role('button', name='Back to sign in', exact=True).click()
            page.get_by_role('button', name='Forgot password?', exact=True).click()
            expect(page.get_by_role('heading', name='Reset your password')).to_be_visible()
            page.get_by_role('button', name='Back to sign in', exact=True).click()
            page.get_by_label('Email address').fill('briefready-nonexistent@example.com')
            page.get_by_label('Password', exact=True).fill('not-a-real-test-password')
            page.get_by_role('button', name='Sign in', exact=True).click()
            expect(page.get_by_text('Could not sign in.', exact=False)).to_be_visible(timeout=25000)
        else:
            expect(page.get_by_text('Account sign-in is not available yet.', exact=False)).to_be_visible()
            expect(page.locator('input[type=password]')).to_have_count(0)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.get_by_role('link', name='Continue as judge', exact=True).click()
        expect(page.get_by_text('Judge workspace', exact=True)).to_be_visible()
        assert not errors, errors
        page.close()
        print('PASS judge access and account form checks', width, flush=True)
    browser.close()
