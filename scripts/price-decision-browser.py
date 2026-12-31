import os,sys,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');ident=sys.argv[2];local=urlsplit(base).hostname in ('127.0.0.1','localhost')
assert re.fullmatch('[a-zA-Z0-9_-]{1,100}',ident)
assert local or re.fullmatch(r'https://[0-9a-f]{8}-value\.2117162595\.workers\.dev',base)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}))
 for i,(width,lang) in enumerate([(320,'zh-CN'),(1180,'en')]):
  c=b.new_context(viewport={'width':width,'height':880},locale=lang,reduced_motion='reduce');p=c.new_page();leaks=[];writes=[];errs=[];secret='QA-personal-condition-fld';quote='4831.86'
  def guard(route):
   req=route.request
   if secret in req.url+(req.post_data or '') or quote in req.url+(req.post_data or ''):leaks.append(req.url)
   if req.method not in ['GET','HEAD','OPTIONS']:writes.append(req.url);route.abort()
   else:route.continue_()
  c.route('**/*',guard);p.on('pageerror',lambda e:errs.append(str(e)));url=base+'/?lang='+lang+'#home?view=price&ref='+ident
  p.goto(url);expect(p.locator('[data-reference-lead]')).to_be_visible();expect(p.locator('[data-local-quote]')).to_have_count(0);p.locator('[data-worth-turn]').focus();p.keyboard.press('Enter')
  expect(p.locator('.value-band')).to_be_visible();expect(p.locator('[data-local-quote]')).to_have_value('');p.locator('[data-local-quote]').fill(quote);p.locator('[data-value-condition]').fill(secret);p.locator('[data-value-check] button').click();expect(p.locator('[data-quote-outcome]')).to_contain_text(quote[:1]+','+quote[1:]);expect(p.locator('[data-share-reference]')).to_be_visible()
  # Block board read to clipboard to exercise real local manual copy fallback.
  p.evaluate('Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw Error("unavailable")}}})');p.locator('[data-share-reference]').click()
  got=p.locator('.value-paths + div input').input_value();assert url==got and secret not in got and quote not in got
  assert not p.evaluate('([s,v])=>[localStorage,sessionStorage].some(st=>Object.keys(st).some(k=>(k+st.getItem(k)).includes(s)||(k+st.getItem(k)).includes(v)))',[secret,quote]);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if local:
   p.locator('.value-paths a').click();expect(p.locator('[data-price-decision]')).to_be_visible();p.locator('[data-price-decision]').click();expect(p.locator('[data-reference-lead]')).to_be_visible();p.locator('[data-worth-turn]').click();expect(p.locator('[data-value-condition]')).to_have_value('')
   p.route('**/api/value-dossier?*',lambda r:r.fulfill(status=409,json={'error':'DOSSIER_SOURCE_UNAVAILABLE'}));p.locator('[data-local-quote]').fill(quote);p.locator('[data-value-check] button').click();expect(p.locator('.value-band')).to_have_count(0);expect(p.locator('[data-local-quote]')).to_have_count(0)
  assert not writes and not leaks and not errs,(writes,leaks,errs);c.close()
 b.close()
print('PASS independent bilingual reference, real band, private quote & condition, copy URL only, no writes, no input leakage')
