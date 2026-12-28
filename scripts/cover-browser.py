"""Only write on disposable localhost. Remote preview: suggestions, assets and bilingual UI, strictly read-only."""
import sys,os,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');host=urlsplit(base).hostname;local=host in ('localhost','127.0.0.1');assert local or re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',base)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}))
 def ctx(w,lang,reduce):
  c=br.new_context(viewport={'width':w,'height':850},locale=lang,reduced_motion=reduce,ignore_https_errors=not local);return c
 a,b=ctx(320,'zh-CN','reduce'),ctx(1180,'en','no-preference');p,q=a.new_page(),b.new_page();seen=[];errors=[]
 for c in (a,b):
  def guard(r):
   seen.append((r.request.method,r.request.url,r.request.post_data or ''));u=urlsplit(r.request.url)
   if u.hostname!=host or (not local and r.request.method not in ('GET','HEAD','OPTIONS')):r.abort()
   else:r.continue_()
  c.route('**/*',guard)
 for pg in (p,q):pg.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'/?lang=zh-CN#contribute');p.get_by_role('link',name=re.compile('亲自试过')).click();f=p.locator('.draft');expect(f.locator('[data-cover-picker]')).to_be_visible();f.get_by_label('一句话标题').fill('第一次露营要不要买帐篷');f.get_by_label('发生了什么').fill('合成验收：只去周末一晚，营地有地方租借。');preview=f.locator('.print-preview');expect(preview.locator('[data-print=camp]')).to_be_visible();assert not any(m=='POST' for m,u,d in seen);assert not any('营地' in u+d for m,u,d in seen)
 f.locator('[data-print-use]').click();f.locator('[data-print-motion]').check();expect(preview.locator('.print-arrive')).to_be_visible();assert preview.locator('img').evaluate("e=>getComputedStyle(e).animationName==='none'");f.locator('[data-print-clear]').click();expect(f.locator('[data-print-clear]')).to_be_hidden();f.locator('[data-print-select]').select_option('walk');f.locator('[data-print-use]').click();f.locator('[data-print-motion]').check();assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('.draft')].every(f=>f.scrollWidth<=f.clientWidth+1) && document.querySelector('[data-cover-picker]').getBoundingClientRect().right<=innerWidth")
 q.goto(base+'/life/circles?lang=en#ask');qf=q.locator('[data-ask-box] form');qf.get_by_label('Question (4').fill('Is the late concert worth the trip?');expect(qf.locator('[data-print=show]')).to_be_visible();qf.locator('[data-print-use]').click();qf.locator('[data-print-motion]').check();assert qf.locator('.print-preview img').evaluate("e=>getComputedStyle(e).animationName==='worth-print-arrival'");assert qf.locator('.print-preview img').evaluate("e=>getComputedStyle(e).animationIterationCount==='1'")
 if local:
  f.locator('input[required][type=checkbox]').check();f.get_by_role('button',name='确认发布实测').click();expect(p.locator('[data-detail] h1')).to_have_text('第一次露营要不要买帐篷');id=p.url.split('/n/')[1].split('?')[0];row=a.request.get(base+'/api/life/notes/'+id).json();assert row['cover']=='walk' and row['motion'] is True and row['photo'] is None
  p.evaluate("Object.defineProperty(navigator,'share',{value:async d=>window.publicShare=d})");p.get_by_role('button',name='分享这一条').click();u=p.evaluate('window.publicShare.url');assert 'art=1' in u and id in u and 'walk' not in u
  q.goto(u.replace('zh-CN','en'));expect(q.locator('[data-detail] figure figcaption')).to_have_text('AI illustration · not a photo');im=q.locator('[data-detail] figure img');expect(im).to_be_visible();assert im.evaluate('async e=>{await e.decode();return e.naturalWidth===420&&e.naturalHeight===448}');og=q.locator('meta[property="og:image"]').get_attribute('content');assert og.endswith('/api/life/notes/'+id+'/cover');img=b.request.get(og,max_redirects=0);assert img.status==302 and 'no-store' in img.headers['cache-control'] and img.headers['location'].endswith('/walk.jpg');assert b.request.get(og).headers['content-type'].startswith('image/jpeg')
  q.goto(base+'/?lang=en#home?view=note');expect(q.locator('.worth-public-visual [data-print=walk]')).to_be_visible()
  p.locator('[data-mine]').click();p.locator('.mine').get_by_role('button',name='撤回',exact=True).click();p.get_by_role('button',name='确认撤回，不能恢复').click();expect(p.locator('[data-detail] h1')).to_have_text('这条实测已不可见');assert b.request.get(og,max_redirects=0).status==404
 assert not errors,errors;assert not any(urlsplit(u).hostname!=host for _,u,_ in seen);br.close();print('PASS cover suggestion, opt-in/change/remove, photo-independent artist credit, reduced motion/mobile CN + desktop EN'+(', actual publish/share OG/withdrawal' if local else ', fixed preview GET-only'))
