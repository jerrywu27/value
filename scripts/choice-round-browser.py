"""Read-only, disposable local journeys. No share sheet or remote recipients."""
import os
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1].rstrip('/')
assert urlsplit(base).hostname == '127.0.0.1'
screens = os.getenv('WORTHER_QA_DIR')
prompts = ['queue','coast','sweater','sunrise','flowers','mystery','camera','live','lamp','pot','detour','clay']


def capture(p, label):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), label
    if screens:
        p.screenshot(path=str(Path(screens) / (label + '.png')))


def make_context(browser, width, lang):
    ctx = browser.new_context(viewport={'width': width, 'height': 844}, locale=lang, reduced_motion='reduce')
    ctx.add_init_script("""Object.defineProperty(navigator,'share',{configurable:true,value:async d=>{window.shareData=d}})""")
    p = ctx.new_page()
    p.set_default_timeout(9000)
    requests, errors = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))

    def guard(route):
        req = route.request
        if req.method not in ['GET','OPTIONS','HEAD'] or urlsplit(req.url).hostname != '127.0.0.1':
            errors.append((req.method,req.url))
            route.abort()
        else:
            requests.append(req.url)
            route.continue_()
    ctx.route('**/*',guard)
    return ctx, p, requests, errors


def play(p, a, b):
    p.locator('.wq-option').nth(a).press('Enter')
    expect(p.locator('.wq-previous')).to_be_visible()
    expect(p.locator('.wq-table')).to_have_count(0)
    p.locator('.wq-option').nth(b).click()
    expect(p.locator('.wq-table')).to_be_visible()


with sync_playwright() as pw, TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
                                 args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,lang in [(320,'zh-CN'),(390,'en'),(1180,'zh-CN')]:
        ctx,p,requests,errors = make_context(browser,width,lang)
        def url(prompt):
            return base+'/life/choose/'+prompt+'?lang='+lang
        start=url('queue')
        nojs=browser.new_page(java_script_enabled=False,viewport={'width':width,'height':844})
        nojs.goto(start+'#pair=queue.10')
        expect(nojs.locator('h1')).to_be_visible()
        expect(nojs.locator('meta[property="og:title"]')).to_have_attribute('content',nojs.locator('h1').inner_text())
        assert 'pair=' not in nojs.content()
        nojs.close()
        p.goto(base+'/?lang='+lang+'&choice=queue#home')
        expect(p.locator('.wq-option')).to_have_count(2)
        p.goto(start)
        p.evaluate("""Object.defineProperty(navigator,'canShare',{value:d=>d.files?.[0]?.type==='image/png'})""")
        for prompt in prompts:
            trial=p.locator('[data-queue-choice]')
            expect(trial).to_have_attribute('data-prompt',prompt)
            expect(trial).to_have_attribute('data-step','before')
            assert p.url==url(prompt)
            p.locator('.wq-send').click()
            assert p.evaluate('window.shareData.url')==url(prompt)
            p.evaluate('delete window.shareData')
            p.wait_for_function("document.querySelector('.wq-art')?.naturalWidth>0")
            capture(p,prompt+str(width))
            assert p.locator('.wq-actions').evaluate('n=>n.getBoundingClientRect().bottom<=innerHeight')
            play(p,1,0)
            p.locator('.wq-print').click()
            download_link=p.locator('.wq-preview a[download]')
            with p.expect_download() as wait:
                download_link.click()
            dest=Path(screens or tmp) / ('postcard-'+lang+'-'+prompt+'.png')
            wait.value.save_as(str(dest))
            with Image.open(dest) as img:
                assert img.size==(1080,1440) and img.format=='PNG'
            p.locator('.wq-share-image').click()
            assert p.evaluate('Object.keys(shareData)')==['files']
            assert p.evaluate('shareData.files[0].name')=='Worther-'+prompt+'.png'
            assert p.evaluate('shareData.files[0].size')==dest.stat().st_size
            p.evaluate('delete window.shareData')
            p.locator('.wq-preview .wq-quiet').click()
            p.locator('.wq-skip').click()
        expect(p.locator('.wq-art')).to_be_visible()
        assert p.url==start
        play(p,0,1)
        p.locator('.wq-pair').click()
        assert p.evaluate('window.shareData||null') is None
        p.locator('.wq-confirm').click()
        sent=p.evaluate('window.shareData')
        assert set(sent)=={'title','url'} and sent['url']==start+'#pair=queue.01'
        assert not any('pair=' in u for u in requests)
        friend,f,reads,faults=make_context(browser,width,lang)
        f.goto(sent['url'])
        expect(f.locator('.wq-table')).to_have_count(0)
        expect(f.locator('[data-note-shelf]')).to_have_count(0)
        assert f.locator('[data-choice-lang]').get_attribute('href').endswith('#pair=queue.01')
        f.locator('.wq-send').click()
        assert f.evaluate('window.shareData.url')==start
        play(f,0,0)
        expect(f.locator('.wq-table tbody td')).to_have_count(4)
        expect(f.locator('.wq-title')).to_contain_text('One match' if lang=='en' else '有一次')
        capture(f,'paired'+str(width))
        f.evaluate("""Object.defineProperty(navigator,'canShare',{value:()=>false})""")
        f.locator('.wq-print').click()
        expect(f.locator('.wq-preview img')).to_be_visible()
        expect(f.locator('.wq-share-image')).to_have_count(0)
        f.locator('.wq-preview .wq-quiet').click()
        f.locator('.wq-send').click()
        assert f.evaluate('window.shareData.url')==start
        f.locator('.wq-pair').click()
        f.locator('.wq-confirm').click()
        assert f.evaluate('window.shareData.url')==start+'#pair=queue.00'
        assert not any('pair=' in u or '/api/me/' in u for u in reads)
        f.locator('.wq-skip').click()
        assert f.url==url('coast')
        assert 'pair=' not in f.locator('[data-choice-lang]').get_attribute('href')
        play(f,0,0)
        expect(f.locator('tbody td')).to_have_count(2)
        f.locator('#brand-home').click()
        expect(f.locator('[data-worth-filter=all]')).to_be_visible()
        assert 'choice=' not in f.url and 'pair=' not in f.url
        p.goto(url('coast')+'#pair=queue.00')
        expect(p.locator('.worth-return-home')).to_be_visible()
        expect(p.locator('.wq-option')).to_have_count(0)
        expect(p.locator('[data-choice-lang]')).to_be_hidden()
        assert p.locator('[data-choice-lang]').get_attribute('href') is None
        p.goto(url('sweater'))
        p.evaluate("""delete navigator.share;Object.defineProperty(navigator,'clipboard',{value:{writeText:async ()=>{throw Error('denied')}}})""")
        play(p,1,1)
        p.locator('.wq-send').click()
        expect(p.locator('.wq-message input')).to_have_value(url('sweater'))
        assert not errors and not faults,(errors,faults)
        friend.close()
        ctx.close()
    browser.close()
print('PASS twelve editorial choices, clean and paired shares, independent forwarding, postcards, keyboard and no mutations')
