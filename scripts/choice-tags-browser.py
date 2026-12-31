"""Local disposable fixture or read-only fixed sandbox. Never post to a remote host."""
import os,re,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');local=urlsplit(base).hostname in ('127.0.0.1','localhost')
assert local or re.fullmatch(r'https://[0-9a-f]{8}-value\.2117162595\.workers\.dev',base)
ids=sys.argv[2:];assert not ids or local
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if not local and os.getenv('BROWSER_HTTPS_PROXY') else {}))
 expect.set_options(timeout=18000)
 errors=[];writes=[]
 def page(w,lang,writer=False):
  c=b.new_context(viewport={'width':w,'height':820},reduced_motion='reduce',locale=lang)
  if not(writer and local):
   def guard(r):
    if r.request.method not in ('GET','HEAD','OPTIONS'):writes.append(r.request.method+' '+r.request.url);r.abort()
    else:r.continue_()
   c.route('**/*',guard)
  p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));return p
 for width,loc in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  p=page(width,loc);p.goto(base+'/?lang='+loc+'#home');s=p.locator('[data-choice-shelf]');s.locator('>summary').click();priv=s.locator('[data-choice-picker=private]');priv.locator('summary').click()
  requests=[];p.on('request',lambda req:requests.append(req.url))
  for k in ['time','repair','budget']:priv.locator('[data-choice-code='+k+']').click()
  expect(priv.locator('[data-choice-code=food]')).to_be_disabled();priv.locator('.choice-actions button').first.click();expect(s.locator('.choice-private a')).to_have_count(3);assert not any('/api/choice-tags?' in u for u in requests)
  p.reload();s.locator('>summary').click();s.locator('.choice-private a[href*="tag=repair"]').click();res=s.locator('.choice-results');expect(res.locator('h2')).to_contain_text('修还是换' if loc!='en' else 'Repair or replace')
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if ids:
   for id in ids:expect(res.locator('a[href*="'+id+'"]')).to_have_count(1)
   expect(res).not_to_contain_text('三十七元');res.locator('a[href*="'+ids[0]+'"]').click();expect(p.locator('[data-detail] .choice-chips a[href*="tag=repair"]')).to_be_visible();expect(p.get_by_role('button',name='Edit tags for this entry')).to_have_count(0);p.go_back();expect(res.locator('h2')).to_be_visible()
  priv.locator('summary').click();priv.locator('.choice-actions button').last.click();expect(s.locator('.choice-private a')).to_have_count(0);assert not p.evaluate("localStorage.getItem('worther-choice-lenses-v1')")
  s.locator('[data-choice-filter=culture]').click();expect(res.locator('h2')).to_be_visible()
  if ids:expect(res).to_contain_text('还没有人' if loc!='en' else 'No public entries')
  s.locator('a[href$="#home"]:not([href*="tag="])').first.click();expect(p.locator('.worth-thread')).to_be_visible();p.context.close()
 if ids:
  p=page(390,'zh-CN',True);p.context.add_cookies([{'name':'value_owner','value':os.environ['TAG_FIXTURE_OWNER'],'url':base}]);p.goto(base+'/?lang=zh-CN#creator='+ids[2]);slot=p.locator('[data-creator-ctags]');slot.get_by_role('button',name='管理我的公开标签').click();slot.locator('[data-choice-code=time]').click();slot.get_by_role('button',name='确认公开所选标签').click();expect(slot.locator('a[href*="tag=time"]')).to_be_visible()
  stranger=page(1180,'en');stranger.goto(base+'/?lang=en#creator='+ids[2]);sp=stranger.locator('[data-creator-ctags]');expect(sp.locator('a[href*="tag=time"]')).to_be_visible();expect(sp.get_by_role('button')).to_have_count(0)
  p.goto(base+'/life/circles?lang=zh-CN');p.locator('[data-ask]').click();f=p.locator('[data-ask-box] form');f.get_by_label('问题（').fill('测试：天晴还要不要带雨衣？');f.get_by_label('为什么突然想问').fill('晴天徒步，回来遇到小雨。');k=f.locator('[data-choice-picker=content]');k.locator('summary').click();k.locator('[data-choice-code=outdoors]').click();f.locator('[type=checkbox][required]').check();f.get_by_role('button',name='开题',exact=True).click();expect(p.locator('[data-detail] a[href*="tag=outdoors"]')).to_be_visible()
  p.locator('[data-mine]').click();line=p.locator('.mine').filter(has_text='天晴还要不要');line.get_by_role('button',name='内容标签').click();line.get_by_role('button',name='管理这条内容的标签').click();line.locator('[data-choice-code=outdoors]').click();line.get_by_role('button',name='确认公开所选标签').click();expect(line.get_by_role('button',name='管理这条内容的标签')).to_be_visible();expect(line.locator('a[href*="tag=outdoors"]')).to_have_count(0)
  expect(p.locator('[data-detail] a[href*="tag=outdoors"]')).to_have_count(0);p.reload();expect(p.locator('[data-detail] h1')).to_be_visible();expect(p.locator('[data-detail] a[href*="tag=outdoors"]')).to_have_count(0);p.locator('[data-mine]').click();line.get_by_role('button',name='撤回',exact=True).click();line.get_by_role('button',name='确认撤回，不能恢复').click();expect(p.locator('[data-detail] h1')).to_contain_text('已不可见');p.context.close();stranger.context.close()
 assert not errors and not writes,(errors,writes);print('Choice tags: 320/390px Chinese and desktop English, keyboard-ready choices, private save, shareable exact results, no visitor writes; author publish/edit/withdraw locally' if ids else 'Choice tags: fixed preview, read-only exact filtering and browser-private save/clear at 320/390/1180px')
 b.close()
