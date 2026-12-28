"""Actual local creator, independent reporter and withdrawn public question. Never target remote data."""
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
import sys,os
base=sys.argv[1].rstrip('/')
assert urlsplit(base).scheme=='http' and urlsplit(base).hostname=='127.0.0.1'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 c=b.new_context(viewport={'width':390,'height':844},locale='zh-CN',extra_http_headers={'CF-Connecting-IP':'192.0.2.187'})
 s=b.new_context(viewport={'width':320,'height':844},locale='en',extra_http_headers={'CF-Connecting-IP':'192.0.2.188'})
 p=c.new_page();q=s.new_page();seen=[];state={'r':'real'}
 def guard(route):
  if state['r']=='limited':route.fulfill(json={'ready':True,'releaseMode':'catalog','sandbox':False})
  elif state['r']=='unknown':route.fulfill(status=503,json={'error':'UNAVAILABLE'})
  else:route.continue_()
 for ctx in [c,s]:
  ctx.route('**/*',lambda route:route.continue_() if urlsplit(route.request.url).netloc==urlsplit(base).netloc else route.abort())
  ctx.route('**/api/readiness',guard)
 for pg in [p,q]:pg.on('request',lambda r:seen.append(r.method+' '+r.url) if r.method in ['POST','DELETE'] else None)
 p.goto(base+'/life/circles?lang=zh-CN#ask');f=p.locator('form.draft')
 f.locator('input[maxlength="54"]').fill('合成试验：去看展还是看高清图？');f.locator('input[required][type=checkbox]').check();f.get_by_role('button',name='开题',exact=True).click()
 expect(p.locator('[data-question-discuss]')).to_be_visible();url=p.url;assert '/n/' in url
 q.goto(url.replace('zh-CN','en'));q.get_by_role('button',name='Report',exact=True).click();r=q.locator('.flag-form');expect(r.locator('[data-participation-state]')).to_have_attribute('data-participation-state','open')
 before=seen.copy();state['r']='unknown';r.get_by_role('button',name='Submit report').click();expect(r.locator('[data-participation-state]')).to_have_attribute('data-participation-state','unknown');assert before==seen
 state['r']='real';r.locator('[data-participation-retry]').click();expect(r.get_by_role('button',name='Submit report')).to_be_enabled();assert before==seen
 r.get_by_role('button',name='Submit report').click();expect(r).to_contain_text('Report sent for review.');assert sum('/flag' in k for k in seen)==1
 q.locator('[data-question-discuss]').click();q.locator('[data-angle=different]').click();rf=q.locator('[data-compose] form');story=rf.locator('textarea').first;story.fill('Only on this tab and only for this reply');rf.locator('details.local-text-draft summary').click();rf.locator('[data-draft-save]').click();assert len(q.evaluate("Object.keys(sessionStorage).filter(k=>k.includes(':reply:'))"))==1
 q.reload();q.locator('[data-question-discuss]').click();q.locator('[data-angle=same]').click();rf=q.locator('[data-compose] form');rf.locator('details.local-text-draft summary').click();rf.locator('[data-draft-restore]').click();expect(rf.locator('textarea').first).to_have_value('')
 rf.get_by_role('button',name='Cancel without publishing').click();q.locator('[data-angle=different]').click();rf=q.locator('[data-compose] form');rf.locator('[data-draft-restore]').click();expect(rf.locator('textarea').first).to_have_value('Only on this tab and only for this reply');assert not rf.locator('input[type="checkbox"][required]').last.is_checked()
 p.locator('[data-mine]').click();p.locator('.mine').get_by_role('button',name='撤回',exact=True).click();wb=p.locator('.mine').get_by_role('button',name='确认撤回，不能恢复');expect(wb).to_be_enabled()
 before=seen.copy();state['r']='limited';wb.click();expect(p.locator('.mine [data-participation-state]')).to_have_attribute('data-participation-state','limited');assert before==seen
 state['r']='real';p.locator('.mine [data-participation-retry]').click();expect(wb).to_be_enabled();assert before==seen;wb.click();expect(p.locator('[data-detail] h1')).to_contain_text('不可见');assert sum(k.startswith('DELETE') for k in seen)==1
 print('PASS actual report and withdrawal after separate refused-at-click checks; no automatic retries, exactly one write each; saved reply is isolated by public question and angle.')
 b.close()
