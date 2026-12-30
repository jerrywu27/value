"""Only disposable D1: publish, draft, exact filters, saved search, reclassify and research."""
import os,sys
from urllib.parse import urlsplit,urlencode
from playwright.sync_api import sync_playwright,expect
url,legacy,owner=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 ctx=b.new_context(viewport={"width":320,"height":820},locale="zh-CN",is_mobile=True,has_touch=True)
 ctx.add_cookies([{"url":url,"name":"value_owner","value":owner,"httpOnly":True}])
 p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(url+"?lang=zh-CN#publish");expect(p.locator("#subcategory")).to_be_visible()
 p.locator("#title").fill("Browser taxonomy keyboard");p.locator("#ask").fill("120")
 p.locator("#category").select_option("技能服务");p.locator("#subcategory").select_option("service-tech")
 p.locator("#category").select_option("闲置好物");expect(p.locator("#subcategory")).to_have_value("")
 p.locator("#subcategory").select_option("goods-digital");p.wait_for_timeout(400);p.reload()
 expect(p.locator("#subcategory")).to_have_value("goods-digital")
 with p.expect_response(lambda r:r.url.endswith("/api/posts") and r.request.method=="POST") as created:p.locator("#postForm button[type=submit]").click()
 assert created.value.status==201,created.value.text();pid=created.value.json()["id"]
 expect(p.locator(".detail-title")).to_contain_text("Browser taxonomy keyboard")
 expect(p.locator("[data-taxonomy-ui]")).to_contain_text("数码电子")
 link=url+"?"+urlencode({"lang":"zh-CN","cat":"闲置好物","subcategory":"goods-digital","q":"Browser taxonomy keyboard"})+"#discover"
 p.goto(link);expect(p.locator("#subcategoryFilter")).to_have_value("goods-digital")
 expect(p.locator('#results a[data-open-post="'+pid+'"]')).to_be_visible()
 assert "subcategory=goods-digital" in p.url
 p.reload();expect(p.locator("#subcategoryFilter")).to_have_value("goods-digital")
 p.locator("[data-search-create]").click();expect(p.locator("[data-search-message]")).to_contain_text("订阅成功")
 p.locator('[data-search-offer] [data-go="subscriptions"]').click()
 expect(p.locator("[data-search-id]").filter(has_text="数码电子")).to_be_visible()
 p.locator("[data-search-id]").filter(has_text="数码电子").click()
 p.locator("[data-search-open]").click();expect(p.locator("#subcategoryFilter")).to_have_value("goods-digital")
 p.locator("#filter").select_option("技能服务");expect(p.locator("#subcategoryFilter")).to_have_value("")
 assert "subcategory=goods-digital" not in p.url
 p.goto(url+"#space")
 p.locator("[data-space-group=posts] > summary").click()
 button=p.locator('[data-taxonomy-edit="'+legacy+'"]');expect(button).to_be_visible();button.click()
 d=p.locator(".taxonomy-dialog");expect(d.locator("select")).to_have_value("")
 d.locator("select").select_option("goods-home");d.locator("button[type=submit]").click();expect(d).to_have_count(0)
 p.goto(url+"#item="+legacy);expect(p.locator("[data-taxonomy-ui]")).to_contain_text("家居日用")
 p.locator("[data-research-start]").click();expect(p.locator('#researchLab [name=subcategory]')).to_have_value("goods-home")
 assert not errors,errors
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 en=b.new_context(viewport={"width":1280,"height":840},locale="en-US")
 e=en.new_page();e.goto(link.replace("zh-CN","en"));expect(e.locator("#subcategoryFilter option:checked")).to_have_text("Electronics")
 e.locator("#subcategoryFilter").select_option("unclassified");expect(e.locator("#subcategoryFilter option:checked")).to_have_text("Unclassified")
 en.close();ctx.close();b.close()
print("PASS hierarchical taxonomy browser: narrow Chinese publish/draft, deep-link and saved-search reopen, creator reclassification, same-scope research, English filters")
