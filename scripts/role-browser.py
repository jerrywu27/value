"""Disposable Worker with two isolated visitors. No external recipients or writes."""
import os,sys
from urllib.parse import urlsplit
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

origin=sys.argv[1].rstrip('/')
assert urlsplit(origin).hostname=='127.0.0.1'
images=os.getenv('WORTHER_QA_DIR')
errors=[]

def visitor(browser,width,lang):
    ctx=browser.new_context(viewport={'width':width,'height':810},locale=lang,reduced_motion='reduce')
    ctx.add_init_script("""Object.defineProperty(navigator,'share',
      {configurable:true,value:async d=>window.shared=d})""")
    page=ctx.new_page()
    page.set_default_timeout(10000)
    page.on('pageerror',lambda error:errors.append(str(error)))
    hits=[]
    def gate(route):
        req=route.request
        if (req.method!='GET' or urlsplit(req.url).hostname!='127.0.0.1'
            or 'duo=' in req.url or 'duo=' in req.headers.get('referer','')):
            errors.append((req.method,req.url))
            return route.abort()
        hits.append(req.url)
        route.continue_()
    ctx.route('**/*',gate)
    return page,hits

def fits(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),page.url

def pick(page,choices):
    for pos in choices:
        expect(page.locator('.quiz-cover,.quiz-duo')).to_have_count(0)
        fits(page)
        page.locator('.quiz-answer').nth(pos).press('Enter')
    fits(page)

def send(page,cls='quiz-send'):
    page.evaluate('delete window.shared')
    page.locator('.'+cls).click()
    data=page.evaluate('window.shared')
    assert set(data)=={'title','url'}
    return data['url']

