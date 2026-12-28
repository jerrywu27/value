"""Previously public fixture → author choice → old editorial/game link; three viewports, no mutation."""
import os,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base,q,n=sys.argv[1:];base=base.rstrip('/');assert urlsplit(base).hostname=='127.0.0.1'
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage']);expect.set_options(timeout=25000)
 for width,loc in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  c=b.new_context(locale=loc,reduced_motion='reduce',viewport={'width':width,'height':820});p=c.new_page();bad=[];seen=[]
  def guard(r):
   seen.append(r.request.url)
   if r.request.method!='GET':bad.append(r.request.url);r.abort()
   else:r.continue_()
  c.route('**/*',guard);p.goto(base+'/life/?lang='+loc);qq=p.locator('[data-latest-question] a');expect(qq).to_have_attribute('href',__import__('re').compile(q));expect(p.locator('[data-feed] a[href*="'+n+'"]').first).to_be_visible();assert p.locator('[data-latest-question]').bounding_box()['y']<820
  expect(p.locator('[data-editorial]:visible')).to_have_count(0);assert not any('/api/life/pulse' in u for u in seen)
  # Lane filter matches real sources, not editorial titles. Reopening an old
  # source link or a fresh page cannot reveal a hidden posting.
  p.locator('[data-filter=play]').click()
  expect(p.locator('[data-latest-question] a[href*="'+q+'"]')).to_have_count(0);p.locator('[data-filter=all]').click();expect(qq).to_have_attribute('href',__import__('re').compile(q));qq.click();expect(p.locator('[data-detail] h1')).to_be_visible();p.go_back();p.locator('[data-life-inspiration]>summary').click();expect(p.locator('[data-editorial=colour-walk]')).to_be_visible();p.locator('[data-editorial=colour-walk]').click();expect(p.locator('[data-create]')).to_be_visible()
  p.goto(base+'/?lang='+loc+'#playground');expect(p.locator('[data-play-daily]')).to_be_visible();expect(p.locator('[data-play-invitations] button:visible')).to_have_count(0)
  assert p.locator('[data-play-daily]').bounding_box()['y']<820
  p.locator('[data-play-invitations]>summary').focus();p.keyboard.press('Enter');expect(p.locator('[data-play-invitations] button').first).to_be_visible();assert p.evaluate('document.documentElement.scrollWidth<=innerWidth') and not bad;c.close()
 b.close();print('Focus order: 320/390 Chinese, 1180 English, actual live question/note before folded inspiration, lanes and deep links, private-free reads, lineup before secondary sharing.')
