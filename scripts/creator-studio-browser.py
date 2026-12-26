"""Use only the throwaway local D1/R2 acceptance worker; never a deployed origin."""
import base64,os,sys,unicodedata
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

url=sys.argv[1].rstrip('/')
assert urlsplit(url).hostname in ('localhost','127.0.0.1','::1'),url
png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLuoAAAAASUVORK5CYII=')
file={'name':'studio-synthetic.png','mimeType':'image/png','buffer':png}
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage']);expect.set_options(timeout=12000)
 c=b.new_context(locale='zh-CN',viewport={'width':320,'height':840},reduced_motion='reduce')
 p=c.new_page();writes=[];errors=[]
 p.on('request',lambda r:writes.append((r.method,urlsplit(r.url).path)) if r.method not in ('GET','HEAD') else None)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url+'/?lang=zh-CN#publish',wait_until='domcontentloaded')
 brief=p.locator('[data-creator-studio]').first
 expect(brief.locator('h2')).to_contain_text('九成新')
 brief.locator('[data-studio-start]').click();expect(p.locator('#title')).to_be_focused()
 brief.locator('[data-studio-category]').click();expect(p.locator('#category')).to_be_focused()
 p.locator('#category').select_option('奇怪需求');expect(brief).to_contain_text('做成什么算完成')
 p.locator('#category').select_option('技能服务');expect(brief).to_contain_text('怎么交、交几份')
 title='本地合成设计服务';facts='两版海报，一份印刷稿';limits='含一次修改'
 p.locator('#title').fill(title);p.locator('#ask').fill('9876.54')
 area=p.locator('[name=evidenceDescription]');bound=p.locator('[name=evidenceLimits]')
 brief.locator('[data-studio-field=description]').click();expect(area).to_be_focused();expect(area).to_have_value('')
 area.fill(facts);p.locator('[name=evidenceContext]').select_option('remote');bound.fill(limits)
 p.evaluate("location.reload()");expect(p.locator('#title')).to_have_value(title);expect(area).to_have_value(facts);expect(bound).to_have_value(limits);expect(p.locator('#ask')).to_have_value('9876.54')
 expect(p.locator('#category')).to_have_value('技能服务')
 p.locator('.studio-review summary').click();blind=p.locator('[data-studio-blind]');expect(blind).to_contain_text(facts);expect(blind).to_contain_text(limits);expect(blind).not_to_contain_text('9876');expect(blind).to_contain_text('线上交付')
 p.locator('#language-toggle').click();expect(brief).to_contain_text('Go straight to my draft');expect(blind).to_contain_text('Remote');expect(area).to_have_value(facts)
 p.locator('#language-toggle').click();assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 area.fill('请联系 studio@example.invalid');bound.fill('心理价：９９９')
 submit=p.locator('#postForm button[type=submit]');submit.click();warn=p.locator('[data-studio-issues]')
 expect(warn).to_be_visible();expect(warn).to_be_focused();expect(blind).not_to_contain_text('example.invalid');expect(blind).not_to_contain_text('９９９')
 warn.locator('button').first.click();expect(area).to_be_focused();expect(area).to_have_value('请联系 studio@example.invalid')
 area.fill(facts);bound.fill(limits);expect(warn).to_be_hidden()
 image=p.locator('#postImage');image.set_input_files(file);expect(p.locator('#postImagePreview')).to_contain_text('本机预览 1/6')
 assert p.locator('.studio-thumbs img').get_attribute('src').startswith('blob:')
 submit.click();expect(p.locator('[data-confirm-media]')).to_be_focused()
 p.locator('[data-discard-media]').click();expect(p.locator('.studio-thumbs img')).to_have_count(0);expect(area).to_have_value(facts)
 assert not writes,writes
 # Real R2 writes the original before its response returns. Cancel in that gap.
 def cancel_while_returning(route):
  response=route.fetch();assert response.ok,response.status
  p.locator('[data-discard-media]').click();route.fulfill(response=response)
 p.route('**/api/media',cancel_while_returning,times=1)
 image.set_input_files(file)
 with p.expect_response(lambda r:r.request.method=='DELETE' and '/api/media/' in r.url) as stale:
  p.locator('[data-confirm-media]').click()
 assert stale.value.ok;expect(p.locator('.studio-thumbs img')).to_have_count(0)
 removed_url=stale.value.url.replace('/api/media/','/media/')
 assert c.request.get(removed_url).status==404
 image.set_input_files(file);p.locator('[data-confirm-media]').click();expect(p.locator('#postImagePreview')).to_contain_text('已上传 1/6')
 with p.expect_response(lambda r:r.request.method=='DELETE' and '/api/media/' in r.url) as removed:p.locator('[data-discard-media]').click()
 assert removed.value.ok,removed.value.status
 image.set_input_files(file);p.locator('[data-confirm-media]').click();expect(p.locator('#postImagePreview')).to_contain_text('已上传 1/6')
 with p.expect_response(lambda r:r.request.method=='POST' and urlsplit(r.url).path=='/api/posts') as created:submit.click()
 resp=created.value;assert resp.status==201,(resp.status,resp.text());post=resp.json()['id'];expect(p.locator('.detail-title')).to_have_text(title)
 assert writes.count(('POST','/api/posts'))==1 and writes.count(('POST','/api/media'))==3,writes
 assert p.evaluate("localStorage.getItem('value_publish_draft_v1')") is None
 guest=b.new_context(viewport={'width':1180,'height':820},locale='en-US',reduced_motion='reduce')
 r=guest.request.get(url+'/api/posts/'+post);assert r.ok;r=r.json();assert r['ask'] is None and r['evidence']['description']==unicodedata.normalize('NFKC',facts) and len(r['imageUrls'])==1,(r['ask'],r['evidence'],r['imageUrls'])
 img=guest.request.get(url+r['imageUrls'][0]);assert img.ok and img.body()==png
 v=guest.new_page();v.goto(url+'/?lang=en#publish');expect(v.locator('.creator-studio')).to_contain_text('Go beyond');expect(v.locator('#title')).to_have_value('')
 v.locator('[data-studio-field=limits]').click();expect(v.locator('[name=evidenceLimits]')).to_be_focused();assert v.evaluate('document.documentElement.scrollWidth<=innerWidth');assert not errors,errors
 print('PASS studio 320px Chinese and 1180px English, three categories, private rehearsal, immediate reload, local media and deletion, exactly one verified public blind listing from independent visitor')
 guest.close();c.close();b.close()
