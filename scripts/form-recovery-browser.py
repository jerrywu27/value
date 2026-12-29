"""Input-recovery matches normal posting contracts. Only disposable loopback D1 or an explicitly local fixture."""
import os,sys,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base=sys.argv[1].rstrip('/');assert urlsplit(base).hostname in ('127.0.0.1','localhost')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox']);expect.set_options(timeout=15000)
 for j,(width,lang) in enumerate([(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]):
  c=b.new_context(viewport={'width':width,'height':740},has_touch=width<500,is_mobile=width<500,locale=lang,reduced_motion='reduce',extra_http_headers={'CF-Connecting-IP':'198.51.100.'+str(130+j)})
  p=c.new_page();trace=[]
  p.on('request',lambda r:trace.append((r.method,urlsplit(r.url).path,r.headers.get('x-worther-publish-attempt',''))))
  def outbound(rows):return [r for r in rows if r[0] not in ('GET','HEAD') or r[2] or r[1]=='/api/me/identity']
  def invalid(f,target,sub):
   ix=len(trace);sub.click();expect(target).to_be_focused();expect(target).to_have_attribute('aria-invalid','true')
   tip=target.get_attribute('aria-describedby').split()[-1];err=f.locator('#'+tip);expect(err).to_be_visible();expect(target).to_have_accessible_description(re.compile(r'太短|Too short|外链|links'))
   box=target.bounding_box();assert 0<=box['y'] and box['y']+box['height']<=740,(width,box)
   assert not outbound(trace[ix:]),outbound(trace[ix:]);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth');return box['y']
  def correct(target,value):
   target.fill(value);expect(target).not_to_have_attribute('aria-invalid','true');assert not target.get_attribute('aria-describedby')
  p.goto(base+'/life/circles?lang='+lang+'#ask');f=p.locator('[data-ask-box] form');title=f.locator('input[maxlength="54"]');story=f.locator('textarea').first
  title.fill('去吗');story.fill('这一段细节应该保留，不要因为标题太短就清空。');f.locator('input[type=checkbox][required]').check();sub=f.get_by_role('button',name='Open question' if lang=='en' else '开题',exact=True)
  expect(sub).to_be_enabled();y1=invalid(f,title,sub);expect(story).to_have_value('这一段细节应该保留，不要因为标题太短就清空。')
  correct(title,'要一起走去看展还是先在家看画？');story.fill('我在 https://example.invalid 找到馆方时间。');invalid(f,story,sub);assert 'example.invalid' not in f.locator('.draft-field-error').inner_text()
  correct(story,'我下班过去只剩一小时，不确定值不值得。')
  # A server-only rule cannot be diagnosed by the local text validator.
  unknown=[];route='**/api/life/circles';p.route(route,lambda r:(unknown.append(1),r.fulfill(status=400,json={'error':'UNSPECIFIED'})))
  sub.click();expect(f.locator('output').last).to_contain_text('without identifying' if lang=='en' else '未指明');assert len(unknown)==1 and not f.locator('[aria-invalid=true]').count();p.unroute(route)
  ix=len(trace);expect(sub).to_be_enabled();sub.click();expect(p.locator('[data-detail] h1')).to_have_text('要一起走去看展还是先在家看画？')
  assert len([x for x in trace[ix:] if x[0]=='POST' and x[1]=='/api/life/circles'])==1;q=p.url
  p.goto(base+'/life/?lang='+lang+'#write');f=p.locator('[data-compose] form');title=f.locator('input[maxlength="54"]');story=f.locator('textarea[maxlength="440"]');title.fill('周末来图书馆');story.fill('好看');f.locator('input[type=checkbox][required]').check();sub=f.locator('button[type=submit]');expect(sub).to_be_enabled()
  y2=invalid(f,story,sub);expect(title).to_have_value('周末来图书馆');correct(story,'我把两种馆藏目录的开放时间对照了一遍。')
  # An unrelated server refusal on a valid form is not a text-field error and must not auto-retry.
  hit=[];url='**/api/life/notes';p.route(url,lambda r:(hit.append(1),r.fulfill(status=400,json={'error':'UNKNOWN_INPUT_PROBLEM'})))
  sub.click();expect(f.locator('output').last).not_to_have_text('');assert len(hit)==1 and f.locator('[aria-invalid=true]').count()==0;expect(story).to_have_value('我把两种馆藏目录的开放时间对照了一遍。');p.unroute(url)
  ix=len(trace);expect(sub).to_be_enabled();sub.click();expect(p.locator('[data-detail] h1')).to_have_text('周末来图书馆');assert len([x for x in trace[ix:] if x[0]=='POST' and x[1]=='/api/life/notes'])==1
  p.goto(q);p.locator('[data-question-discuss]').click();p.locator('[data-angle=different]').click();f=p.locator('[data-compose] form');story=f.locator('textarea[maxlength="440"]');story.fill('不同');f.locator('input[type=checkbox][required]').check();sub=f.locator('button[type=submit]');expect(sub).to_be_enabled();invalid(f,story,sub)
  correct(story,'我会花这一个小时只认真看一幅喜欢的画。');ix=len(trace);sub.click();expect(p.locator('[data-detail]')).to_contain_text('我会花这一个小时只认真看一幅喜欢的画。');assert len([x for x in trace[ix:] if x[0]=='POST' and x[1]=='/api/life/notes'])==1
  print('PASS form recovery',width,lang,'question/firsthand/reply focused; invalid writes 0; corrected single deliberate write; focused field y',round(y1),round(y2),flush=True);c.close()
 b.close()
