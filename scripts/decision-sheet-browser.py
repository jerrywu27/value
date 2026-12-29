"""Two independent readers, no writes. Remote execution allowed only on a fixed isolated preview."""
from urllib.parse import urlsplit
import os,re,sys
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');host=urlsplit(base).hostname;local=host in ('127.0.0.1','localhost');assert local or re.fullmatch(r'https://[0-9a-f]{8}-value\.2117162595\.workers\.dev',base)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}))
 def ctx(w,lang,js=True):
  c=b.new_context(viewport={'width':w,'height':844},locale=lang,reduced_motion='reduce',java_script_enabled=js,ignore_https_errors=not local)
  def gate(r):
   if r.request.method not in ('GET','HEAD','OPTIONS') or urlsplit(r.request.url).hostname!=host:raise Exception('unexpected external request or mutation: '+r.request.url)
   r.continue_()
  c.route('**/*',gate);return c
 for w,lang,id in [(320,'zh-CN','secondhand-phone'),(390,'zh-CN','one-painting'),(1180,'en','tent-fit')]:
  c=ctx(w,lang);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  p.goto(base+'/?lang='+lang+'#home',wait_until='domcontentloaded',timeout=60000);expect(p.locator('.worth-status')).to_be_visible(timeout=60000)
  if local: # Controlled outage must preserve editorial facts, no stale community claims or fake zeroes.
   for sub in ['life/circles','life/feed?scope=standalone','topics?lens=all']:p.route('**/api/'+sub,lambda r:r.fulfill(status=503,json={'error':'UNAVAILABLE'}))
   p.reload(wait_until='domcontentloaded')
  p.wait_for_function("document.querySelector('.worth-status') && !/核对三类|Checking the three/.test(document.querySelector('.worth-status').textContent)",timeout=50000)
  if local:expect(p.locator('.worth-status')).to_contain_text('暂不能核对' if lang!='en' else 'could not be checked')
  # Real public content can displace editor; the secondary footer link remains when it does.
  lead=p.locator('[data-guide-entry="'+id+'"]')
  if lead.count()==0:p.locator('.worth-footpaths summary').click();lead=p.locator('.worth-footpaths a[href*="/check/'+id+'"]')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if os.getenv('WORTHER_QA_DIR'):p.screenshot(path=os.path.join(os.environ['WORTHER_QA_DIR'],'home-'+str(w)+'.png'))
  lead.click();expect(p.locator('main.sheet')).to_be_visible();assert p.locator('[data-branch]').count()==3 and not p.locator('details[open]').count()
  first=p.locator('[data-branch] summary').first;first.focus();p.keyboard.press('Enter');expect(p.locator('[data-branch][open] [data-action]')).to_be_visible()
  if os.getenv('WORTHER_QA_DIR'):p.screenshot(path=os.path.join(os.environ['WORTHER_QA_DIR'],'sheet-'+str(w)+'.png'))
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  p.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>window.copied=v},configurable:true});Object.defineProperty(navigator,'share',{value:async d=>window.shareData=d,configurable:true})")
  p.locator('[data-copy]').click();p.wait_for_function('window.copied');assert p.locator('[data-branch][open] [data-action]').inner_text() in p.evaluate('window.copied') and p.locator('[data-review-state]').inner_text() in p.evaluate('window.copied')
  p.locator('[data-share]').click();shared=p.evaluate('window.shareData.url');assert shared==base+'/life/check/'+id+'?lang='+lang
  friend=ctx(w,lang,False);f=friend.new_page();f.goto(shared,wait_until='domcontentloaded');expect(f.locator('h1')).to_be_visible();assert not f.locator('details[open]').count()
  f.locator('[data-branch]').nth(1).locator('summary').click();expect(f.locator('[data-branch]').nth(1).locator('[data-action]')).to_be_visible();friend.close()
  if local and id=='secondhand-phone':
   p.locator('a[href$="#publish"]').click();expect(p.locator('#postForm')).to_be_visible()
  elif local:
   p.locator('a[href*="#ask"]').click();form=p.locator('[data-ask-box] form');title=form.locator('input').first;expect(title).to_have_value('');title.fill('KEEP my existing words');p.locator('[data-guide-starter]').click();expect(title).to_have_value('KEEP my existing words')
   title.fill('');p.locator('[data-guide-starter]').click();assert 4<=len(title.input_value())<=54;assert not form.locator('input[type=checkbox]').last.is_checked()
  assert not errs,errs;c.close()
 b.close()
print('PASS three source-based sheets, 320/390 Chinese + desktop English, keyboard, decision text & clean share, separate no-JS recipient, optional draft, zero writes')
