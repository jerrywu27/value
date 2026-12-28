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
  f.locator('[type=checkbox]').check();f.get_by_role('button',name='开题',exact=True).click();expect(p.locator('[data-detail] h1')).to_have_text('薄吐司是卷起来，还是折起来？');url=p.url;p.evaluate("Object.defineProperty(navigator,'share',{configurable:true,value:async v=>{window.shared=v}})");p.get_by_role('button',name='发给朋友接一句').click();assert p.evaluate('window.shared.url')==url;q.get_by_role('button',name='Search',exact=True).click();q.get_by_role('link',name='薄吐司是卷起来，还是折起来？').click();expect(q.locator('[data-detail] h1')).to_contain_text('薄吐司');q.locator('[data-angle=different]').click();f=q.locator('[data-compose] form');f.get_by_label('Your take or approach').fill('I toast it thin and fold it around cold cucumbers.');f.locator('[type=checkbox]').check();f.get_by_role('button',name='Publish my take').click();expect(q.locator('[data-detail]')).to_contain_text('cold cucumbers');take=q.url;q.get_by_role('link',name='See the original question').click();expect(q.locator('[data-detail]')).to_contain_text('1 public take · 1 participating identity');expect(q.locator('[data-detail]')).to_contain_text('cold cucumbers');p.locator('[data-mine]').click();p.locator('.mine').get_by_role('button',name='撤回',exact=True).click();p.get_by_role('button',name='确认撤回，不能恢复').click();expect(p.locator('[data-detail] h1')).to_contain_text('已不可见');q.goto(take);expect(q.locator('[data-detail] h1')).to_contain_text('unavailable')
 else:
  expect(f.get_by_role('button',name='开题',exact=True)).to_be_enabled();f.get_by_role('button',name='不发了').click();expect(f).to_have_count(0)
 assert not writes and not errs,(writes,errs);br.close();print('CIRCLES browser:', 'local publish, separate recipient search, actual take, shared link and withdrawal' if local else 'read-only fixed preview; 320px/1180px hydrated search and composer')
