"""Actual browser UI. Write journeys only on disposable loopback D1/R2, GET-only in fixed preview."""
import sys,os,re,io
from urllib.parse import urlsplit
from PIL import Image
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');local=urlsplit(base).hostname in ['127.0.0.1','localhost'];assert local or re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',base)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}))
 expect.set_options(timeout=16000);errs=[];writes=[]
 def new(width,lang):
  ctx=br.new_context(locale=lang,viewport={'width':width,'height':850},reduced_motion='reduce',extra_http_headers={'CF-Connecting-IP':'192.0.2.201'} if local else {})
  if not local:
   def guard(r):
    if r.request.method not in ['GET','HEAD','OPTIONS']:writes.append(r.request.method);r.abort()
    else:r.continue_()
   ctx.route('**/*',guard)
  p=ctx.new_page();p.on('pageerror',lambda e:errs.append(str(e)));return ctx,p
 a,p=new(320,'zh-CN');b,q=new(1180,'en')
 if not local:
  ready=a.request.get(base+'/api/readiness').json();assert ready['ready'] and ready['sandbox'] and all(ready['checks'].values())
 p.goto(base+'/?lang=zh-CN#home');p.locator('[data-life-link]').click();expect(p.locator('h1')).to_contain_text('今天整点啥');expect(p.locator('[data-editorial]:visible')).to_have_count(8);expect(p.locator('a[href*=crunch]')).to_have_count(0);p.locator('[data-filter=roam]').click();expect(p.locator('[data-editorial]:visible')).to_have_count(3);p.locator('[data-editorial=colour-walk]').click();expect(p.locator('h1')).to_contain_text('橘色');assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 p.locator('[data-create]').click();f=p.locator('.draft');expect(f.get_by_role('button',name='确认发布实测')).to_be_enabled();expect(f.locator('select').first).to_have_value('colour-walk');f.get_by_label('一句话标题').fill('一条街藏着三种橙');f.get_by_label('发生了什么').fill('我找到路边的橘子画和橙色长椅，走了十分钟。');f.get_by_label('可选：一个窍门').fill('换个角度还可以看见橘色的小招牌。')
 if local:
  f.locator('[data-print-use]').click();expect(f.locator('[data-print-clear]')).to_be_visible();out=io.BytesIO();Image.new('RGB',(140,90),(232,126,37)).save(out,format='PNG');network=[];p.on('request',lambda r:network.append((r.method,r.url)));f.locator('input[type=file]').set_input_files({'name':'private-phone-name.png','mimeType':'image/png','buffer':out.getvalue()});expect(f.locator('img:visible')).to_have_count(1);assert not any(m=='POST' for m,u in network);expect(f.locator('[data-cover-picker]')).to_contain_text('以你的实拍为准');f.get_by_label('有照片时').fill('橙色长椅的近景');f.locator('[type=checkbox][required]').check();f.get_by_role('button',name='确认发布实测').click();expect(p.locator('[data-detail] h1')).to_have_text('一条街藏着三种橙');url=p.url;id=url.split('/n/')[1].split('?')[0];assert 'cover' not in b.request.get(base+'/api/life/notes/'+id).json();resp=b.request.get(base+'/api/life/notes/'+id+'/photo');assert resp.status==200 and resp.headers['content-type']=='image/webp' and 'no-store' in resp.headers['cache-control'];img=Image.open(io.BytesIO(resp.body()));assert img.size==(140,90) and img.format=='WEBP';p.evaluate("Object.defineProperty(navigator,'share',{configurable:true,value:async v=>{window.shared=v}})");p.get_by_role('button',name='分享这一条').click();shared=p.evaluate('window.shared.url');assert shared==url and 'private-phone' not in shared;q.goto(shared.replace('zh-CN','en'));expect(q.locator('[data-detail]')).to_contain_text('一条街藏着三种橙');expect(q.locator('[data-detail] img')).to_be_visible();q.get_by_role('button',name='Add my take').click();qf=q.locator('.draft');expect(qf.locator('select').first).to_have_value('colour-walk');qf.get_by_label('Headline').fill('Found three orange shapes');qf.get_by_label('What happened').fill('A sticker, a traffic cone and an orange bag on my walk.');qf.locator('[type=checkbox][required]').check();qf.get_by_role('button',name='Publish my note').click();expect(q.locator('[data-detail] h1')).to_have_text('Found three orange shapes');second=q.url
  p.locator('[data-mine]').click();p.locator('.mine').get_by_role('button',name='撤回',exact=True).click();p.get_by_role('button',name='确认撤回，不能恢复').click();expect(p.locator('[data-detail] h1')).to_have_text('这条实测已不可见');q.goto(url.replace('zh-CN','en'));expect(q.locator('[data-detail] h1')).to_have_text('This note is unavailable');assert b.request.get(base+'/api/life/notes/'+id+'/photo').status==404;q.goto(second);q.locator('[data-mine]').click();q.locator('.mine').get_by_role('button',name='Withdraw',exact=True).click();q.get_by_role('button',name='Confirm permanent withdrawal').click();expect(q.locator('[data-detail] h1')).to_have_text('This note is unavailable')
 else:
  expect(f.locator('input[type=file]')).to_be_disabled();q.goto(base+'/life/crunch?lang=en');expect(q.locator('h1')).to_contain_text('crunch');q.locator('[data-create]').click();expect(q.locator('.draft button[type=submit]')).to_be_enabled();q.get_by_role('button',name='Cancel without publishing').click();expect(q.locator('.draft')).to_have_count(0)
 assert not writes and not errs,(writes,errs);br.close();print('LIFE: verified home entry, filters, keyboard-enabled creator, separate browser recipient;', 'local PNG→metadata-free WebP→published note→peer remix→withdrawal/404' if local else 'GET-only fixed sandbox; bilingual no-R2 fallback')
