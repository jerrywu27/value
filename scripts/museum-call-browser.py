"""Isolated local writes only; exact sandbox origins get GET-only browser checks."""
import sys,os,re,json,uuid
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/');local=urlsplit(url).hostname in ('127.0.0.1','localhost');assert local or re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',url)
with sync_playwright() as pw:
 proxy=os.getenv('BROWSER_HTTPS_PROXY');b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':proxy}} if proxy and not local else {}));expect.set_options(timeout=20000);errors=[];writes=[]
 def ctx(w,lang):
  c=b.new_context(viewport={'width':w,'height':820},reduced_motion='reduce',locale=lang,extra_http_headers=({'CF-Connecting-IP':'192.0.2.234'} if local else {}))
  if not local:
   def safe(r):
    if r.request.method not in ('GET','HEAD','OPTIONS'):writes.append(r.request.method);r.abort()
    else:r.continue_()
   c.route('**/*',safe)
  p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));return c,p
 c,p=ctx(320,'zh-CN');d,q=ctx(1180,'en');network=[]
 p.on('request',lambda r:network.append([r.method,r.url,r.post_data]))
 if not local:
  v=c.request.get(url+'/api/readiness').json();assert v['ready'] and v['sandbox'] and all(v['checks'].values())
 q.goto(url+'/?lang=en#museum-desk');expect(q.locator('[data-museum-desk]')).to_contain_text('No creator session');assert not d.cookies() or not any(x['name']=='value_owner' for x in d.cookies())
 q.locator('[href="#open-call=odd-use"]').click();expect(q.locator('[data-museum-call]')).to_contain_text('Create a job for a tiny nuisance');q.locator('#title').fill('An existing draft');q.locator('#ask').fill('922');q.locator('#call-question').fill('A second question');q.locator('#call-observed').fill('Observed locally');saved=q.evaluate("localStorage.getItem('value_publish_draft_v1')");q.locator('[data-museum-call] button[type=submit]').click();expect(q.locator('[data-museum-call] [role=status]')).to_contain_text('not overwritten');assert saved==q.evaluate("localStorage.getItem('value_publish_draft_v1')")
 p.goto(url+'/museum/invisible-work?lang=zh-CN');p.locator('[data-open-call="invisible-work"]').click();expect(p.locator('[data-museum-call]')).to_contain_text('请成品的幕后人员出列');assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 title='窄屏的字幕是谁挪回来的？';facts='逐行检查了三种画幅，窄屏的最后两个字需要换行';lim='没有测试电视屏幕';p.locator('#call-question').fill(title);p.locator('#call-observed').fill('my target price 73141');p.locator('[data-museum-call] button[type=submit]').click();expect(p.locator('[data-museum-call] [role=status]')).to_contain_text('联系方式或心理价');expect(p.locator('#title')).to_have_value('');p.locator('#call-observed').fill(facts);p.locator('#call-limit').fill(lim)
 assert p.evaluate("localStorage.getItem('value_publish_draft_v1')") is None;p.locator('[data-museum-call] button[type=submit]').click();expect(p.locator('#title')).to_have_value(title);expect(p.locator('[name=evidenceDescription]')).to_have_value(facts);expect(p.locator('#category')).to_have_value('技能服务');expect(p.locator('#ask')).to_have_value('');assert not p.locator('#acceptInterest').is_checked();assert title not in p.url and not any(method!='GET' or title in u or facts in (data or '') for method,u,data in network)
 p.reload();expect(p.locator('#title')).to_have_value(title);expect(p.locator('#call-question')).to_have_value('')
 if local:
  p.locator('#ask').fill('73141');p.locator('#postForm button[type=submit]').click();expect(p.locator('.detail-title')).to_contain_text('窄屏');pid=p.url.split('#item=')[1];p.locator('[data-after-call]').click();card=p.locator('[data-call-stage=waiting]').filter(has_text='窄屏');expect(card).to_contain_text('5 份');assert '73141' not in card.inner_text()
  card.locator('[data-invite-post]').click();dialog=p.locator('#invitation-dialog');payload=dialog.locator('textarea').input_value();shared=re.search(r'http[^\s]+',payload)[0];assert '73141' not in payload and title not in payload;dialog.locator('button').last.click()
  guest,v=ctx(320,'en');v.goto(shared);expect(v.locator('#invite-amount')).to_be_visible();assert '73141' not in v.locator('main').inner_text();v.locator('#invite-amount').fill('150');v.locator('.inv-form button').click();expect(v.locator('[data-invite-receipt]')).to_be_visible()
  for n in range(4):
   person=pw.request.new_context(base_url=url,extra_http_headers={'Cookie':'value_voter='+str(uuid.uuid4()),'CF-Connecting-IP':'192.0.2.'+str(239+n)});res=person.post('/api/posts/'+pid+'/bids',data={'amount':str(169+n)});assert res.status==201,(res.status,res.text());person.dispose()
  p.get_by_role('button',name='重新核对').click();ready=p.locator('[data-call-stage=ready]').filter(has_text='窄屏');expect(ready).to_contain_text('仍未参展');wall=lambda:guest.request.get(url+'/api/museum/rooms/invisible-work').json()['items'];assert all(x['postId']!=pid for x in wall())
  ready.locator('[data-museum-edit]').click();editor=p.locator('#museum-editor');editor.locator('select').select_option('1');editor.locator('input[type=checkbox]').check();editor.get_by_role('button',name='确认送展').click();expect(editor).to_contain_text('已送展');ticket=next(x['ticket'] for x in wall() if x['postId']==pid);expect(editor).to_contain_text('默认关闭');v.goto(url+'/museum/invisible-work?lang=en#piece='+ticket);expect(v.locator('[data-wall]')).to_contain_text('窄屏');editor.get_by_role('button',name='撤下这件展品').click();expect(editor).to_contain_text('已撤展');assert guest.request.get(url+'/api/museum/pieces/'+ticket).status==404;editor.get_by_role('button',name='关闭').click();expect(p.locator('[data-call-stage=ready]').filter(has_text='窄屏')).to_be_visible()
  # APIRequestContext on plain HTTP loopback does not reliably attach Chromium's Secure cookie.
  # Seed this synthetic listing as the already-published browser owner, never as a brand-new anonymous author.
  owner=next(x['value'] for x in c.cookies() if x['name']=='value_owner')
  post=c.request.post(url+'/api/posts',headers={'Cookie':'value_owner='+owner},data={'title':'另一件已有帖子','category':'闲置好物','ask':'15','currency':'CNY'});assert post.status==201;p.get_by_role('button',name='重新核对').click();p.locator('[data-call-stage=needs-evidence]').filter(has_text='另一件').locator('[data-evidence-edit]').click();ed=p.locator('#evidence-dialog');ed.locator('[name=evidenceDescription]').fill('左声道实测发声');ed.locator('[data-evidence-save]').click();expect(p.locator('[data-call-stage=waiting]').filter(has_text='另一件')).to_be_visible()
  p.route('**/api/me/museum/desk*',lambda r:r.fulfill(status=503,json={'error':'TEMPORARILY_UNAVAILABLE'}));p.get_by_role('button',name='重新核对').click();expect(p.locator('[data-museum-desk]')).to_contain_text('暂时无法核对');expect(p.locator('[data-call-stage]')).to_have_count(0)
 assert not writes,writes;assert not errors,errors;print('OPEN CALL verified:',('local actual creator + 5 participants, existing post edit, consent and withdrawal' if local else 'fixed sandbox GET only'),'; preserved drafts, original text did not hit network before publish, bilingual mobile/desktop, no automatic exhibition');b.close()
