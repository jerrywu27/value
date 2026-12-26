"""Real local navigation journeys on fresh disposable data. No external requests."""
import os,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 errors=[]
 for width,lang in [(320,"zh-CN"),(390,"en"),(768,"en"),(1180,"zh-CN")]:
  c=b.new_context(viewport={"width":width,"height":850},locale=lang,reduced_motion="reduce");p=c.new_page();p.on("pageerror",lambda e:errors.append(str(e)));traffic=[];p.on("request",lambda r:traffic.append((r.method,urlsplit(r.url).path)))
  p.goto(url+"?lang="+lang+"#case=small-poster");expect(p.locator("[data-case-headline]")).to_be_visible()
  toggle=p.locator("#atlas-toggle");main=p.locator("#app");find=p.locator("#atlas-find");menu=p.locator("#site-atlas")
  h=p.locator("header").bounding_box();assert h["height"]<=(105 if width<=620 else 70),(width,h)
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  assert p.locator(".atlas-primary [data-page]:visible").count()==4
  for control in p.locator("header button:visible,header summary:visible").all():
   box=control.bounding_box();assert box["height"]>=44 and box["width"]>=40,(width,box)
  # Keep the deep link, move keyboard focus to content, no skip-link router hijack.
  deep=p.url;skip=p.locator("#skip-link");skip.focus();p.keyboard.press("Enter");expect(main).to_be_focused();assert p.url==deep
  traffic.clear();toggle.focus();p.keyboard.press("Enter");expect(find).to_be_focused();expect(toggle).to_have_attribute("aria-expanded","true")
  assert p.locator("#site-atlas [data-atlas-group]:visible").count()==4
  panel=p.locator("#atlas-panel").bounding_box();assert panel["x"]>=0 and panel["x"]+panel["width"]<=width+1
  if width==320 and os.environ.get("ATLAS_SCREENSHOTS"):p.screenshot(path="/tmp/worther-atlas-directory-320.png")
  find.fill("nonsense-unknown");expect(p.locator("#atlas-none")).to_be_visible();assert not p.locator(".atlas-grid button:visible").count()
  find.fill("草稿");expect(p.locator('.atlas-grid button:visible')).to_have_count(1);expect(p.locator('.atlas-grid button:visible')).to_have_attribute("data-atlas-go","publish")
  p.keyboard.press("Escape");expect(toggle).to_be_focused();expect(menu).not_to_have_attribute("open","");assert p.url==deep and not any(route.startswith("/api/") for _,route in traffic),traffic
  toggle.click();expect(find).to_have_value("");find.fill("行情");p.keyboard.press("Enter");expect(p.locator("#marketCategory")).to_be_visible();expect(main).to_be_focused();expect(toggle).to_have_attribute("aria-expanded","false");assert "#market" in p.url
  assert p.locator('nav [data-page="market"]').get_attribute("aria-current")=="page";toggle.click();expect(p.locator("[data-atlas-now]")).to_contain_text("Market" if lang=="en" else "市场行情")
  find.fill("draft");p.keyboard.press("Enter");expect(p.locator("#postForm")).to_be_visible();assert p.url.endswith("#publish")
  p.go_back();expect(p.locator("#marketCategory")).to_be_visible();p.go_back();expect(p.locator("[data-case-headline]")).to_be_visible()
  toggle.click();find.fill("回复");expect(p.locator('.atlas-grid button:visible')).to_have_attribute("data-page","discussions");p.locator("[data-atlas-close]").click();expect(toggle).to_be_focused()
  toggle.click();p.locator("header .logo").click();expect(menu).not_to_have_attribute("open","");expect(p.locator("[data-home-entry]")).to_be_visible()
  expect(p.locator("#language-toggle")).to_be_visible();p.locator("#language-toggle").click();assert ("lang=en" if lang=="zh-CN" else "lang=zh-CN") in p.url;toggle.click();expect(p.locator("#atlas-heading")).to_have_text("Site directory" if lang=="zh-CN" else "站内地图")
  # The menu itself asks for no private data, counts only use already-present badges.
  p.goto(url+"?lang=en#case=tiny-podcast");expect(p.locator("[data-case-headline]")).to_be_visible();p.evaluate("""() => {const x=document.querySelector('#nav-compare-count');x.textContent='3';x.hidden=false}""");expect(p.locator("#atlas-dot")).to_be_hidden()
  p.evaluate("""()=>{const x=document.querySelector('#discussion-unread');x.textContent='2';x.hidden=false;const y=document.querySelector('#estimate-unread');y.textContent='3';y.hidden=false}""");expect(p.locator("#atlas-dot")).to_be_visible();expect(toggle).to_have_attribute("aria-label",__import__("re").compile("unread updates"));assert "5" not in toggle.inner_text();p.evaluate("""()=>{document.querySelector('#discussion-unread').hidden=true;document.querySelector('#estimate-unread').hidden=true}""");expect(p.locator("#atlas-dot")).to_be_hidden()
  c.close()
 # In read-only mode even a searched alias or a direct destination cannot open a writer.
 c=b.new_context(viewport={"width":320,"height":800});p=c.new_page();p.on("pageerror",lambda e:errors.append(str(e)));requests=[];p.on("request",lambda r:requests.append((r.method,urlsplit(r.url).path)))
 p.route("**/api/readiness",lambda r:r.fulfill(json={"ready":False,"checks":{"catalog":True},"releaseMode":"catalog"}));p.goto(url+"?lang=en#publish");expect(p.locator("#basic-catalog")).to_be_visible()
 p.locator("#atlas-toggle").click();f=p.locator("#atlas-find");f.fill("draft");expect(p.locator("#atlas-none")).to_be_visible();assert p.locator("#postForm").count()==0
 f.fill("");keys=p.locator(".atlas-grid button:visible").evaluate_all("bs=>bs.map(b=>b.dataset.page||b.dataset.atlasGo).sort()");assert keys==["discover","home","rank"],keys
 assert all(m=="GET" and (not q.startswith("/api/") or q in ["/api/readiness","/api/catalog"]) for m,q in requests),requests
 c.close()
 # Enhancement failure degrades to native disclosure + original route buttons.
 c=b.new_context(viewport={"width":320,"height":800});p=c.new_page();p.route("**/site-atlas.js",lambda r:r.abort());p.goto(url+"?lang=en#home");expect(p.locator("[data-home-entry]")).to_be_visible();p.locator("#atlas-toggle").click();expect(p.locator("#atlas-find")).to_be_hidden();p.locator('nav [data-page="market"]').click();expect(p.locator("#marketCategory")).to_be_visible()
 c.close();b.close();assert not errors,errors
print("PASS four responsive widths, keyboard and skip/focus, alias search and Enter, history and language, real route opens, scoped badges and fail-closed catalog")
