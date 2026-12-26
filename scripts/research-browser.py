"""Exercise the actual research workflow with only the local disposable D1 fixtures."""
import os,sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
url=sys.argv[1]
assert urlparse(url).hostname=="127.0.0.1"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
    for width,locale in [(320,"zh"),(1280,"en")]:
        page=b.new_page(viewport={"width":width,"height":800})
        errors=[]
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("response",lambda r:errors.append(str(r.status)) if r.status>=500 else None)
        page.goto(url+"?lang="+locale+"#market")
        root=page.locator("#researchLab")
        try:
            expect(root.locator("[name=q]")).to_be_visible(timeout=12000)
        except AssertionError:
            print("Initial market page:",page.locator("#app").inner_text()[:250],"errors:",errors,
                  "route:",page.url,"module:",page.evaluate("typeof window.ValueResearch"),flush=True)
            raise
        root.locator("[name=q]").fill("LabQuartz 64GB")
        root.locator("[name=context]").select_option("used")
        root.locator('button[type=submit]').click()
        rows=root.locator("[data-research-row]")
        expect(rows).to_have_count(4)
        summary=root.locator("[data-research-summary]")
        expect(summary).to_contain_text("250")
        quote=root.locator("[data-research-price]");quote.fill("270.99")
        expect(root.locator("[data-research-position]")).to_contain_text("20.99")
        rows.nth(0).locator('input').uncheck();rows.nth(1).locator('input').uncheck()
        expect(summary).to_contain_text("2 / 4");expect(quote).to_be_disabled()
        root.locator("[data-research-all]").click();expect(summary).to_contain_text("4 / 4")
        link=root.locator("[data-research-link]").get_attribute("href")
        assert "270.99" not in link and "270.99" not in page.url
        page.goto(link);expect(root.locator("[data-research-row]")).to_have_count(4)
        expect(quote).to_have_value("")
        page.reload();expect(root.locator("[data-research-row]")).to_have_count(4)
        assert "research_q=" in page.url
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        rows.first.locator("[data-open-post]").click()
        expect(page.locator(".detail-title")).to_contain_text("LabQuartz")
        page.locator("[data-research-start]").click()
        expect(root.locator("[name=context]")).to_have_value("used")
        expect(root.locator("[data-research-omit]")).not_to_be_empty()
        root.locator("[name=q]").fill("LabQuartz 64GB")
        root.locator('button[type=submit]').click();expect(rows).to_have_count(3)
        root.locator("[name=q]").fill("no matching test sample")
        expect(summary).to_have_count(0)
        root.locator('button[type=submit]').click()
        expect(root.locator("[data-research-status]")).to_contain_text("0")
        assert not errors,errors
        page.close()
    b.close()
print("PASS research browser: source evidence, private local what-if, live filter link, omission, small-sample suppression, narrow bilingual views")
