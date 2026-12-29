"""Three real browsers on deterministic synthetic loopback/read-only editorial fixtures."""
import os,sys,re
from playwright.sync_api import sync_playwright,expect
bases=sys.argv[1:];assert len(bases)==3 and all(re.fullmatch(r'http://127\.0\.0\.1:\d+',b) for b in bases)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 for w,lang in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  ctx=browser.new_context(viewport={'width':w,'height':850},locale=lang,reduced_motion='reduce');page=ctx.new_page()
  page.goto(bases[0]+'/life/check/new-year-library?lang='+lang)
  expect(page.locator('[data-review-state=checked]')).to_be_visible();page.locator('[data-branch] summary').first.focus();page.keyboard.press('Enter')
  expect(page.locator('[data-branch][open] [data-action]')).to_contain_text('10:00')
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  if os.getenv('WORTHER_QA_DIR'):page.screenshot(path=os.path.join(os.environ['WORTHER_QA_DIR'],'dated-'+str(w)+'.png'))
  page.goto(bases[1]+'/life/check/new-year-library?lang='+lang);stamp=page.locator('[data-review-state]');expect(stamp).to_have_attribute('data-review-state','checked')
  page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>window.saved=t},configurable:true});Object.defineProperty(navigator,'share',{value:async t=>window.shareCard=t,configurable:true})")
  expect(stamp).to_have_attribute('data-review-state','archive',timeout=7000)
  page.locator('[data-copy]').click();page.wait_for_function('window.saved');saved=page.evaluate('window.saved');assert stamp.inner_text() in saved and 'https://www.library.sh.cn/article/102113' in saved
  page.locator('[data-share]').click();page.wait_for_function('window.shareCard');share=page.evaluate('window.shareCard');assert share['text']==stamp.inner_text() and share['url']==bases[1]+'/life/check/new-year-library?lang='+lang
  friend=browser.new_context(viewport={'width':w,'height':780},java_script_enabled=False);r=friend.new_page();r.goto(bases[2]+'/life/now?lang='+lang)
  archived=r.locator('[data-timed-guide=archive] a');expect(archived).to_be_visible();archived.click();expect(r.locator('[data-review-state=archive]')).to_be_visible();assert '2027-01-01 16:00' in r.locator('meta[property="og:description"]').get_attribute('content')
  r.locator('[data-branch] summary').nth(1).click();expect(r.locator('[data-branch][open] [data-action]')).to_contain_text('15:30');friend.close();ctx.close()
 browser.close()
print('PASS dated editorial in real 320/390 Chinese + 1180 English, no-JS friend, expiry mid-read, copied sources and clean shared URL')
