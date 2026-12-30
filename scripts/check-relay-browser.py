"""A chooses one instruction; B reads, changes the public check and passes it to C."""
import os,sys
from pathlib import Path
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/')
assert urlsplit(base).hostname=='127.0.0.1'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,lang in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  made=[];bad=[];errors=[]
  def open_tab(j=True):
   c=b.new_context(viewport={'width':w,'height':830},locale=lang,java_script_enabled=j,reduced_motion='reduce');made.append(c)
   def guard(r):
    if r.request.method not in ('GET','HEAD') or not r.request.url.startswith(base+'/') or '/api/' in r.request.url or 'PRIVATE-FREE-TEXT' in r.request.url:
     bad.append(r.request.url);r.abort()
    else:r.continue_()
   c.route('**/*',guard);p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));return p
  a=open_tab();url=base+'/life/check/tent-fit?lang='+lang
  a.goto(url);branch=a.locator('[data-branch]').nth(1);branch.locator('summary').focus();a.keyboard.press('Enter')
  take=branch.locator('[data-check-open]');expect(take).to_be_visible();take.click()
  expect(a.locator('main')).to_have_attribute('data-public-check','bags')
  a.evaluate("""Object.defineProperty(navigator,'share',{configurable:true,value:async data=>window.sent=data})""")
  a.locator('[data-share-check]').click();one=a.evaluate('window.sent');assert one['url']==url+'&check=bags' and set(one)=={'title','text','url'}
  fresh=open_tab();fresh.goto(one['url']);expect(fresh.locator('main')).to_have_attribute('data-public-check','bags');expect(fresh.locator('[data-action]')).to_be_visible()
  assert fresh.locator('[data-review-state]').inner_text() in one['text']
  source=fresh.locator('.source a').get_attribute('href');assert source.startswith('https://');assert fresh.locator('.slip-limit').inner_text()
  if w==390 and os.getenv('WORTHER_QA_DIR'):fresh.screenshot(path=str(Path(os.environ['WORTHER_QA_DIR'])/'relay-390.png'))
  fresh.locator('[data-next-check][href$="check=floor"]').click()
  fresh.evaluate("""Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('cancel','AbortError')}});Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async x=>window.copied=x}})""")
  send=fresh.locator('[data-share-check]');send.focus();fresh.keyboard.press('Enter');assert fresh.evaluate('window.copied===undefined')
  fresh.evaluate("Object.defineProperty(navigator,'share',{configurable:true,value:undefined})");send.click();two=fresh.evaluate('window.copied');assert two==url+'&check=floor'
  c=open_tab(False);c.goto(two);expect(c.locator('main')).to_have_attribute('data-public-check','floor');expect(c.locator('[data-action]')).to_be_visible()
  assert c.locator('.source a').get_attribute('href')==source and not c.locator('[data-share-check]').is_visible()
  expect(c.locator('.check-back')).to_have_attribute('href',url);c.locator('.check-back').click();assert not c.locator('details[open]').count()
  fresh.reload();fresh.evaluate("""Object.defineProperty(navigator,'share',{value:undefined});Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error()}}})""");fresh.locator('[data-share-check]').click()
  expect(fresh.locator('output textarea')).to_have_value(two);expect(fresh.locator('output textarea')).to_be_focused()
  for ctx in made:assert not ctx.cookies();ctx.close()
  assert not bad and not errors,(bad,errors)
 b.close()
print('PASS three clean recipients at 320/390 zh-CN and 1180 en: 2 distinct public checks, source/limit intact, no JS on final reader, no cookies, writes or trackers; cancel/manual copy/keyboard')
