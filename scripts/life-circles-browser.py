"""Independent local creator and responder; fixed Cloudflare UUID preview is GET-only."""
import os,sys,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');local=urlsplit(base).hostname in ('localhost','127.0.0.1');assert local or re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',base)
with sync_playwright() as w:
 br=w.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}));expect.set_options(timeout=20000);errs=[];writes=[]
 def ctx(width,lang,ip):
  c=br.new_context(locale=lang,reduced_motion='reduce',viewport={'width':width,'height':820},extra_http_headers={'CF-Connecting-IP':ip} if local else {})
  if not local:
   def guard(r):
    if r.request.method not in ['GET','HEAD','OPTIONS']:writes.append(r.request.method);r.abort()
    else:r.continue_()
   c.route('**/*',guard)
  p=c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));return p
 p=ctx(320,'zh-CN','192.0.2.175');q=ctx(1180,'en','192.0.2.176')
 p.goto(base+'/life/');p.get_by_role('link',name='逛大家开的题，或自己开一个').click();expect(p.locator('[data-questions]')).to_contain_text('没有符合条件');p.locator('[data-ask]').click();f=p.locator('[data-ask-box] form');f.get_by_label('问题（').fill('薄吐司是卷起来，还是折起来？');f.get_by_label('为什么突然想问').fill('我卷起来，边缘总会裂开。');assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 q.goto(base+'/life/circles?lang=en');q.get_by_label('Search question or context').fill('吐司');q.get_by_role('button',name='Search',exact=True).click();expect(q.locator('[data-questions]')).to_contain_text('No matching')
 if local:
  f.locator('[type=checkbox][required]').check();f.get_by_role('button',name='开题',exact=True).click();expect(p.locator('[data-detail] h1')).to_have_text('薄吐司是卷起来，还是折起来？');url=p.url;p.evaluate("Object.defineProperty(navigator,'share',{configurable:true,value:async v=>{window.shared=v}})");p.get_by_role('button',name='发给朋友接一句').click();assert p.evaluate('window.shared.url')==url;q.get_by_role('button',name='Search',exact=True).click();q.get_by_role('link',name='薄吐司是卷起来，还是折起来？').click();expect(q.locator('[data-detail] h1')).to_contain_text('薄吐司');expect(q.locator('[data-question-discussion]')).to_be_hidden();q.locator('[data-question-discuss]').click();expect(q.locator('[data-question-discussion]')).to_contain_text('There are no public takes yet');q.locator('[data-angle=different]').click();f=q.locator('[data-compose] form');f.get_by_label('Your take or approach').fill('I toast it thin and fold it around cold cucumbers.');f.locator('[type=checkbox][required]').check();f.get_by_role('button',name='Publish my take').click();expect(q.locator('[data-detail]')).to_contain_text('cold cucumbers');take=q.url;q.get_by_role('link',name='See the original question').click();q.locator('[data-question-discuss]').click();expect(q.locator('[data-detail]')).to_contain_text('1 public take · 1 participating identity');expect(q.locator('[data-detail]')).to_contain_text('cold cucumbers')
  for width,lang in [(320,'zh-CN'),(1180,'en')]:
   r=ctx(width,lang,'192.0.2.179');private='LOCAL-CONDITION-22413';requests=[];r.on('request',lambda req:requests.append((req.method,req.url,req.post_data or '')));link=url.replace('lang=zh-CN','lang='+lang)
   r.goto(link);gate=r.locator('[data-question-thought]');expect(gate).to_be_hidden();r.locator('[data-question-scratch] summary').click();expect(gate).to_be_visible();expect(r.locator('[data-question-discussion]')).to_be_hidden();expect(r.locator('[data-detail]')).not_to_contain_text('cold cucumbers');assert r.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not any('/api/life/feed?root=' in u for _,u,_ in requests)
   gate.fill(private)
   # Sharing before or after viewing evidence never carries the local condition.
   r.evaluate("Object.defineProperty(navigator,'share',{configurable:true,value:async v=>{window.shared=v}})");r.get_by_role('button',name='发给朋友接一句' if lang=='zh-CN' else 'Pass it to a friend').click();assert r.evaluate("!JSON.stringify(window.shared).includes('LOCAL-CONDITION')");assert r.evaluate('window.shared.url').split('?')[0]==url.split('?')[0]
   r.route('**/api/life/feed?root=*',lambda m:m.fulfill(status=503,json={'error':'UNAVAILABLE'}));r.locator('[data-question-reveal]').focus();r.keyboard.press('Enter')
   expect(r.locator('#question-discussion-heading')).to_be_focused();expect(r.locator('[data-question-own]')).to_contain_text(private);expect(r.locator('[data-question-discussion]')).to_contain_text('没有展示旧内容' if lang=='zh-CN' else 'No cached evidence is shown');expect(r.locator('[data-detail]')).not_to_contain_text('cold cucumbers');expect(r.locator('[data-angle]')).to_have_count(0);r.unroute('**/api/life/feed?root=*')
   r.get_by_role('button',name='再试一次' if lang=='zh-CN' else 'Retry').click();expect(r.locator('[data-question-discussion]')).to_contain_text('cold cucumbers');expect(r.locator('[data-angle=different]')).to_be_visible();assert private not in r.url and r.evaluate("!JSON.stringify(localStorage).includes('LOCAL-CONDITION')&&!JSON.stringify(sessionStorage).includes('LOCAL-CONDITION')")
   assert requests and all(m=='GET' and private not in u+body and '/api/me/' not in u for m,u,body in requests),requests
   if width==320:
    mobile=r
   else:r.context.close()
  p.locator('[data-mine]').click();p.locator('.mine').get_by_role('button',name='撤回',exact=True).click();p.get_by_role('button',name='确认撤回，不能恢复').click();expect(p.locator('[data-detail] h1')).to_contain_text('已不可见');q.goto(take);expect(q.locator('[data-detail] h1')).to_contain_text('unavailable');mobile.evaluate("document.dispatchEvent(new Event('visibilitychange'))");expect(mobile.locator('[data-detail] h1')).to_contain_text('已不可见');expect(mobile.locator('[data-detail]')).not_to_contain_text('cold cucumbers');mobile.goto(url);expect(mobile.locator('[data-detail] h1')).to_contain_text('已不可见')
 else:
  expect(f.get_by_role('button',name='开题',exact=True)).to_be_enabled();f.get_by_role('button',name='不发了').click();expect(f).to_have_count(0)
 assert not writes and not errs,(writes,errs);br.close();print('CIRCLES browser:', 'local publish, search, empty room, actual take, separate Chinese/mobile and English/desktop shared recipients, private local condition, no initial reply fetch, outage retry and withdrawal' if local else 'read-only fixed preview; 320px/1180px hydrated search and composer')
