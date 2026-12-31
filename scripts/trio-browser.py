"""Two independent players and a fresh recipient on the disposable sandbox."""
import os
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1].rstrip('/')
assert urlsplit(base).hostname == '127.0.0.1'
screens = os.getenv('WORTHER_QA_DIR')
errors = []


def player(browser, width, lang):
    ctx = browser.new_context(viewport={'width':width, 'height':844}, locale=lang,
                              reduced_motion='reduce')
    ctx.add_init_script("""Object.defineProperty(navigator,'share',
      {configurable:true,value:async data=>(window.sent=data)})""")
    p = ctx.new_page()
    p.set_default_timeout(8000)
    p.on('pageerror', lambda e:errors.append(str(e)))
    hits = []

    def gate(route):
        req = route.request
        if (req.method not in ('GET', 'HEAD', 'OPTIONS') or urlsplit(req.url).hostname != '127.0.0.1'
            or 'with=' in req.url or 'with=' in req.headers.get('referer', '')):
            errors.append((req.method, req.url))
            return route.abort()
        hits.append(req.url)
        route.continue_()

    ctx.route('**/*', gate)
    return p, hits


def fits(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url


def pick(page, answers):
    for n, bit in enumerate(answers):
        expect(page.locator('.tr-play')).to_have_attribute('data-step', str(n+1))
        expect(page.locator('table, .tr-send, .tr-talk')).to_have_count(0)
        fits(page)
        page.locator('.tr-pick').nth(int(bit)).press('Enter')
    expect(page.locator('.tr-result table')).to_have_count(3)
    fits(page)


def send(page):
    page.evaluate('delete window.sent')
    page.locator('.tr-share summary').click()
    assert page.evaluate('window.sent||null') is None
    page.locator('.tr-send').click()
    data=page.evaluate('window.sent')
    assert set(data)=={'title','url'}
    return data['url']


with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
                         args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,lang in [(320,'zh-CN'),(390,'en'),(1180,'zh-CN')]:
        a, reads=player(b,w,lang)
        origin=base+'/?lang='+lang
        plain=base+'/life/trio/trip?lang='+lang
        a.goto(origin+'#home')
        if a.locator('.role-extra').count():
            a.locator('.role-extra > summary').click()
        a.locator('.tr-entry').click()
        expect(a.locator('.tr-play')).to_be_visible()
        a.locator('.tr-more a[href*="/trio/trip?"]').click()
        assert a.url==plain
        # Undo restores the exact previous question.
        a.locator('.tr-pick').first.click()
        a.locator('.tr-foot button').click()
        pick(a,'000111')
        assert a.evaluate("Object.keys(localStorage).every(k=>!k.startsWith('worther_trio'))")
        invite=send(a)
        assert invite==plain+'#with=trip.000111'
        a.locator('.tr-scan').click()
        expect(a.locator('canvas')).to_be_visible()
        fits(a)
        if screens:
            a.locator('canvas').screenshot(path=str(Path(screens)/('pairqr'+str(w)+'.png')))
        a.locator('.tr-scan').click()
        expect(a.locator('canvas')).to_have_count(0)
        a.locator('.tr-card').click()
        download=a.locator('.tr-preview a[download]')
        expect(download).to_be_visible()
        fits(a)
        with a.expect_download() as event:
            download.click()
        assert event.value.suggested_filename=='Worther-trip.png'
        if screens:
            event.value.save_as(str(Path(screens)/('trio-'+lang+'.png')))
        a.locator('.tr-card').click()
        expect(download).to_have_count(0)
        a.locator('.tr-tools button').first.click()
        expect(a.locator('.tr-tools button').first).to_be_disabled()

        f,hits=player(b,w,lang)
        f.goto(invite)
        expect(f.locator('.tr-resume')).to_have_count(0)
        assert f.locator('[data-choice-lang]').get_attribute('href').endswith('#with=trip.000111')
        pick(f,'010111')
        expect(f.locator('h1')).to_contain_text('5')
        expect(f.locator('.tr-different')).to_have_count(1)
        expect(f.locator('.tr-talk img')).to_have_attribute('src','/choice-art/coast.svg')
        assert f.evaluate('localStorage.length===0')
        assert all('/api/' not in x for x in hits)
        reply=send(f)
        assert reply==plain+'#with=trip.010111'
        f.locator('.tr-blank').click()
        assert f.evaluate('window.sent.url')==plain
        f.locator('.tr-share summary').click()
        f.locator('.tr-scan').click()
        expect(f.locator('canvas')).to_be_visible()
        if screens:
            f.locator('canvas').screenshot(path=str(Path(screens)/('backqr'+str(w)+'.png')))
        f.locator('.tr-share summary').click()
        assert all('with=' not in x for x in f.locator('.tr-related a,.tr-more a').evaluate_all('els=>els.map(a=>a.href)'))

        a.goto(reply)
        expect(a.locator('.tr-resume')).to_be_visible()
        expect(a.locator('table')).to_have_count(0)
        a.locator('.tr-resume').click()
        expect(a.locator('h1')).to_contain_text('5')
        assert a.evaluate("!JSON.stringify(localStorage).includes('010111')")
        assert send(a)==invite
        a.goto(origin+'#space')
        shelf=a.locator('.tr-saved')
        expect(shelf.locator('details')).to_have_count(0)
        shelf.locator(':scope > summary').click()
        shelf.locator('details summary').click()
        expect(shelf.locator('details p')).to_have_count(3)
        fits(a)
        a.once('dialog',lambda d:d.accept())
        shelf.locator('button').click()
        expect(shelf).to_have_count(0)
        a.goto(reply)
        expect(a.locator('.tr-resume')).to_have_count(0)
        a.goto(plain+'#with=home.010101')
        expect(a.locator('[data-choice-lang]')).to_be_hidden()
        assert a.locator('[data-choice-lang]').get_attribute('href') is None
        expect(a.locator('.tr-pick')).to_have_count(0)

        f.evaluate("""()=>{
          delete window.sent;
          Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new DOMException('cancel','AbortError')}});
          Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{window.copied=true;throw Error('disabled')}}});
        }""")
        f.locator('.tr-blank').click()
        assert not f.evaluate('window.copied')
        f.evaluate('delete navigator.share')
        f.locator('.tr-blank').click()
        expect(f.locator('.tr-info input')).to_have_value(plain)
        f.locator('.tr-share summary').click()
        f.locator('.tr-send').click()
        expect(f.locator('.tr-info input')).to_have_value(reply)
        # A shared result can lead to a public question, but never autofills or submits a player's answers.
        f.locator('.tr-related a[href$="#ask"]').click()
        f.locator('[data-guide-starter]').click()
        expect(f.locator('[data-ask-box] select').first).to_have_value('roam')
        assert 'with=' not in f.url and 'guide=coast' in f.url
        f.context.close()
        a.context.close()

    blocked,hits=player(b,320,'zh-CN')
    blocked.context.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}})")
    blocked.goto(base+'/life/trio/meal?lang=zh-CN')
    pick(blocked,'011010')
    blocked.locator('.tr-tools button').first.click()
    expect(blocked.locator('.tr-tools + .tr-info')).to_contain_text('无法保存')
    assert send(blocked).endswith('#with=meal.011010')
    assert not errors,errors
    b.close()
print('PASS two-way trios, opt-in saving and removal, independent onward link, blocked storage, QR, keyboard and no writes')
