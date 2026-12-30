"""Read-only fixed deployment or two independent users in disposable local D1."""
import os,re,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');local=urlsplit(base).hostname in ('localhost','127.0.0.1');assert local or re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',base)
with sync_playwright() as w:
 br=w.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}));expect.set_options(timeout=20000);errs=[];writes=[]
 def new(width,lang,ip):
  c=br.new_context(locale=lang,viewport={'width':width,'height':850},reduced_motion='reduce',extra_http_headers={'CF-Connecting-IP':ip} if local else {})
  if not local:
   def guard(r):
    if r.request.method not in ['GET','HEAD','OPTIONS']:writes.append(r.request.method);r.abort()
    else:r.continue_()
   c.route('**/*',guard)
  p=c.new_page();p.on('pageerror',lambda e:errs.append(str(e)));return c,p
 a,p=new(320,'zh-CN','192.0.2.181');b,q=new(1180,'en','192.0.2.182')
 p.goto(base+'/?lang=zh-CN#home');p.locator('.worth-footpaths summary').click();p.locator('[data-now-link]').click();expect(p.locator('h1')).to_contain_text('这几天');cards=p.locator('[data-dispatch]');assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 if not local:
  r=a.request.get(base+'/api/readiness').json();assert r['ready'] and r['sandbox'] and all(r['checks'].values())
 if cards.count():
  href=cards.first.get_attribute('href');p.goto(base+href);expect(p.locator('[data-source]')).to_contain_text('编辑核对');expect(p.locator('[data-source] a')).to_have_attribute('href',re.compile(r'^https://(?:whlyj.sh.gov.cn|www.szft.gov.cn)/'));p.locator('[data-lens="1"]').click();lens=p.locator('[data-lens-out]').inner_text();assert len(lens)>5;p.locator('[data-create]').click();f=p.locator('.draft');expect(f.get_by_label('发生了什么')).to_have_attribute('placeholder',lens);expect(f.get_by_label('发生了什么')).to_have_value('');expect(f.get_by_label('发到哪个话题')).to_have_value(re.compile(r'^dispatch-'))
  q.goto(base+href.replace('zh-CN','en'));expect(q.locator('[data-source]')).to_contain_text('not live status');q.locator('[data-lens="0"]').click();expect(q.locator('[data-lens-out]')).not_to_be_empty()
  if local:
   f.get_by_label('一句话标题').fill('一个招牌，三个看法');f.get_by_label('发生了什么').fill('我在安全的人行道停下，三种颜色刚好排在一起。');f.locator('[type=checkbox][required]').check();f.get_by_role('button',name='确认发布实测').click();expect(p.locator('[data-detail] h1')).to_have_text('一个招牌，三个看法');q.reload();q.get_by_role('link',name='一个招牌，三个看法').click();expect(q.locator('[data-detail]')).to_contain_text('三种颜色刚好排在一起');p.locator('[data-mine]').click();p.locator('.mine').get_by_role('button',name='撤回',exact=True).click();p.get_by_role('button',name='确认撤回，不能恢复').click();expect(p.locator('[data-detail] h1')).to_contain_text('已不可见');q.reload();expect(q.locator('[data-detail] h1')).to_contain_text('unavailable')
  else:f.get_by_role('button',name='取消，不发布').click()
 elif p.locator('[data-timed-guide=checked]').count():
  p.locator('[data-timed-guide=checked] a').first.click();expect(p.locator('[data-review-state=checked]')).to_be_visible()
 else:
  expect(p.locator('[data-empty-edition]')).to_be_visible();q.goto(base+'/life/now?lang=en');expect(q.locator('[data-empty-edition]')).to_be_visible()
 assert not writes and not errs,(writes,errs);br.close();print('ALMANAC real browsers:', 'two independent local users, active or honest empty state' if local else 'GET-only fixed preview, primary source and original lens, no submission')
