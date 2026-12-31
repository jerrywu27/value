"""Real Chromium sender -> two fresh recipients. Remote runs only GET the pinned sandbox.
Use CASE_SHARE_BASELINE=1 against an older build to check fragment-only metadata.
Optional BROWSER_HTTPS_PROXY is the developer network's HTTPS proxy, not an app service.
"""
import asyncio,os,sys,re
from pathlib import Path
from urllib.parse import urlsplit,urldefrag
from html.parser import HTMLParser
from playwright.async_api import async_playwright,expect
origin=sys.argv[1].rstrip("/")
local=urlsplit(origin).hostname=="127.0.0.1"
assert local or re.fullmatch(r"https://[a-f0-9]{8}-value\.2117162595\.workers\.dev",origin)
baseline=os.getenv("CASE_SHARE_BASELINE")=="1"
target="small-poster"
class Card(HTMLParser):
 def __init__(self):super().__init__();self.meta={}
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=="meta":self.meta[a.get("property",a.get("name",""))]=a.get("content","")
async def main():
 async with async_playwright() as pw:
  pr=os.getenv("BROWSER_HTTPS_PROXY")
  b=await pw.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"],**({"proxy":{"server":pr}} if not local and pr else {}))
  errors=[];writes=[]
  async def ctx(width,lang,js=True):
   cx=await b.new_context(viewport={"width":width,"height":800},locale=lang,java_script_enabled=js,reduced_motion="reduce",ignore_https_errors=False)
   async def safe(r):
    if r.request.method not in {"GET","HEAD","OPTIONS"}:writes.append(r.request.method);await r.abort()
    else:await r.continue_()
   await cx.route("**/*",safe)
   page=await cx.new_page();page.on("pageerror",lambda e:errors.append(str(e)));return cx,page
  c,p=await ctx(320,"zh-CN")
  if not local:
   r=await c.request.get(origin+"/api/readiness");ready=await r.json()
   assert r.ok and ready["sandbox"] and ready["ready"] and ready["releaseMode"]=="sandbox" and all(ready["checks"].values())
  # Set only the two optional system boundaries; do not send anything externally.
  await c.add_init_script("Object.defineProperty(navigator,'share',{configurable:true,value:undefined});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied')}}})")
  await p.goto(origin+"/?lang=zh-CN#case="+target)
  await p.locator('[data-case-key="angle-1"]').click();await expect(p.locator("[data-case-answer]")).to_contain_text("三组人")
  await p.locator('[data-case-key="share"]').click();field=p.locator(".flip-output textarea");await expect(field).to_be_visible()
  payload=await field.input_value();url=re.search(r'https?://[^\s]+',payload)[0]
  assert "三组人" not in payload
  r=await c.request.get(urldefrag(url).url);assert r.ok;body=await r.text();raw=Card();raw.feed(body)
  if baseline:
   assert url.endswith("#case="+target) and "小海报" not in raw.meta["og:title"]
   f,rp=await ctx(320,"zh-CN");await rp.goto(url);await expect(rp.locator("[data-case-headline]")).to_contain_text("小海报");await expect(rp.locator("[data-case-answer]")).to_have_count(0)
   print("BASELINE: copied text names poster, fresh mobile browser opens correct unanswered case, bare HTTP metadata is generic:",raw.meta["og:title"]);await b.close();return
  assert url==origin+"/play/case/"+target+"?lang=zh-CN" and "谁拍板" in payload
  assert await field.evaluate("e=>e.selectionStart===0&&e.selectionEnd===e.value.length")
  assert "小海报" in raw.meta["og:title"] and "谁拍板" in raw.meta["og:description"] and "三组人" not in body and raw.meta["og:url"]==url
  assert "set-cookie" not in r.headers
  img=await c.request.get(raw.meta["og:image"]);data=await img.body()
  assert img.ok and img.headers["content-type"].startswith("image/png") and data[:8]==b"\x89PNG\r\n\x1a\n" and (int.from_bytes(data[16:20],"big"),int.from_bytes(data[20:24],"big"))==(1200,630)
  assert len(data)<32768
  # A metadata reader (no JS) sees the actual case and usable play/language links.
  f,np=await ctx(320,"zh-CN",False);links=[];np.on("request",lambda r:links.append(urlsplit(r.url).path))
  await np.goto(url+"&from=chat&choice=private");await expect(np.get_by_role("heading",level=1)).to_contain_text("小海报")
  assert not any(x.startswith("/api/") for x in links) and not any(x.endswith(".js") for x in links)
  assert (await np.locator("a.start").get_attribute("href"))=="/?lang=zh-CN#case=small-poster"
  await expect(np.locator("noscript p")).to_be_visible();await np.get_by_role("link",name="English").click();await expect(np.locator("h1")).to_contain_text("one little poster")
  # A separate fresh Chinese phone accepts the challenge by keyboard; no sender choice carries.
  g,rp=await ctx(320,"zh-CN");await rp.goto(url);await expect(rp.locator("a.start")).to_be_visible();assert await rp.evaluate("document.documentElement.scrollWidth===innerWidth")
  await rp.keyboard.press("Tab");await expect(rp.locator("a.start")).to_be_focused();await rp.keyboard.press("Enter")
  await expect(rp.locator("[data-case-headline]")).to_contain_text("小海报");await expect(rp.locator("[data-case-answer]")).to_have_count(0)
  await rp.locator('[data-case-key="angle-0"]').click();await expect(rp.locator("[data-case-answer]")).to_contain_text("可编辑源文件")
  # A fresh English recipient also follows the same case; native share is observed at the API boundary.
  h,ep=await ctx(1180,"en");await h.add_init_script("""window.shared=[];window.copied=[];Object.defineProperty(navigator,'share',{configurable:true,value:async v=>{window.shared.push(v);if(window.cancelShare)throw new DOMException('cancel','AbortError')}});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async v=>window.copied.push(v)}})""")
  await ep.goto(url);await ep.get_by_role("link",name="English").click();await ep.locator("a.start").click()
  await expect(ep.locator("[data-case-headline]")).to_contain_text("one little poster");await expect(ep.locator("[data-case-answer]")).to_have_count(0)
  await ep.locator('[data-case-key="angle-1"]').click();answer=ep.locator("[data-case-answer]");await expect(answer).to_contain_text("Three groups");assert await answer.evaluate("x=>getComputedStyle(x).animationName")=="none"
  await ep.locator('[data-case-key="share"]').click();await expect(ep.locator('[data-case-key="copy-invite"]')).to_be_visible()
  native=await ep.evaluate("window.shared");assert len(native)==1 and native[0]["url"]==origin+"/play/case/small-poster?lang=en" and "final say" in native[0]["text"] and "Three groups" not in str(native)
  await ep.evaluate("window.cancelShare=true");await ep.locator('[data-case-key="share"]').click();await expect(ep.locator(".flip-note")).to_contain_text("Cancelled");assert not await ep.evaluate("window.copied")
  await ep.locator('[data-case-key="copy-invite"]').click();await expect(ep.locator(".flip-note")).to_contain_text("Invitation copied")
  assert (await ep.evaluate("window.copied"))==[native[0]["text"]+" "+native[0]["url"]]
  bad=await h.request.get(origin+"/play/case/no-such-case?lang=en");assert bad.status==404 and "Case unavailable" in await bad.text()
  for x in (c,f,g,h):await x.close()
  await b.close();assert not writes and not errors,(writes,errors)
  print("PASS actual four isolated Chromium contexts: Chinese sender, no-JS handoff, fresh Chinese mobile and English reduced-motion recipients; plain metadata, native-share API hook/clipboard fallback and privacy. No external messenger used.")
asyncio.run(main())
