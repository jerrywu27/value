"""Public preview only reads; authorized disposable fixture IDs are used only at loopback."""
import os,sys,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/')
local=urlsplit(base).hostname in ('127.0.0.1','localhost')
assert local or re.fullmatch(r'https://[0-9a-f]{8}-value\.2117162595\.workers\.dev',base)
ids=sys.argv[2:];assert not ids or local
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}))
 for width,lang in [(320,'zh-CN'),(1180,'en')]:
  c=b.new_context(viewport={'width':width,'height':820},locale=lang,reduced_motion='reduce');p=c.new_page();errors=[];writes=[];private=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  def guard(r):
   if 'QA-local-thought-8847' in (r.request.url+(r.request.post_data or '')):private.append(r.request.url)
   if r.request.method not in ('GET','HEAD','OPTIONS'):writes.append(r.request.url);r.abort()
   else:r.continue_()
  c.route('**/*',guard);url=base+'/?lang='+lang
  p.goto(url+'#home');expect(p.locator('[data-worth-room] h1')).to_be_visible();p.wait_for_function("!document.querySelector('.worth-status').textContent.match(/核对三类|Checking the three/)")
  expect(p.locator('.atlas-primary [data-page]:visible')).to_have_count(3);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if ids:
   expect(p.locator('.worth-today')).to_be_visible()
   assert p.locator('.worth-today').get_attribute('href').startswith('/life/choose/')
   expect(p.locator('.worth-queue')).to_have_count(0)
   for k,v in zip(['question','note','price'],ids):
    p.locator('[data-worth-filter='+k+']').click();row=p.locator('[data-worth-kind='+k+'][href*="'+v+'"]');expect(row).to_be_visible();p.locator('[data-worth-choose="'+v+'"]').click()
    assert '8391' not in p.locator('.worth-room').inner_text()
    source=p.locator('.worth-lead [data-source-signature='+k+']')
    expect(source).to_be_visible();source.locator('summary').focus();p.keyboard.press('Enter');expect(source.locator('p')).to_be_visible()
    p.keyboard.press('Enter');expect(source.locator('p')).not_to_be_visible()
    assert p.locator('link[rel=icon]').get_attribute('href')=='/worther-mark.svg' and p.locator('.worth-word .worth-mark').first.evaluate('n=>n.complete && n.naturalWidth>0')
    if k!='price':
     p.locator('.worth-scratch summary').click();p.locator('[data-worth-thought]').fill('QA-local-thought-8847')
    btn=p.locator('[data-worth-turn]');btn.focus();p.keyboard.press('Enter');expect(p.locator('#worth-reason')).to_be_visible();expect(p.locator('#worth-reason h3')).to_be_focused()
    source=p.locator('.worth-lead [data-source-signature='+k+']')
    expect(source).to_be_visible();source.locator('summary').focus();p.keyboard.press('Enter');expect(source.locator('p')).to_be_visible()
    p.keyboard.press('Enter');expect(source.locator('p')).not_to_be_visible()
    assert p.locator('link[rel=icon]').get_attribute('href')=='/worther-mark.svg' and p.locator('.worth-word .worth-mark').first.evaluate('n=>n.complete && n.naturalWidth>0')
    if k!='price':
     expect(p.locator('[data-worth-own]')).to_contain_text('QA-local-thought-8847');expect(p.locator('[data-worth-other]')).to_contain_text('清汤作对照' if k=='question' else '低矮的台阶')
    expect(p.locator('[data-worth-open]')).to_be_visible()
    href=p.locator('[data-worth-open]').get_attribute('href');assert v in href,(k,v,href);p.locator('[data-worth-open]').click()
    if k=='price':expect(p.locator('[data-invitation-page]')).to_be_visible()
    else:expect(p.locator('[data-detail]')).to_contain_text('合成：')
    if k=='question':
     p.locator('[data-question-discuss]').click();p.locator('[data-angle=different]').click();expect(p.locator('[data-compose] form')).to_be_visible();assert '8391' not in p.locator('[data-compose] form').inner_text()
    p.locator('[data-worth-return]').click();expect(p.locator('[data-worth-filter='+k+']')).to_have_attribute('aria-pressed','true')
  if ids:
   p.goto(url+'#home?view=note');p.locator('[data-worth-choose="'+ids[1]+'"]').click();p.route('**/api/life/notes/'+ids[1],lambda r:r.fulfill(status=404,json={'error':'NOT_FOUND'}));p.locator('[data-worth-turn]').click();expect(p.locator('[data-worth-other]')).to_contain_text('不可见' if lang=='zh-CN' else 'no longer visible');expect(p.locator('[data-worth-title]')).not_to_contain_text('台阶');expect(p.locator('[data-worth-open]')).to_be_hidden();expect(p.locator('[data-worth-choose="'+ids[1]+'"]')).to_have_count(0)
  for suffix,selector in [('#ask','[data-ask-box] form'),('#write','[data-compose] form'),('#publish','#postForm')]:
   p.goto(url+'#contribute');p.locator('.worth-contribute [href$="'+suffix+'"]').click();expect(p.locator(selector)).to_be_visible()
  # Actual unavailable state cannot be replaced with fabricated posts or a different kind of evidence.
  for s in ('**/api/life/circles','**/api/life/feed?scope=standalone','**/api/topics?lens=all'):p.route(s,lambda r:r.fulfill(status=503,json={'error':'UNAVAILABLE'}))
  p.goto(url+'#home?view=note');expect(p.locator('.worth-empty')).to_contain_text('无法核对' if lang=='zh-CN' else 'Could not verify');expect(p.locator('[data-worth-room] [data-worth-kind]')).to_have_count(0)
  p.locator('[data-worth-filter=all]').click();expect(p.locator('.worth-lead')).to_have_attribute('data-kind','unavailable')
  for s,v in [('**/api/life/circles',{'items':[]}),('**/api/life/feed?scope=standalone',{'items':[]}),('**/api/topics?lens=all',{'lens':'all','lanes':{'pending':[],'opening':[],'discussing':[]}})]:p.route(s,(lambda val:lambda r:r.fulfill(json=val))(v))
  p.reload();expect(p.locator('.worth-lead')).to_have_attribute('data-kind','start');expect(p.locator('.worth-lead [data-field-front]')).to_have_attribute('data-field-front','one-painting');p.locator('.field-picks button').nth(2).click();expect(p.locator('.worth-lead [data-field-front]')).to_have_attribute('data-field-front','tent-fit');expect(p.locator('.worth-lead')).to_contain_text('帐篷' if lang=='zh-CN' else 'tent');assert '薯条' not in p.locator('.worth-room').inner_text()
  assert not errors and not writes and not private,(errors,writes,private);c.close()
 b.close()
print('PASS one common journey across real source types and creator paths, no remote writes, typed offline states, keyboard judgment and two locales')
