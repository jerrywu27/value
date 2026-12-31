"""Real loopback browser: a slow response after the old deadline is not empty,
and genuinely failed sources have bounded reads and deliberate, partial retry."""
import asyncio, os, sys, time
from collections import Counter
from urllib.parse import urlsplit
from playwright.async_api import async_playwright,expect

origin=sys.argv[1].rstrip('/')
assert urlsplit(origin).hostname=='127.0.0.1'
paths=('/api/life/circles','/api/life/feed?scope=standalone','/api/topics?lens=all')

async def main():
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
  for mode,width,lang in [('slow',390,'zh-CN'),('partial',320,'zh-CN'),('deadline',1180,'en')]:
   context=await browser.new_context(viewport={'width':width,'height':840},locale=lang,reduced_motion='reduce')
   page=await context.new_page();counts=Counter();errors=[];writes=[];waited=asyncio.Event();slow_start=[0]
   page.on('pageerror',lambda e:errors.append(str(e)))
   async def route(r):
    u=r.request.url
    if not u.startswith(origin+'/') or r.request.method!='GET':
     if '/view-track' not in u:writes.append(u)
     await r.abort();return
    path=u[len(origin):]
    if path not in paths:await r.continue_();return
    counts[path]+=1
    if counts[path]==1:
     if mode=='slow' and path==paths[0]:
      slow_start[0]=time.monotonic();waited.set();await asyncio.sleep(8)
     if mode=='partial':
      if path==paths[0]:await r.fulfill(status=200,json={'items':'not a verified array'});return
      if path==paths[1]:await r.fulfill(status=503,json={'error':'unavailable'});return
     if mode=='deadline' and path==paths[1]:
      slow_start[0]=time.monotonic();waited.set()
      # The original Worker must not be contacted after a client timeout.
      await asyncio.sleep(22)
      if not page.is_closed():
       try:await r.abort()
       except Exception:pass
      return
    if not page.is_closed():
     try:await r.continue_()
     except Exception:pass
   await context.route('**/*',route)
   await page.goto(origin+'/?lang='+lang+'#home',wait_until='domcontentloaded')
   door=page.locator('.worth-door-link');state=page.locator('.worth-status');retry=page.locator('[data-worth-retry]')
   await expect(page.locator('[data-field-front]')).to_be_visible()
   await expect(page.locator('.field-cta')).to_be_visible()
   await expect(page.locator('.field-cta')).to_have_attribute('href','/life/check/one-painting?lang='+lang)
   if mode=='slow':
    await asyncio.wait_for(waited.wait(),3);await expect(door).to_have_attribute('data-kind','index')
    await page.wait_for_timeout(7000)
    await expect(state).to_contain_text('正在核对')
    await expect(door).to_contain_text('核对中')
    await expect(door).to_have_attribute('data-kind','index')
    await expect(retry).not_to_be_visible()
    await expect(door).to_have_attribute('data-kind','ask',timeout=5000)
    assert time.monotonic()-slow_start[0]>=8
    assert all(counts[x]==1 for x in paths),counts
   else:
    if mode=='deadline':
     await asyncio.wait_for(waited.wait(),3)
     await expect(state).to_contain_text('Checking the three')
     await expect(retry).to_be_visible(timeout=22000)
     assert 16<=time.monotonic()-slow_start[0]<22
    else:
     await expect(retry).to_be_visible()
    await expect(door).to_have_attribute('data-kind','index')
    await expect(state).to_contain_text('could not be checked' if lang=='en' else '暂不能核对')
    await expect(door).to_contain_text('Not verified' if lang=='en' else '未核实')
    assert all(counts[x]==1 for x in paths)
    await retry.click()
    await expect(door).to_have_attribute('data-kind','ask',timeout=5000)
    assert counts[paths[2]]==1 and counts[paths[1]]==2 and counts[paths[0]]==(2 if mode=='partial' else 1),counts
    await expect(retry).not_to_be_visible()
   assert not errors and not writes,(errors,writes)
   print('PASS source transport',mode,width,dict(counts),flush=True)
   await context.close()
  await browser.close()

asyncio.run(main())
