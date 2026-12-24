"""Only run on the disposable local preview created by preview-acceptance.mjs."""
import os
import sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

url = sys.argv[1]
assert urlparse(url).hostname == "127.0.0.1"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"), args=["--no-sandbox"])
    errors = []
    for width in [390, 1280]:
        p = browser.new_page(viewport={"width": width, "height": 820})
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("response", lambda r: errors.append(r.url) if r.status >= 500 else None)
        p.goto(url)
        expect(p.locator("#sandbox-info")).to_be_visible()
        expect(p.locator("[data-practice] [data-open-post]")).to_be_visible()
        expect(p.locator("[data-try-estimate]")).to_be_visible()
        assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
        if width == 390:
            p.locator("[data-try-estimate]").click()
            expect(p.locator(".detail-title")).to_contain_text("机械键盘")
            p.locator("#bidAmount").fill("250")
            with p.expect_response(lambda r: r.url.endswith("/bids")) as bid:
                p.locator("#bidForm button[type=submit]").click()
            assert bid.value.json()["revealed"]
            p.locator('nav [data-page="estimates"]').click()
            expect(p.locator("[data-my-price]")).to_contain_text("250")
            expect(p.locator("[data-crowd-price]")).to_contain_text("250")
        else:
            p.locator("[data-practice] [data-open-post]").click()
            expect(p.locator(".detail-title")).to_contain_text("【示例】")
        p.locator('nav [data-page="publish"]').click()
        title = "本地文字发布测试" + str(width)
        p.locator("#title").fill(title)
        p.locator("#ask").fill("320")
        p.locator("#postForm button[type=submit]").click()
        expect(p.locator(".detail-title")).to_have_text(title)
        p.close()
    assert not errors, errors
    browser.close()
    print("PASS preview browser: sample, reveal, history and publishing")
