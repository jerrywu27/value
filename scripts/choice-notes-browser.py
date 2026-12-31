"""Private choice to real follow-up on a disposable local Worker only."""
import json
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base, question, note, price = sys.argv[1:]
base = base.rstrip('/')
assert urlsplit(base).hostname == '127.0.0.1'
key = 'worther_choice_notes_v1'


def records(page):
    return page.evaluate('(key)=>JSON.parse(localStorage.getItem(key)||"[]")', key)


def capture(page, name):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), name
    if os.getenv('WORTHER_QA_DIR'):
        page.screenshot(path=os.path.join(os.environ['WORTHER_QA_DIR'], name+'.png'))


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
                                 args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width, lang in [(320, 'zh-CN'), (390, 'zh-CN'), (1180, 'en')]:
        ctx = browser.new_context(viewport={'width':width,'height':860},locale=lang,reduced_motion='reduce')
        p = ctx.new_page()
        p.set_default_timeout(7500)
        errors, writes, paths = [], [], []
        p.on('pageerror',lambda e:errors.append(str(e)))
        secret = 'private-words-11982'
        def gate(route):
            req = route.request
            paths.append(req.url)
            if req.method not in ('HEAD','GET','OPTIONS') or secret in req.url+(req.post_data or ''):
                writes.append(req.url)
                route.abort()
            else:
                route.continue_()
        ctx.route('**/*',gate)
        url = base+'/?lang='+lang+'#home'
        guide = 'one-painting' if width==390 else 'tent-fit'
        p.goto(base+'/life/check/'+guide+'?lang='+lang)
        card = p.locator('[data-choice-note=guide]')
        first = p.locator('[data-branch]').nth(1)
        first.locator('summary').click()
        first.locator('[data-note-pick]').focus()
        p.keyboard.press('Enter')
        expect(card.locator('[data-note-field=focus] [aria-pressed=true]')).to_have_count(1)
        card.locator('[data-note-save]').click()
        assert not records(p)
        card.locator('[data-pick=no]').click()
        capture(p,'first-'+str(width))
        card.locator('[data-note-save]').click()
        expect(card.locator('[data-note-review]')).to_be_visible()
        assert records(p)[0]['focus']==('details' if width==390 else 'bags')
        p.evaluate('Object.defineProperty(navigator,"share",{value:async d=>window.shared=d})')
        p.locator('[data-share]').click()
        assert p.evaluate('window.shared.url')==base+'/life/check/'+guide+'?lang='+lang
        p.goto(url)
        shelf=p.locator('[data-note-shelf]')
        shelf.locator(':scope > summary').click()
        entry=shelf.locator('[data-note-entry=guide]')
        entry.locator('summary').click()
        entry.locator('[data-note-review]').click()
        entry.locator('[data-pick=again]').click()
        entry.locator('[data-pick=other]').click()
        entry.locator('[data-note-save]').click()
        expect(entry.locator('.cn-verdict')).to_contain_text('改了主意' if lang=='zh-CN' else 'changed your mind')
        capture(p,'outcome-'+str(width))
        entry.locator('a[href$="#write"]').click()
        form = p.locator('[data-compose] form')
        expect(form.locator('[data-note-starter]')).to_be_visible()
        expect(form.locator('select').first).to_have_value('open-roam')
        expect(form.locator('textarea').first).to_have_value('')
        assert 'guide='+guide in p.url and 'again' not in p.url and 'other' not in p.url
        form.locator('textarea').first.fill(secret)
        form.locator('[data-note-starter]+button').click()
        tag = 'culture' if width==390 else 'outdoors'
        expect(form.locator('[data-choice-code='+tag+']')).to_have_attribute('aria-pressed','true')
        expect(form.locator('textarea').first).to_have_value(secret)
        assert not form.locator('input[type=checkbox]').last.is_checked()
        p.goto(url)
        for kind,ident in [('question',question),('note',note),('price',price)]:
            if kind=='price':
                p.goto(url+'?view=price&ref='+ident)
                expect(p.locator('[data-reference-lead]')).to_be_visible()
                expect(shelf).to_have_count(0)
            else:
                p.locator('[data-worth-filter='+kind+']').click()
                p.locator('[data-worth-choose="'+ident+'"]').click()
                p.locator('.worth-scratch summary').click()
                p.locator('[data-worth-thought]').fill(secret)
            p.locator('[data-worth-turn]').click()
            if kind=='price':
                p.locator('[data-local-quote]').fill('54892.32')
                p.locator('[data-value-condition]').fill(secret)
            c=p.locator('[data-choice-note='+kind+']')
            c.locator('summary').click()
            c.locator('[data-pick=time]').click()
            c.locator('[data-pick=maybe]').click()
            c.locator('[data-note-save]').click()
            expect(c.locator('[data-note-review]')).to_be_visible()
            assert records(p)[0]['id']==ident
        saved = json.dumps(records(p),ensure_ascii=False)
        assert len(records(p))==4 and all(s not in saved for s in [secret,'54892','合成','筷子','8391'])
        # Direct links work even when the original is no longer in the short feed.
        for kind, ident in [('question',question),('note',note)]:
            p.goto(base+'/life/n/'+ident+'?lang='+lang)
            if kind=='question':
                expect(p.locator('[data-choice-note]')).to_have_count(0)
                p.locator('[data-question-discuss]').click()
            check=p.locator('[data-detail] [data-choice-note='+kind+']')
            check.locator('summary').click()
            expect(check.locator('[data-note-review]')).to_be_visible()
            capture(p,'source-'+kind+str(width))
        before=len(paths)
        p.goto(url)
        shelf.locator(':scope > summary').click()
        assert not any('/api/life/notes/'+question in path for path in paths[before:])
        q=shelf.locator('[data-note-entry=question]')
        q.locator('summary').click()
        p.route('**/api/life/notes/'+question,lambda r:r.fulfill(status=404,json={}))
        q.locator('button').first.click()
        expect(q).to_contain_text('已不可用' if lang=='zh-CN' else 'unavailable')
        assert '汤' not in q.inner_text()
        q.locator('[data-note-review]').click()
        q.locator('[data-pick=passed]').click()
        q.locator('[data-pick=unsure]').click()
        q.locator('[data-note-save]').click()
        expect(q.locator('a[href$="#write"]')).to_have_count(0)
        q.locator('[data-note-remove]').click()
        q.locator('.cn-status button').first.click()
        assert len(records(p))==3
        shelf.locator('[data-note-clear]').click()
        shelf.locator(':scope > .cn-body > .cn-action').click()
        expect(shelf).to_be_hidden()
        assert not records(p) and not writes and not errors,(writes,errors)
        # Empty real feed, including a preset-only catalogue. Send the question,
        # never the sender's answers. A recipient starts afresh.
        p.route('**/api/life/circles',lambda r:r.fulfill(json={'items':[]}))
        p.route('**/api/life/feed?scope=standalone',lambda r:r.fulfill(json={'items':[]}))
        p.route('**/api/topics?lens=all',lambda r:r.fulfill(json={'lens':'all','lanes':{'pending':[
            {'title':'【示例】摄影','state':'pending','id':'sample','bidCount':0,'category':'技能服务'}]}}))
        p.reload()
        trial=p.locator('[data-queue-choice]')
        expect(trial).to_have_attribute('data-step','before')
        p.locator('.role-extra > summary').click()
        expect(p.locator('[data-worth-choose=sample]')).to_have_count(0)
        # The homepage rotates by Shanghai date. Exercise today's pick first,
        # then select the original queue case explicitly for the food handoff.
        assert trial.get_attribute('data-prompt') in ['queue','coast','sweater','sunrise','flowers','mystery','camera','live','lamp','pot','detour','clay']
        for _ in range(12):
            if trial.get_attribute('data-prompt')=='queue':
                break
            trial.locator('.wq-skip').click()
        expect(trial).to_have_attribute('data-prompt','queue')
        trial.locator('.wq-option').last.click()
        trial.locator('.wq-option').first.click()
        capture(p,'queue-'+str(width))
        expect(trial).to_have_attribute('data-step','compare')
        p.evaluate('Object.defineProperty(navigator,"share",{value:async d=>window.shared=d})')
        trial.locator('.wq-option').click()
        invite=p.evaluate('window.shared')
        assert invite['url']==base+'/life/choose/queue?lang='+lang and set(invite)=={'title','url'}
        p.goto(invite['url'])
        expect(trial).to_have_attribute('data-step','before')
        expect(p.locator('[data-note-shelf]')).to_have_count(0)
        for _ in range(2):
            trial.locator('.wq-option').first.click()
        expect(trial.locator('.wq-title')).to_contain_text('没改主意' if lang=='zh-CN' else 'Same choice')
        trial.locator('a[href$="#ask"]').click()
        p.locator('[data-guide-starter]').click()
        expect(p.locator('[data-ask-box] select').first).to_have_value('eat')
        assert not p.locator('[data-ask-box] input[type=checkbox]').last.is_checked()
        p.goto(invite['url'])
        for _ in range(2):
            trial.locator('.wq-option').last.click()
        trial.locator('a[href$="#write"]').click()
        expect(form.locator('select').first).to_have_value('open-eat')
        expect(form.locator('textarea').first).to_have_value('')
        assert not records(p) and not writes and not errors,(writes,errors)
        ctx.close()
    p=browser.new_page()
    p.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('denied')}})")
    p.goto(base+'/life/check/secondhand-phone')
    p.locator('[data-choice-note] summary').click()
    p.locator('[data-pick=parts]').click()
    p.locator('[data-pick=yes]').click()
    p.locator('[data-note-save]').click()
    expect(p.locator('.cn-status')).to_contain_text('未能保存')
    expect(p.locator('[data-copy]')).to_be_visible()
    browser.close()
print('PASS private choice notes, outcomes, unfilled field notes, clean sharing, no writes, removed sources and blocked storage')
