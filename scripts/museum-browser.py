"""Local opt-in -> fresh recipient -> withdrawn. Cloud preview is strictly GET-only."""
import sys,os,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
origin=sys.argv[1].rstrip('/');local=urlsplit(origin).hostname in ('localhost','127.0.0.1');assert local or re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',origin)
with sync_playwright() as pw:
 proxy=os.getenv('BROWSER_HTTPS_PROXY');b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':proxy}} if proxy and not local else {}));expect.set_options(timeout=18000)
 errors=[];writes=[]
 def page(width,language):
  cx=b.new_context(viewport={'width':width,'height':825},locale=language,reduced_motion='reduce');p=cx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
  if not local:
   def safe(route):
    if route.request.method not in ('GET','HEAD','OPTIONS'):writes.append(route.request.method);route.abort()
    else:route.continue_()
   cx.route('**/*',safe)
  return cx,p
 c,p=page(320,'zh-CN');d,q=page(1180,'en');
 if not local:
  r=c.request.get(origin+'/api/readiness');data=r.json();assert r.ok and data['sandbox'] and data['ready'] and all(data['checks'].values());
 p.goto(origin+'/?lang=zh-CN#home',wait_until='domcontentloaded');p.locator('.worth-footpaths summary').click();p.locator('[data-museum-link]').first.click();expect(p.get_by_role('heading',level=1)).to_have_text('奇妙价值博物馆');p.locator('a[href*="/museum/invisible-work"]').first.click();expect(p.get_by_role('heading',level=1)).to_have_text('看不见的工时馆');p.locator('[data-prompt] button').nth(1).focus();p.keyboard.press('Enter');expect(p.locator('.answer')).to_contain_text('字幕');assert p.evaluate('document.documentElement.scrollWidth<=innerWidth');assert p.locator('.swing').evaluate("e=>getComputedStyle(e).animationName")=='none';
 q.goto(origin+'/museum/odd-use?lang=en');expect(q.locator('h1')).to_have_text('Oddly Useful');q.locator('[data-prompt] button').first.click();expect(q.locator('.answer')).to_contain_text('apologize');expect(q.locator('[data-wall] button').last).to_be_visible();assert q.evaluate('document.documentElement.scrollWidth<=innerWidth');
 if local and len(sys.argv)>3:
  owner,id=sys.argv[2:4];c.add_cookies([{'name':'value_owner','value':owner,'url':origin}]);p.goto(origin+'/?lang=zh-CN#space',wait_until='domcontentloaded');p.locator("[data-space-group=posts] > summary").click();trigger=p.locator('[data-museum-edit="'+id+'"]');trigger.click();editor=p.locator('#museum-editor');expect(editor).to_contain_text('字幕校对');editor.locator('select').select_option('1');editor.locator('button[type=submit]').click();expect(editor.locator('a')).to_have_count(0);editor.locator('input[type=checkbox]').check();editor.locator('button[type=submit]').click();a=editor.locator('a');expect(a).to_be_visible();u=origin+a.get_attribute('href');q.goto(u.replace('zh-CN','en'));expect(q.locator('.piece h3')).to_contain_text('字幕校对');expect(q.locator('.piece')).to_contain_text('可读性排版交付');assert '77881' not in q.locator('.piece').inner_text();editor.get_by_role('button',name='撤下这件展品').click();expect(editor).to_contain_text('已撤展');q.reload();expect(q.locator('[data-wall]')).to_contain_text('unavailable');expect(q.locator('.piece')).to_have_count(0)
 assert not errors,errors;assert not writes,writes
 print('MUSEUM',('local creator opt-in and withdrawn recipient' if local else 'read-only fixed sandbox'),': 320px Chinese + 1180px English, keyboard, reduced motion, width and public wall passed');b.close()
