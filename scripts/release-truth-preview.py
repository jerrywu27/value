"""GET-only fixed sandbox verification. No publication, real identities, external requests or production hosts."""
import os,re,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1].rstrip('/');assert re.fullmatch(r'https://[0-9a-f]{8}-value\.2117162595\.workers\.dev',url);host=urlsplit(url).netloc
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'],**({'proxy':{'server':os.environ['BROWSER_HTTPS_PROXY']}} if os.getenv('BROWSER_HTTPS_PROXY') else {}))
 for w,lang,suffix,form in [(390,'zh-CN','/life/circles?#ask','[data-ask-box] form'),(320,'zh-CN','/life/?#write','[data-compose] form'),(1180,'en','/life/circles?#ask','[data-ask-box] form')]:
  c=b.new_context(viewport={'width':w,'height':844},locale=lang,ignore_https_errors=True,reduced_motion='reduce');page=c.new_page();errors=[];viol=[]
  marker='Synthetic private test draft 7349'
  def guard(r):
   if r.request.method!='GET' or urlsplit(r.request.url).netloc!=host or marker in r.request.url:viol.append(r.request.url);r.abort()
   else:r.continue_()
  c.route('**/*',guard);page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url+suffix.replace('?#','?lang='+lang+'#'),wait_until='domcontentloaded',timeout=50000)
  f=page.locator(form);expect(f).to_be_visible(timeout=40000);gate=f.locator('[data-participation-state]');expect(gate).to_have_attribute('data-participation-state','open',timeout=25000)
  title=f.locator('input:not([type]),input[type=text]').first;title.fill(marker);det=f.locator('details.local-text-draft');det.locator('summary').click();det.locator('[data-draft-save]').click();expect(det.locator('[data-draft-status]')).to_contain_text('保存' if lang!='en' else 'saved');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  # Browser-level reachability loss, explicitly simulated on this tab only; never send a draft or POST.
  page.route('**/api/readiness',lambda r:r.abort());page.reload(wait_until='domcontentloaded');expect(gate).to_have_attribute('data-participation-state','unknown',timeout=30000);expect(title).to_have_value('');det.locator('[data-draft-restore]').click();expect(title).to_have_value(marker);expect(f.locator('input[type=checkbox]').last).not_to_be_checked();det.locator('[data-draft-discard]').click()
  page.unroute('**/api/readiness');gate.locator('[data-participation-retry]').click();expect(gate).to_have_attribute('data-participation-state','open',timeout=30000);expect(title).to_have_value(marker);assert not viol and not errors,(viol,errors);c.close()
 b.close()
print('PASS exact sandbox, GET-only: real open state, explicit draft save/restore, controlled unreadable-state/recheck without posting, three viewport/locale paths')
