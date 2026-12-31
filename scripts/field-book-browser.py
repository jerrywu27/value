"""Home → real editorial scenario → author's separately linked note → reader without JS → withdrawal.
Remote fixed previews are GET-only; all publishing and moderation tests stay on localhost."""
import os, sys, re, uuid
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
origin=sys.argv[1].rstrip('/');local=urlsplit(origin).hostname=='127.0.0.1'
assert local or re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',origin)
save=os.getenv('FIELD_EVIDENCE');records=[];errors=[]
def capture(p,name):
 if save:p.screenshot(path=str(Path(save)/(name+'.png')))
with sync_playwright() as d:
 opts={'executable_path':os.getenv('CHROMIUM_EXECUTABLE','/tmp/chromium'),'args':['--no-sandbox','--disable-dev-shm-usage']}
 if not local and os.getenv('HTTPS_PROXY'):opts['proxy']={'server':os.environ['HTTPS_PROXY']}
 b=d.chromium.launch(**opts)
 def make(w,l,js=True):
  c=b.new_context(viewport={'width':w,'height':844},locale=l,reduced_motion='reduce',java_script_enabled=js,ignore_https_errors=not local)
  def net(r):
   u=r.request.url;m=r.request.method
   if not u.startswith(origin+'/') or not local and m!='GET' or '/view-track' in u:
    if (not local and m!='GET' and '/view-track' not in u):errors.append(m+' '+u)
    r.abort();return
   records.append((m,u));r.continue_()
  c.route('**/*',net);p=c.new_page();p.on('pageerror',lambda e:errors.append(str(e)));return p
 for w,l in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  p=make(w,l);p.goto(origin+'/?lang='+l+'#home',wait_until='domcontentloaded')
  box=p.locator('[data-field-front]');expect(box).to_be_visible(timeout=20000);expect(p.locator('.worth-door-link')).to_have_attribute('data-kind','ask',timeout=24000)
  for key,word in [('one-painting',''),('tent-fit','Camping' if l=='en' else '露营'),('mystery','Food' if l=='en' else '吃点')]:
   if word:box.get_by_role('button',name=word,exact=True).click()
   expect(box).to_have_attribute('data-field-front',key)
   if key=='one-painting':
    capture(p,str(w)+'-home');assert box.locator('h2').bounding_box()['y']+60<p.locator('.role-pals').bounding_box()['y']
   if key=='mystery':capture(p,str(w)+'-food')
   assert box.locator('.field-side-link').get_attribute('href')=='/life/?lang='+l+'&guide='+key+'#write'
  print('HOME',w,'first actual subject title y',round(box.locator('h2').bounding_box()['y']),'quizzes y',round(p.locator('.role-pals').bounding_box()['y']),flush=True)
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  box.locator('.field-cta').click();expect(p.locator('.wq-title')).to_be_visible()
  # Both paths work: opt out of the exercise; or answer and see the authentic subject link.
  assert p.locator('[data-field-book]').get_attribute('href')=='/life/field/mystery?lang='+l
  p.locator('.wq-actions .wq-option').first.click();p.locator('.wq-actions .wq-option').last.click()
  book=p.locator('.wq-bottom a[href*="/life/field/"]');expect(book).to_have_count(1)
  assert '#pair=' not in book.get_attribute('href');book.click();expect(p.locator('[data-field-state]')).to_have_attribute('data-field-state','empty')
  p.locator('.field-book .field-cta').click();f=p.locator('[data-compose] form');expect(f).to_be_visible();assert f.locator('input[maxlength="54"]').input_value()=='' and not f.locator('[data-field-consent]').is_checked()
  f.locator('select').first.select_option('open-roam');assert f.locator('[data-field-consent]').is_disabled();f.locator('select').first.select_option('open-eat');assert not f.locator('[data-field-consent]').is_checked()
  p.context.close()
 # A friend can navigate title → source and see whether genuine contributions exist without JavaScript.
 friend=make(390,'zh-CN',False);url=origin+'/life/field/mystery?lang=zh-CN';friend.goto(url);expect(friend.locator('[data-field-state]')).to_have_attribute('data-field-state','empty');capture(friend,'390-empty')
 assert not any(m!='GET' for m,u in records),records
 if local:
  author=make(390,'zh-CN');author.goto(url);author.locator('.field-cta').click();form=author.locator('[data-compose] form')
  title='【本地合成】面包袋里我会先留哪一个';story='【验收样例，非真人】开袋后有两只同口味，原本想分享，后来留了一只做第二天早餐。'
  form.locator('[maxlength="54"]').fill(title);form.locator('textarea').first.fill(story);form.locator('[data-field-consent]').check();form.locator('input[type=checkbox][required]').check()
  form.locator('button[type=submit]').click();expect(author.locator('.note h1')).to_have_text(title);actual=author.url
  expect(author.locator('.note [data-field-book]')).to_have_attribute('href','/life/field/mystery?lang=zh-CN')
  friend.reload();expect(friend.locator('[data-field-state]')).to_have_attribute('data-field-state','ready');expect(friend.locator('.field-story')).to_contain_text(story);capture(friend,'390-linked')
  friend.locator('.field-story h2 a').click();assert friend.url==actual;expect(friend.locator('h1')).to_have_text(title)
  author.locator('[data-mine]').click();author.locator('.mine').filter(has_text=title).get_by_role('button',name='退出同题亲历，保留原帖').click();author.get_by_role('button',name='确认解除关联').click();expect(author.locator('.note [data-field-book]')).to_have_count(0);expect(author.locator('.note h1')).to_have_text(title)
  friend.goto(url);expect(friend.locator('[data-field-state]')).to_have_attribute('data-field-state','empty');friend.goto(actual);expect(friend.locator('h1')).to_have_text(title)
  author.locator('[data-mine]').click();author.locator('.mine').filter(has_text=title).get_by_role('button',name='撤回',exact=True).click();author.get_by_role('button',name='确认撤回，不能恢复').click();expect(author.locator('[data-detail] h1')).to_contain_text('已不可见')
  friend.goto(url);expect(friend.locator('[data-field-state]')).to_have_attribute('data-field-state','empty');expect(friend.locator('body')).not_to_contain_text(title);author.context.close()
 assert not errors,errors;b.close()
print('PASS entire subject journey, optional unticked consent, 3 viewport widths, two languages, no-js friend, no picks in source URL; remote read-only or local actual publication/withdrawal.')
