"""Real content rendering against temporary synthetic local D1. Reject every mutation, external host, or transmitted private thought."""
import os,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base,ident,title,reply=sys.argv[1:];base=base.rstrip('/');u=urlsplit(base)
assert u.hostname=='127.0.0.1'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--disable-dev-shm-usage','--no-sandbox'])
 for w,lang in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  ctx=b.new_context(viewport={'width':w,'height':840},locale=lang,reduced_motion='reduce');page=ctx.new_page();bad=[];marker='private-thought-681'
  def guard(route):
   req=route.request
   if req.method!='GET' or urlsplit(req.url).netloc!=u.netloc or marker in req.url:bad.append(req.url);route.abort()
   else:route.continue_()
  ctx.route('**/*',guard)
  page.goto(base+'/?lang='+lang+'#home',wait_until='domcontentloaded')
  entry=page.locator('[data-catalog-questions]');expect(entry).to_be_visible(timeout=30000);entry.click()
  item=page.locator('[data-questions]').get_by_text(title,exact=True);expect(item).to_be_visible(timeout=30000);item.click()
  thought=page.locator('[data-question-thought]');expect(thought).to_be_visible(timeout=30000);thought.fill(marker);page.locator('[data-question-reveal]').click()
  expect(page.locator('[data-question-discussion]')).to_contain_text(reply,timeout=30000);expect(page.locator('[data-life-read-only]')).to_be_visible()
  expect(page.locator('[data-life-read-only] a')).to_have_attribute('href','mailto:takedown@example.invalid');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');fresh=ctx.new_page();fresh.goto(page.url)
  expect(fresh.locator('[data-question-thought]')).to_have_value('',timeout=30000);expect(fresh.locator('[data-question-discussion]')).to_be_hidden()
  assert not ctx.cookies() and not bad,(bad,ctx.cookies());ctx.close()
 b.close()
print('PASS catalog reader: 320/390 Chinese + 1180 English, real home→question→answer→fresh recipient, no transmitted thought, browser cookies or mutations')
