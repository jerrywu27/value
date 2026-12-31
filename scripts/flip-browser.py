"""Editorial flow in real Chromium. Local test includes delayed feed/draft checks.
Remote smoke is GET-only on a verified, exact-version sandbox hostname."""
import asyncio,os,sys,re
from urllib.parse import urlsplit,parse_qs
from playwright.async_api import async_playwright,expect
origin=sys.argv[1].rstrip("/")
local=urlsplit(origin).hostname=="127.0.0.1"
assert local or re.fullmatch(r"https://[a-f0-9]{8}-value\.2117162595\.workers\.dev",origin)
cats={"quiet-keyboard":"闲置好物","last-teapot":"闲置好物","small-poster":"技能服务","tiny-podcast":"技能服务","box-palace":"奇怪需求","cloud-clock":"奇怪需求"}
key="worther_editorial_rulers_v1"
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
  errs=[];writes=[]
  async def new(w,locale,reduced="no-preference"):
   ctx=await b.new_context(viewport={"width":w,"height":850},locale=locale,reduced_motion=reduced,ignore_https_errors=False)
   page=await ctx.new_page();page.on("pageerror",lambda e:errs.append(str(e)))
   async def protect(r):
    if r.request.method not in ["GET","HEAD","OPTIONS"]:writes.append(r.request.url);await r.abort()
    else:await r.continue_()
   await page.route("**/*",protect);return ctx,page
  c,p=await new(320,"zh-CN")
  if not local:
   ready=await c.request.get(origin+"/api/readiness");j=await ready.json();assert ready.ok and j["ready"] and j["sandbox"] and j["releaseMode"]=="sandbox"
  gate=asyncio.Event()
  if local:
   async def delayed(r):await gate.wait();await r.fallback()
   await p.route("**/api/posts?offset=0",delayed)
  await p.goto(origin+"/?lang=zh-CN#valuation",wait_until="domcontentloaded");card=p.locator(".flip-ticket");await expect(card).to_be_visible();await expect(card).to_contain_text("编辑虚构小剧场")
  await p.wait_for_function("document.querySelector('.flip-ticket')&&getComputedStyle(document.querySelector('.flip-ticket')).display==='grid'")
  id=await card.get_attribute("data-case-id");assert id in cats
  origin_btn=p.locator('[data-case-key="angle-0"]');box=await origin_btn.bounding_box();assert box["y"]+box["height"]<=850,box
  if os.environ.get("FLIP_SCREENSHOTS"):await p.screenshot(path="/tmp/worther-flip-home-zh.png")
  await origin_btn.focus();await p.keyboard.press("Enter");answer=p.locator("[data-case-answer]");await expect(answer).to_be_focused();before=await answer.inner_text()
  assert await p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  if local:
   gate.set();await expect(p.locator("#home-pick")).to_be_visible();await expect(answer).to_have_text(before,use_inner_text=True);await expect(answer).to_be_focused()
  await p.locator('[data-case-key="angle-1"]').click();assert await answer.inner_text()!=before
  assert await p.evaluate("(key)=>localStorage.getItem(key)",key)==None
  await p.locator('[data-case-key="save"]').click();await expect(p.locator(".flip-note")).to_contain_text("已在本机收藏")
  assert await p.evaluate("(key)=>JSON.parse(localStorage.getItem(key))",key)==[id]
  await p.locator('[data-case-key="share"]').click();field=p.locator(".flip-output textarea");await expect(field).to_be_visible();payload=await field.input_value()
  url=re.search(r'https?://[^\s]+',payload)[0];assert url==origin+"/play/case/"+id+"?lang=zh-CN"
  await p.locator('[data-case-key="estimate"]').click();await expect(p.locator("#filter")).to_have_value(cats[id]);await expect(p.locator("#results")).to_be_visible();assert parse_qs(urlsplit(p.url).query)["reveal"]==["eligible"]
  await p.go_back();await expect(p.locator(".flip-ticket")).to_be_visible()
  await p.reload();await expect(card).to_be_visible();await expect(p.locator("[data-case-answer]")).to_have_count(0);await p.locator(".flip-pocket summary").click();await expect(p.locator(".flip-pocket a")).to_have_count(1)
  await p.locator('[data-case-key="clear"]').click();await expect(p.locator(".flip-note")).to_contain_text("已清空");assert await p.evaluate("(key)=>localStorage.getItem(key)",key)==None
  await c.close()
  c,p=await new(1180,"en","reduce");hits=[];p.on("request",lambda r:hits.append(urlsplit(r.url).path))
  await p.goto(url);await p.locator("a.start").click();await expect(p.locator("[data-case-headline]")).to_be_visible();await expect(p.locator("[data-case-answer]")).to_have_count(0)
  assert "/api/posts" not in hits and not any(x.startswith("/api/me/") for x in hits)
  await p.goto(origin+"/?lang=en#case=small-poster");await expect(p.locator("[data-case-headline]")).to_have_text("“It’s only one little poster.”")
  await p.locator('[data-case-key="angle-1"]').click();await expect(p.locator("[data-case-answer]")).to_contain_text("Three groups");assert await p.locator("[data-case-answer]").evaluate("x=>getComputedStyle(x).animationName")=="none"
  if os.environ.get("FLIP_SCREENSHOTS"):await p.screenshot(path="/tmp/worther-flip-desktop-en.png")
  await p.get_by_role("link",name="Discuss this category").click();await expect(p.locator("[data-topic-page]")).to_be_visible();assert p.url.endswith("#topics?lens=services")
  await p.go_back();await expect(p.locator('[data-case-key="angle-1"]')).to_be_visible();await p.locator('[data-case-key="angle-1"]').click()
  if local:
   await p.evaluate("""() => localStorage.setItem('value_publish_draft_v1',JSON.stringify({title:'already written',ask:'243.18',category:'奇怪需求',currency:'USD',evidence:{description:'private draft content'}}))""")
   await p.locator('[data-case-key="publish"]').click();await expect(p.locator("#postForm")).to_be_visible();await expect(p.locator("[data-publish-flip]")).to_contain_text("Your current category")
   await expect(p.locator("#title")).to_have_value("already written");await expect(p.locator("#ask")).to_have_value("243.18");await expect(p.locator("#category")).to_have_value("奇怪需求");await expect(p.locator("#currency")).to_have_value("USD")
   ev=p.locator('#publishEvidence [name="evidenceDescription"]');await expect(ev).to_have_value("private draft content")
   await p.locator("#category").select_option("技能服务");await expect(p.locator("[data-publish-flip] li")).to_have_count(2);await p.locator('[data-case-key="focus-evidence"]').click();await expect(ev).to_be_focused();await expect(ev).to_have_value("private draft content")
   await p.locator("#language-toggle").click();await expect(p.locator("[data-publish-flip]")).to_contain_text("从小剧场带来的核对单");await expect(ev).to_have_value("private draft content");await p.locator("#language-toggle").click()
   await p.locator("#publishDraftClear").click();await expect(p.locator("#category")).to_have_value("闲置好物");await expect(p.locator("[data-publish-flip] li")).to_have_count(0)
  await p.goto(origin+"/?lang=en#case=small-poster&choice=1");await expect(p.locator("h1")).to_have_text("This case is unavailable");await expect(p.locator(".flip-ticket")).to_have_count(0)
  await p.goto(origin+"/?lang=en#case=last-teapot");await expect(p.locator('[data-case-headline]')).to_contain_text("teapot");await p.locator('[data-case-key="next"]').click();await expect(p.locator("[data-case-headline]")).to_contain_text("little poster");await expect(p.locator("[data-case-answer]")).to_have_count(0)
  await c.close()
  if local:
   c,p=await new(320,"zh-CN");await p.add_init_script("""Object.defineProperty(window,'localStorage',{get(){throw new Error('storage denied')}})""")
   await p.goto(origin+"/?lang=zh-CN#case=tiny-podcast");await p.locator('[data-case-key="angle-0"]').click();await p.locator('[data-case-key="save"]').click();await expect(p.locator(".flip-note")).to_contain_text("未允许保存");await expect(p.locator(".flip-pocket summary")).to_contain_text("0")
   await c.close();c,p=await new(320,"zh-CN");await p.route("**/flip-desk.js",lambda r:r.abort())
   await p.goto(origin+"/?lang=zh-CN#valuation");await expect(p.locator("[data-entry-estimate]")).to_be_visible();await p.locator("[data-entry-estimate]").click();await expect(p.locator("#results")).to_be_visible()
   await c.close()
  await b.close();assert not errs,errs;assert not writes,writes
  print("PASS actual mobile initial viewport and keyboard flip, local-only pocket, same-case blind sharing, scoped discovery and topics; desktop reduced motion; no writes", "(local delayed feed + non-overwriting draft guards)" if local else "(verified same-version remote sandbox)")
asyncio.run(main())
