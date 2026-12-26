"""Fault-injected network and history tests, only for a local disposable sandbox."""
import asyncio, os, sys
from urllib.parse import urlsplit
from atlas_nav import nav_to,nav_to_async
from playwright.async_api import async_playwright, expect
origin,post=sys.argv[1:];assert urlsplit(origin).hostname=="127.0.0.1"
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
  errors=[]
  async def fresh():
   ctx=await b.new_context(viewport={"width":320,"height":780},is_mobile=True,has_touch=True,locale="zh-CN")
   p=await ctx.new_page();p.on("pageerror",lambda e:errors.append(str(e)))
   return ctx,p
  ctx,p=await fresh();hits=[];gate=asyncio.Event()
  p.on("request",lambda req:hits.append((req.method,urlsplit(req.url).path)))
  async def limited(route):
   await gate.wait()
   await route.fulfill(status=200,json={"ready":True,"sandbox":False,"releaseMode":"catalog","checks":{"catalog":True}})
  await p.route("**/api/readiness",limited)
  await p.goto(origin+"#publish",wait_until="domcontentloaded")
  await nav_to_async(p,"space");await p.evaluate("window.dispatchEvent(new Event('focus'))")
  assert await p.locator("#postForm,#identity-center").count()==0
  assert all(path=="/api/readiness" for _,path in hits if path.startswith("/api/")),hits
  gate.set();await expect(p.locator("#basic-catalog")).to_be_visible()
  await p.evaluate("window.dispatchEvent(new Event('focus'))")
  await p.wait_for_timeout(150)
  assert all(method=="GET" and path in ["/api/readiness","/api/catalog"] for method,path in hits if path.startswith("/api/")),hits
  await ctx.close()
  ctx,p=await fresh();hits=[];p.on("request",lambda r:hits.append(urlsplit(r.url).path))
  await p.goto(origin+"?lang=en#market");await expect(p.locator('#researchLab [name=q]')).to_be_visible()
  await p.wait_for_timeout(1250)
  assert not set(["/api/posts","/api/me/saved","/api/config","/outcomes.js"])&set(hits),hits
  await p.locator('nav [data-go="home"]').click();await expect(p.locator("#home-find")).to_be_visible()
  await nav_to_async(p,"market");await expect(p.locator("#researchLab [name=q]")).to_be_visible()
  await p.go_back();await expect(p.locator("#home-find")).to_be_visible()
  assert hits.count("/api/posts")==1,hits
  await ctx.close()
  ctx,p=await fresh();held=asyncio.Event();started=asyncio.Event()
  async def feed(route):
   started.set();await held.wait();await route.continue_()
  await p.route("**/api/posts?offset=0",feed)
  await p.goto(origin+"#home",wait_until="domcontentloaded");await asyncio.wait_for(started.wait(),10)
  await p.locator('nav [data-go="discover"]').click()
  await expect(p.locator("#results [data-open-post]").first).to_be_visible()
  held.set();await p.wait_for_timeout(250);await expect(p.locator("#results")).to_be_visible()
  await p.go_back();await expect(p.locator("#home-find")).to_be_visible()
  await ctx.close()
  ctx,p=await fresh();gate=asyncio.Event();cfg_started=asyncio.Event();writes=[]
  p.on("request",lambda r:writes.append(r.url) if r.method not in ["GET","HEAD","OPTIONS"] else None)
  async def no_config(route):
   cfg_started.set();await gate.wait();await route.fulfill(status=503,json={"error":"UNAVAILABLE"})
  async def no_analysis(route):
   await route.fulfill(status=503,json={"error":"UNAVAILABLE"})
  await p.route("**/api/config",no_config);await p.route("**/history?days=90&granularity=week",no_analysis)
  await p.goto(origin+"#item="+post);await expect(p.locator(".detail-title")).to_be_visible()
  await asyncio.wait_for(cfg_started.wait(),10)
  await expect(p.locator("[data-detail-history-slot] button")).to_be_visible()
  await p.locator("#commentContent").fill("Synthetic pending verification")
  await p.locator('#commentForm button[type="submit"]').click()
  assert not writes,writes
  gate.set();await expect(p.locator("#reportTurnstile button")).to_be_visible()
  await p.unroute("**/api/config");await p.locator("#reportTurnstile button").click()
  await expect(p.locator("#reportTurnstile")).to_contain_text("开发模式")
  await p.unroute("**/history?days=90&granularity=week");await p.locator("[data-detail-history-slot] button").click()
  await expect(p.locator("[data-detail-history-slot] [data-history-days]").first).to_be_visible()
  await ctx.close()
  ctx,p=await fresh();fails=[]
  async def fail_once(route):
   fails.append(1)
   if len(fails)==1:await route.fulfill(status=503,json={"error":"UNAVAILABLE"})
   else:await route.continue_()
  await p.route("**/api/config",fail_once);await p.goto(origin+"#publish")
  await expect(p.locator("[data-route-retry]")).to_be_visible()
  assert await p.locator("#postForm").count()==0
  await p.locator("[data-route-retry]").click();await expect(p.locator("#postForm")).to_be_visible()
  assert len(fails)==2
  await ctx.close();await b.close()
  assert not errors,errors
  print("PASS route browser: release/read-only gate, no irrelevant feed on deep links, history and stale results, partial detail under failures, fail-closed forms and retry")
asyncio.run(main())
