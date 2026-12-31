"""Real browser from new visitor, role evidence, usable limit and copy to a blank scenario.
The optional remote mode is externally read-only and ONLY allowed for a fixed PR sandbox.
"""
import json,os,re,sys
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
origin=sys.argv[1].rstrip('/')
remote=bool(re.fullmatch(r'https://[a-f0-9]{8}-value\.2117162595\.workers\.dev',origin))
assert remote or urlsplit(origin).hostname=='127.0.0.1'
dest=os.getenv('WORTHER_POCKET_QA_DIR')
if dest: Path(dest).mkdir(exist_ok=True,parents=True)
def snap(p,name):
 if dest:p.screenshot(path=Path(dest)/(name+'.png'),animations='disabled')
def picks(p,sequence):
 for n in sequence:p.locator('.quiz-answer').nth(n).press('Enter')
def position(p,sel):return round(p.locator(sel).first.bounding_box()['y'])
with sync_playwright() as d:
 opts={'executable_path':os.getenv('CHROMIUM_EXECUTABLE'),'args':['--no-sandbox','--disable-dev-shm-usage']}
 proxy=os.getenv('BROWSER_HTTPS_PROXY') or os.getenv('HTTPS_PROXY')
 if remote and proxy:opts['proxy']={'server':proxy}
 b=d.chromium.launch(**opts);errs=[]
 for w,l in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  alt='zh-CN' if l=='en' else 'en'
  c=b.new_context(viewport={'width':w,'height':844},locale=l,reduced_motion='reduce')
  c.add_init_script("""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async s=>window.copied=s}});
  Object.defineProperty(navigator,'share',{configurable:true,value:async obj=>window.shared=obj});""")
  requests=[]
  def gate(r):
   url=r.request.url
   if (r.request.method!='GET' or not url.startswith(origin+'/') or '/view-track' in url):r.abort();return
   requests.append(url);r.continue_()
  c.route('**/*',gate)
  p=c.new_page();p.set_default_timeout(20000)
  p.on('pageerror',lambda e:errs.append(str(e)))
  p.goto(origin+'/?lang='+l+'#home',wait_until='domcontentloaded')
  expect(p.locator('.worth-door-link')).to_be_visible()
  assert position(p,'.worth-door-link')<position(p,'.role-pals')
  title=p.locator('.worth-door h1').bounding_box();button=p.locator('.worth-door-link').bounding_box()
  assert abs((title['y']+title['height']/2)-(button['y']+button['height']/2))<4
  p.locator('.role-joy').click();start=p.url
  picks(p,[0,2,1,3]);expect(p.locator('.quiz-top')).to_contain_text('5 / 6')
  before=len(requests);p.locator('[data-switch-lang]').click()
  expect(p.locator('.quiz-top')).to_contain_text('5 / 6')
  assert p.locator('html').get_attribute('lang')==alt
  p.locator('[data-switch-lang]').click()
  assert p.url==start and p.locator('html').get_attribute('lang')==l
  assert not any('/life/quiz/' in s or '/api/' in s for s in requests[before:])
  picks(p,[3,2]);expect(p.locator('.quiz-cover h1')).to_have_text('Time Buyer' if l=='en' else '时间买手')
  assert p.locator('.quiz-first-proof .quiz-evidence').count()==1
  assert position(p,'.quiz-first-proof .quiz-evidence')<position(p,'.quiz-pocket h2')<position(p,'.quiz-send')
  assert position(p,'.pocket-options button')+44<844
  snap(p,str(w)+'-result')
  print('layout',w,{s:position(p,s) for s in ['.quiz-first-proof .quiz-evidence','.pocket-options button','.quiz-send']},flush=True)
  p.locator('[data-s="coast"]').click();p.locator('[data-v="30"]').click()
  line=p.locator('.pocket-slip blockquote');expect(line).to_contain_text('30')
  link_title='Pay ¥80 more for the train by the sea?' if l=='en' else '为了看海，多花 80 元坐慢车吗？'
  onward=p.locator('.pocket-onward')
  expect(onward.locator('small')).to_contain_text('Your limit stays here' if l=='en' else '不带你的上限')
  expect(onward.locator('a')).to_have_text(link_title+' →')
  exact=line.inner_text();p.locator('.pocket-slip button').click();assert p.evaluate('window.copied')==exact
  p.locator('[data-v="15"]').click();expect(line).to_contain_text('15');assert exact!=line.inner_text()
  expect(onward.locator('a')).to_have_text(link_title+' →')
  expect(onward.locator('a')).to_have_attribute('href','/life/choose/coast?lang='+l)
  p.locator('[data-v="30"]').click();assert exact==line.inner_text()
  p.locator('[data-switch-lang]').click();expect(p.locator('.quiz-result')).to_be_visible()
  expect(line).to_contain_text('30');assert p.url==origin+'/life/quiz/joy?lang='+alt
  assert p.locator('.pocket-onward>a').get_attribute('href')=='/life/choose/coast?lang='+alt
  p.locator('[data-switch-lang]').click();assert line.inner_text()==exact
  assert p.evaluate('Object.keys(localStorage).every(k=>!k.startsWith("worther_role"))&&history.state==null')
  p.locator('.quiz-send').click();invite=p.evaluate('window.shared.url')
  assert invite==start+'#duo=joy.clock'
  p.locator('.quiz-blank').click();assert p.evaluate('window.shared.url')==start
  p.evaluate('window.scrollTo(0,0)');snap(p,str(w)+'-pocket')
  # User-led contextual choice is a neutral original, never a personalised referral.
  nxt=p.locator('.pocket-onward>a');assert nxt.get_attribute('href')=='/life/choose/coast?lang='+l;nxt.click()
  expect(p.locator('.wq-actions button')).to_have_count(2)
  assert p.locator('.wq-title').inner_text().replace('\n','')==link_title
  expect(p.locator('.wq-copy')).to_contain_text('an hour later' if l=='en' else '晚到一小时')
  for n in [0,1]:p.locator('.wq-actions button').nth(n).click()
  post=p.locator('a[href*="guide=coast"][href*="#write"]')
  expect(post).to_be_visible()
  assert p.url==origin+'/life/choose/coast?lang='+l
  post.click()
  # No publication: only open a new contribution, show the correct writing prompt.
  expect(p.locator('form:visible h2').first).to_have_text('Taking the scenic route' if l=='en' else '那段绕远的旅程')
  assert p.locator('form:visible textarea').first.input_value()==''
  assert p.url==origin+'/life/?lang='+l+'&guide=coast#write'
  # A recipient starts blank, never sees partner's limit and cannot inherit their answers.
  c2=b.new_context(viewport={'width':w,'height':844});c2.route('**/*',gate)
  f=c2.new_page();f.goto(invite,wait_until='domcontentloaded');expect(f.locator('.quiz-invite')).to_be_visible()
  assert not f.locator('.quiz-pocket,.quiz-first-proof,.quiz-duo').count()
  # Deliberate 3/3 tie, including an in-memory locale change before the tie-break.
  picks(f,[0,2,1,2,0,1]);expect(f.locator('.quiz-answer')).to_have_count(2)
  f.locator('[data-switch-lang]').click();expect(f.locator('.quiz-answer')).to_have_count(2)
  assert f.url.endswith('#duo=joy.clock')
  picks(f,[1]);expect(f.locator('.quiz-duo')).to_be_visible()
  assert f.locator('.pocket-slip').count()==0
  assert '3' in f.locator('.quiz-first-proof>p').inner_text()
  snap(f,str(w)+'-friend')
  f.locator('[data-s="sweater"]').click();f.locator('[data-v="80"]').click()
  expect(f.locator('.pocket-slip blockquote')).to_contain_text('80')
  f.locator('[data-s="coast"]').click();assert f.locator('.pocket-slip').count()==0
  # Reload explicitly starts fresh: no browser-state transcript or fictional result.
  f.reload();expect(f.locator('.quiz-top')).to_contain_text('1 / 6')
  assert f.locator('.quiz-cover,.quiz-pocket').count()==0 and f.evaluate('localStorage.length===0')
  for pg in [p,f]:assert pg.evaluate('innerWidth===document.documentElement.scrollWidth')
  c2.close();c.close()
 assert not errs,errs
 b.close()
print('PASS evidence before sharing, 4th answer + tie + chosen limit across language switches, exact copy, recipient privacy, neutral choice to real experience and fresh reload.')
