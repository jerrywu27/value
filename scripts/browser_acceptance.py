import sys, base64, os
from playwright.sync_api import sync_playwright, expect
url = sys.argv[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'), args=['--no-sandbox','--disable-dev-shm-usage'])
    errors=[]; failures=[]
    def monitor(page):
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('response', lambda r: failures.append((r.status,r.url)) if r.status>=500 else None)
    desktop = browser.new_context(viewport={'width':1366,'height':768},locale='zh-CN')
    p=desktop.new_page();monitor(p);p.goto(url,wait_until='domcontentloaded');expect(p.locator('nav [data-page="publish"]')).to_be_visible()
    p.locator('nav [data-page="publish"]').click();expect(p.locator('#postForm')).to_be_visible()
    p.locator('#title').fill('浏览器验收合成物品');p.locator('#ask').fill('88.88');p.locator('#category').select_option(label='闲置好物')
    png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aLuoAAAAASUVORK5CYII=')
    p.locator('#postImage').set_input_files({'name':'synthetic.png','mimeType':'image/png','buffer':png});expect(p.locator('#postImagePreview')).to_contain_text('已上传 1/6')
    with p.expect_response(lambda r:r.url.endswith('/api/posts') and r.request.method=='POST') as resp:
        p.locator('#postForm button[type=submit]').click()
    assert resp.value.status==201,resp.value.text();created=resp.value.json()['id'];expect(p.locator('.detail-title')).to_have_text('浏览器验收合成物品');expect(p.locator('[data-gallery-main]')).to_be_visible();p.wait_for_function("document.querySelector('[data-gallery-main]').naturalWidth > 0")
    assert p.locator('#bidForm').count()==0
    print('BROWSER desktop: publish image, redirect detail, own-estimate blocked')
    mobile=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='en-US')
    m=mobile.new_page();monitor(m);m.goto(url+'share/'+created+'?lang=en',wait_until='domcontentloaded');expect(m.locator('.detail-title')).to_have_text('浏览器验收合成物品');assert m.locator('html').get_attribute('lang')=='en';expect(m.locator('#bidForm')).to_be_visible()
    m.locator('#bidAmount').fill('90.50')
    with m.expect_response(lambda r:r.url.endswith('/bids') and r.request.method=='POST') as bid:
        m.locator('#bidForm button[type=submit]').click()
    assert bid.value.status==201,bid.value.text();expect(m.locator('#bidForm')).to_have_count(0)
    assert m.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 2'), 'horizontal overflow'
    print('BROWSER mobile: English share route, estimate submitted, no horizontal overflow')
    p.locator('nav [data-page="discover"]').click();expect(p.locator('#search')).to_be_visible();p.keyboard.press('/');expect(p.locator('#search')).to_be_focused();p.locator('#search').fill('浏览器验收合成物品');expect(p.get_by_text('浏览器验收合成物品',exact=True).first).to_be_visible();p.keyboard.press('Escape');expect(p.locator('#search')).to_have_value('');print('BROWSER desktop: discovery keyboard and search')
    assert not errors,errors
    assert not failures,failures
    print('BROWSER console: no unhandled errors or HTTP 5xx')
    browser.close()
