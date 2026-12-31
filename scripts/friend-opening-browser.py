"""Three clean local recipients; no real social service is contacted."""
import os,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base,id,title,reply=sys.argv[1:];base=base.rstrip('/');assert urlsplit(base).hostname=='127.0.0.1';path=base+'/life/n/'+id
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 owner=b.new_context(viewport={'width':390,'height':820});owner.add_cookies([{'name':'value_owner','value':os.environ['FRIEND_FIXTURE'],'url':base}]);p=owner.new_page();p.goto(path+'?lang=zh-CN');p.locator('[data-mine]').click();row=p.locator('.mine').filter(has_text=title).locator('[data-social-pref]');row.locator('summary').click();check=row.get_by_role('checkbox');expect(check).not_to_be_checked();expect(row).to_contain_text('已经缓存')
 def probe(width,loc,with_title=False):
  c=b.new_context(java_script_enabled=False,locale=loc,viewport={'width':width,'height':820});page=c.new_page();requests=[];page.on('request',lambda req:requests.append(req.url));r=page.goto(path+'?lang='+loc);assert r.status==200;expect(page.get_by_role('heading',level=1)).to_have_text(title);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert reply not in page.locator('body').inner_text()
  og=page.locator('meta[property="og:title"]').get_attribute('content');assert (og==title)==with_title and (with_title or ('想问' in og if loc=='zh-CN' else 'asks' in og));assert not c.cookies() and not any('/api/' in u for u in requests);c.close()
 for wd,l in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:probe(wd,l)
 check.check();row.get_by_role('button',name='保存分享选择').click();expect(row).to_contain_text('已允许这条标题');probe(1180,'en',True);check.uncheck();row.get_by_role('button',name='保存分享选择').click();expect(row).to_contain_text('已关闭');probe(390,'zh-CN')
 slow=b.new_context(locale='en',viewport={'width':390,'height':820});tab=slow.new_page();tab.route('**/life.js',lambda r:r.abort());tab.goto(path+'?lang=en');expect(tab.get_by_role('heading',level=1)).to_have_text(title);assert 'Opening field note' not in tab.locator('main').inner_text()
 # Hold the live refresh, then reject it: the initial text is visible while
 # waiting and is removed once the reader can no longer verify the source.
 delayed=b.new_context(locale='en',viewport={'width':390,'height':820});d=delayed.new_page();held=[]
 d.route('**/api/life/notes/'+id,lambda route:held.append(route));d.goto(path+'?lang=en',wait_until='domcontentloaded');expect(d.get_by_role('heading',level=1)).to_have_text(title);d.wait_for_function("!document.querySelector('[data-detail]').hasAttribute('data-initial-opening')");assert held
 expect(d.get_by_role('heading',level=1)).to_have_text(title);held[0].fulfill(status=503,json={'error':'READ_UNAVAILABLE'});expect(d.get_by_role('heading',level=1)).to_contain_text('Could not verify');expect(d.get_by_text(title,exact=True)).to_have_count(0);b.close();print('Friend opening: three no-script recipients, failed module and opt-in → opt-out real-hydrated owner; no external platform or third-party cache claimed')
