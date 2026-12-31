"""Public source discovery against a disposable localhost Worker. Never seed a remote site."""
import sys,os,uuid
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
origin=sys.argv[1].rstrip('/')
assert urlsplit(origin).hostname=='127.0.0.1'
with sync_playwright() as d:
 b=d.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 c=b.new_context(viewport={'width':390,'height':844},locale='zh-CN')
 p=c.new_page();door=p.locator('.worth-door-link');home=origin+'/?lang=zh-CN#home'
 local=d.request.new_context(base_url=origin,extra_http_headers={'Cookie':'value_owner='+str(uuid.uuid4())})
 requests=[];errors=[]
 def guard(r):
  if urlsplit(r.request.url).hostname!='127.0.0.1' or r.request.method!='GET':
   if '/view-track' not in r.request.url:errors.append(r.request.method)
   r.abort()
  else:requests.append(r.request.url);r.continue_()
 p.route('**/*',guard)
 note=None;q=None
 try:
  p.goto(home)
  expect(door).to_have_attribute('data-kind','ask')
  assert sum('/api/life/circles' in u for u in requests)==1 and sum('/api/life/feed?scope=standalone' in u for u in requests)==1
  if os.getenv('WORTHER_POCKET_QA_DIR'):
   p.screenshot(path=Path(os.environ['WORTHER_POCKET_QA_DIR'])/'390-home.png')
  door.click();expect(p.locator('[data-ask-box] form input').first).to_be_visible()
  assert p.locator('[data-ask-box] form input').first.input_value()==''
  # Capture a failure independently: the UI must not claim the community is empty.
  p.route('**/api/life/circles',lambda r:r.fulfill(status=503,content_type='application/json',body='{}'))
  p.goto(home);expect(p.locator('[data-worth-retry]')).to_be_visible()
  expect(door).to_have_attribute('data-kind','index');expect(door).to_have_attribute('href','/life/circles?lang=zh-CN')
  p.unroute('**/api/life/circles')
  entries=[('life/circles',{'lane':'roam','title':'演练：只剩半天，要绕路看海吗？','story':'本机验收的临时问题，想比较在路上和海边的时间。'}),
   ('life/notes',{'topic':'open-roam','mood':'again','title':'演练：这段海边步道值得多走二十分钟','story':'本机验收的临时亲历，返程多走的路有一部分实际看不见海。'})]
  for path,data in entries:
   r=local.post('/api/'+path,data={**data,'attempt':str(uuid.uuid4()),'consent':True})
   assert r.status==201,(path,r.status,r.text())
   rid=r.json()['id'];kind='note' if path.endswith('notes') else 'question'
   if kind=='note':note=rid
   else:q=rid
   p.goto(home);expect(door).to_have_attribute('data-kind',kind);expect(door).to_contain_text(data['title'])
   assert door.get_attribute('href')=='/life/n/'+rid+'?lang=zh-CN'
   door.click();expect(p.get_by_role('heading',name=data['title'],exact=True).first).to_be_visible()
  assert local.delete('/api/life/notes/'+note).ok
  p.goto(home);expect(door).to_have_attribute('data-kind','question');assert note not in door.get_attribute('href')
  assert local.delete('/api/life/notes/'+q).ok
  p.goto(home);expect(door).to_have_attribute('data-kind','ask')
  assert not errors,errors
 finally:
  local.dispose();c.close();b.close()
print('PASS home: one existing public read per source, empty → explicit blank question form; failure → directory; actual original question → firsthand → withdrawal → safe invitation.')
