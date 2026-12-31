"""The next editorial issue becomes historical even if its slip stayed open."""
import os,sys,re
from playwright.sync_api import sync_playwright,expect
before,after=sys.argv[1:]
assert all(re.fullmatch(r'http://127\.0\.0\.1:\d+',o) for o in [before,after])
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for w,l in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  c=browser.new_context(viewport={'width':w,'height':830},locale=l,reduced_motion='reduce')
  p=c.new_page();tail='/life/check/whale-half-hour?lang='+l+'&check=listening'
  p.goto(before+tail);expect(p.locator('[data-action]')).to_contain_text('22');expect(p.locator('.source a')).to_have_attribute('href','https://museumofartpd.org.cn/exhibitiondetail?id=212')
  p.evaluate("Object.defineProperty(navigator,'share',{value:async d=>window.shareData=d,configurable:true})")
  expect(p.locator('[data-review-state]')).to_have_attribute('data-review-state','archive',timeout=6500)
  p.locator('[data-share-check]').click();d=p.evaluate('window.shareData');assert d['url']==before+tail and p.locator('[data-review-state]').inner_text()==d['text'];assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  c.close()
  guest=browser.new_context(java_script_enabled=False,viewport={'width':w,'height':830},locale=l);f=guest.new_page();f.goto(after+'/life/now?lang='+l)
  row=f.locator('[data-guide-id="whale-half-hour"]');expect(row).to_have_attribute('data-timed-guide','archive');row.locator('a').click();expect(f.locator('[data-review-state]')).to_have_attribute('data-review-state','archive')
  e=f.locator('[data-branch]').nth(1);e.locator('summary').click();e.locator('[data-check-open]').click();expect(f.locator('main')).to_have_attribute('data-public-check','entry');expect(f.locator('.source a')).to_have_attribute('href','https://museumofartpd.org.cn/ticketing');guest.close()
 browser.close()
print('PASS time-budget check crosses expiry while open; newly shared text is historical, no-JS friends can open the old issue and verify entry rules at three sizes')