with sync_playwright() as driver:
    browser=driver.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
       args=['--no-sandbox','--disable-dev-shm-usage'])
    for width,lang in [(320,'zh-CN'),(390,'en'),(1180,'zh-CN')]:
        a,requests=visitor(browser,width,lang)
        home=origin+'/?lang='+lang
        blank=origin+'/life/quiz/pals?lang='+lang
        a.goto(home+'#home')
        entry=a.locator('.role-pals')
        expect(entry).to_be_visible()
        # The real or editorial choice leads now; both quizzes remain direct links.
        assert a.locator('.worth-lead').bounding_box()['y']<entry.bounding_box()['y']<810
        assert not a.locator('.role-extra[open]').count()
        fits(a)
        entry.click()
        expect(a.locator('.quiz-answer')).to_have_count(4)
        first=a.locator('h1').inner_text()
        pick(a,[1])
        a.locator('.quiz-foot button').click()
        expect(a.locator('h1')).to_have_text(first)
        # Three votes for otter and three for rabbit. No automatic winner.
        pick(a,[0,2,1,2,0,1])
        expect(a.locator('.quiz-answer')).to_have_count(2)
        a.locator('.quiz-foot button').click()
        pick(a,[1,0])
        expect(a.locator('.quiz-cover img')).to_have_attribute('src','/role-art/otter.svg')
        expect(a.locator('.quiz-evidence')).to_have_count(3)
        expect(a.locator('.quiz-other')).to_have_count(1)
        expect(a.locator('.quiz-gift')).to_contain_text('问两遍' if lang=='zh-CN' else 'check twice')
        a.locator('.quiz-counts summary').click()
        expect(a.locator('.quiz-counts li')).to_have_count(6)
        assert a.evaluate("Object.keys(localStorage).every(k=>!k.startsWith('worther_role'))")
        invite=send(a)
        assert invite==blank+'#duo=pals.otter'
        assert send(a,'quiz-blank')==blank
        a.locator('.quiz-stash button').first.click()
        assert a.evaluate("Object.keys(JSON.parse(localStorage.getItem('worther_role_1_pals'))).sort()")==['role','saved']
        f,hits=visitor(browser,width,lang)
        f.goto(invite)
        expect(f.locator('.quiz-invite')).to_be_visible()
        assert f.locator('[data-switch-lang]').get_attribute('href').endswith('#duo=pals.otter')
        assert not any('/otter.' in p for p in hits)
        pick(f,[3,1,2,0,1,0])
        expect(f.locator('.quiz-duo h2')).to_have_text('有退路的冒险家' if lang=='zh-CN' else 'The safe detour')
        assert f.evaluate('localStorage.length===0')
        back=send(f)
        assert back==blank+'#duo=pals.fox'
        f.locator('.quiz-image').click()
        download=f.locator('.quiz-preview a')
        expect(download).to_be_visible()
        with f.expect_download() as event:
            download.click()
        assert event.value.suggested_filename=='Worther-fox.png'
        if images:
            event.value.save_as(str(Path(images)/('role-'+lang+'-fox.png')))
        assert not any('/api/' in p for p in hits)
        fits(f)
        a.goto(back)
        expect(a.locator('.quiz-duo')).to_have_count(0)
        a.locator('.quiz-scene > button').click()
        expect(a.locator('.quiz-duo h2')).to_have_text(f.locator('.quiz-duo h2').inner_text())
        expect(a.locator('.quiz-evidence')).to_have_count(0)
        assert send(a)==invite
        # Saved role deliberately carries no reconstructed answers. It can still be useful.
        a.locator('[data-s="queue"]').click()
        a.locator('[data-v="20"]').click()
        expect(a.locator('.pocket-slip blockquote')).to_contain_text('20')
        expect(a.locator('.pocket-onward a')).to_contain_text('40 minutes' if lang=='en' else '40 分钟')
        expect(a.locator('.pocket-onward small')).to_contain_text('Your limit stays here' if lang=='en' else '不带你的上限')
        assert a.locator('.pocket-onward>a').get_attribute('href')=='/life/choose/queue?lang='+lang
        a.locator('[data-switch-lang]').click()
        expect(a.locator('.pocket-slip blockquote')).to_contain_text('20')
        expect(a.locator('.quiz-evidence')).to_have_count(0)
        a.locator('[data-switch-lang]').click()
        a.goto(home+'#space')
        shelf=a.locator('.quiz-saved')
        expect(shelf.locator('img')).to_have_count(0)
        shelf.locator('summary').click()
        expect(shelf.locator('img')).to_have_attribute('src','/role-art/otter.svg')
        fits(a)
        a.once('dialog',lambda dialog:dialog.accept())
        shelf.locator('button').click()
        expect(shelf).to_have_count(0)
        f.evaluate("""()=>{
          delete navigator.share;
          Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('disabled')}}});
        }""")
        f.locator('[data-s="sunrise"]').click();f.locator('[data-v="10"]').click()
        expect(f.locator('.pocket-onward>a')).to_have_attribute('href','/life/choose/sunrise?lang='+lang)
        expect(f.locator('.pocket-onward>a')).to_contain_text('two hours' if lang=='en' else '两小时')
        expect(f.locator('.pocket-onward small')).to_contain_text('Your limit stays here' if lang=='en' else '不带你的上限')
        f.locator('.pocket-slip button').click()
        expect(f.locator('.pocket-status textarea')).to_have_value(f.locator('.pocket-slip blockquote').inner_text())
        f.locator('.quiz-send').click()
        expect(f.locator('.quiz-status input')).to_have_value(back)
        f.locator('.quiz-blank').click()
        expect(f.locator('.quiz-status input')).to_have_value(blank)
        f.goto(blank+'#duo=joy.fox')
        expect(f.locator('.quiz-answer,.quiz-pocket,.quiz-cover')).to_have_count(0)
        assert f.locator('[data-switch-lang]').get_attribute('href') is None
        a.context.close()
        f.context.close()
    blocked,_=visitor(browser,320,'zh-CN')
    blocked.context.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}})")
    blocked.goto(origin+'/life/quiz/joy?lang=zh-CN')
    pick(blocked,[0,2,1,3,3,2])
    expect(blocked.locator('h1')).to_have_text('时间买手')
    blocked.locator('.quiz-stash button').first.click()
    expect(blocked.locator('.quiz-stash')).to_contain_text('无法保存')
    assert send(blocked).endswith('#duo=joy.clock')
    blocked.evaluate("""()=>{
      Object.defineProperty(navigator,'share',{value:async()=>{throw new DOMException('cancel','AbortError')}});
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{window.copied=true}}});
    }""")
    blocked.locator('.quiz-send').click()
    assert not blocked.evaluate('window.copied')
    assert not errors,errors
    browser.close()
print('PASS quiz discovery, deliberate tie-break, role-only reciprocal comparison, PNG, expiry-safe shelf, manual share, blocked storage and no writes')
