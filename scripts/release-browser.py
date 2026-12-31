"""Browser is confined to the disposable Worker produced by upgrade-acceptance."""
import os
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
url=sys.argv[1]
assert urlparse(url).hostname=="127.0.0.1"
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
    for width in (320,1280):
        page=browser.new_page(viewport={"width":width,"height":800})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("response",lambda r:errors.append(r.url) if r.status>=500 else None)
        page.goto(url+"#publish")
        expect(page.locator("#basic-catalog")).to_be_visible()
        expect(page.locator("#basic-catalog")).to_contain_text("Legacy public")
        expect(page.locator("#basic-catalog")).not_to_contain_text("Legacy hidden")
        expect(page.locator('nav [data-page="publish"]')).to_be_hidden()
        expect(page.locator("#postForm")).to_have_count(0)
        page.locator("#language-toggle").click()
        expect(page.locator("#sandbox-info")).to_be_hidden()
        expect(page.locator("#app .notice").first).to_contain_text("read-only launch")
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        assert not errors,errors
        page.close()
    browser.close()
print("PASS production-style limited mode on narrow and desktop browser, direct publish route blocked")
