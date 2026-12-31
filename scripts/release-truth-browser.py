"""Participation contracts on disposable loopback Workers. Never use a live environment.
'limited' is the production entry point with a migrated local D1 and writes deliberately closed.
'open' is the real local D1/R2 application; only transient failures and a release transition are simulated.
"""
import base64
import json
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base, mode = sys.argv[1].rstrip('/'), sys.argv[2]
assert urlsplit(base).hostname == '127.0.0.1' and mode in ('limited', 'open')
origin = urlsplit(base).netloc
PREFIX = 'worther:life:tab-draft:v1:'
MINE = 'QA private first question 7349'
DETAIL = 'Synthetic words for a private draft, not a public contribution.'
TIP = 'Synthetic private tip 9273'

def snapshots(p):
    return p.evaluate("""prefix => Object.fromEntries(Object.entries(sessionStorage).filter(([k])=>k.startsWith(prefix)))""", PREFIX)

def draft_tools(f):
    box=f.locator('details.local-text-draft')
    if not box.evaluate('e => e.open'):
        box.locator('summary').click()
    return box

def check_form(p, path, expected):
    if p.url==base+path:p.reload(wait_until='domcontentloaded')
    else:p.goto(base+path,wait_until='domcontentloaded')
    f=p.locator('form.draft')
    expect(f).to_be_visible()
    expect(f.locator('[data-participation-state]')).to_have_attribute('data-participation-state',expected)
    submit=f.locator('button[type=submit], button:not([type])').last
    (expect(submit).to_be_enabled if expected=='open' else expect(submit).to_be_disabled)()
    return f,submit

def state(f):
    return f.locator('[data-participation-state]')

def title(f):
    return f.locator('input[maxlength="54"]').first

def consent(f):
    return f.locator('input[required][type=checkbox]').last

def expect_no_draft_transmit(seen):
    assert not any(MINE in u+body or DETAIL in u+body or TIP in u+body for method,u,body in seen), 'private draft was sent'

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
    expect.set_options(timeout=15000)
    def setup(width,lang,ip):
        c=br.new_context(viewport={'width':width,'height':844},locale=lang,reduced_motion='reduce',extra_http_headers={'CF-Connecting-IP':ip})
        p=c.new_page();seen=[];errors=[];foreign=[]
        def local_only(r):
            if urlsplit(r.request.url).netloc!=origin:
                foreign.append(r.request.url);r.abort();return
            r.continue_()
        c.route('**/*',local_only)
        p.on('request',lambda req:seen.append((req.method,req.url,req.post_data or '')))
        p.on('pageerror',lambda err:errors.append(str(err)))
        return c,p,seen,errors,foreign
    actual=br.new_context().request.get(base+'/api/readiness').json()
    if mode=='limited':
        assert actual['releaseMode']=='catalog' and actual['sandbox'] is False,actual
        for w,lang in [(320,'zh-CN'),(1180,'en')]:
            c,p,seen,errs,foreign=setup(w,lang,'192.0.2.198')
            for dest in ('#publish','#invite=legacy-wait','#item=legacy-visible'):
                p.goto(base+'/?lang='+lang+dest)
                expect(p.locator('#basic-catalog')).to_be_visible()
                expect(p.locator('#app .notice[data-participation-state]')).to_have_attribute('data-participation-state','limited')
                expect(p.locator('#postForm,#bidAmount,[data-invitation-page]')).to_have_count(0)
            for path in ('/life/circles?lang='+lang+'#ask','/life/?lang='+lang+'#write'):
                f,submit=check_form(p,path,'limited')
                expect(state(f)).to_contain_text('read-only' if lang=='en' else '只读',ignore_case=True)
                title(f).fill(MINE);f.locator('textarea').first.fill(DETAIL)
                consent(f).check();f.evaluate('e => e.requestSubmit()')
                expect(submit).to_be_disabled();expect(title(f)).to_have_value(MINE)
                expect_no_draft_transmit(seen);assert snapshots(p)=={}
                assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert not [v for v in seen if v[0]!='GET'],seen
            assert not errs and not foreign,(errs,foreign)
            c.close()
    else:
        assert actual['ready'] is True and actual['releaseMode'] in ('local','sandbox','public'),actual
        # Controlled 6.7s delay, not a real network measurement. The first author can already write.
        c,p,seen,errs,foreign=setup(390,'en','198.51.100.232')
        p.add_init_script("""(()=>{const net=window.fetch;window.__requestOrder=[];window.fetch=async(...a)=>{const path=new URL(a[0],location.href).pathname;window.__requestOrder.push(path);if(path==='/api/readiness')await new Promise(r=>setTimeout(r,6700));return net(...a)}})()""")
        p.goto(base+'/life/circles?lang=en#ask',wait_until='domcontentloaded');f=p.locator('[data-ask-box] form');expect(f).to_be_visible()
        expect(state(f)).to_have_attribute('data-participation-state','checking');title(f).fill(MINE);assert p.evaluate("!window.__requestOrder.includes('/api/life/circles')")
        expect(state(f)).to_have_attribute('data-participation-state','open',timeout=14000);expect(title(f)).to_have_value(MINE)
        expect(p.locator('[data-questions]')).not_to_be_empty();assert not [x for x in seen if x[0]!='GET'];assert not errs and not foreign;c.close()
        # The main app must not advertise a writable inbox, estimate or publication while its gate is unknown.
        c,p,seen,errs,foreign=setup(390,'zh-CN','192.0.2.197')
        p.route('**/api/readiness',lambda r:r.fulfill(status=503,json={'error':'CHECK_UNAVAILABLE'}))
        p.goto(base+'/?lang=zh-CN#publish')
        boot=p.locator('#app .notice[data-participation-state]')
        expect(boot).to_have_attribute('data-participation-state','unknown');expect(p.locator('#postForm')).to_have_count(0)
        p.unroute('**/api/readiness');p.locator('#app [data-participation-retry]').click()
        f=p.locator('#postForm');expect(f).to_be_visible()
        f.locator('#title').fill('合成：我的低光二手相机');f.locator('#ask').fill('403.81')
        # A real submission can race closure after the local permission check. Intercept only the POST at the
        # server boundary to simulate its authoritative 503. It must not be shown as successful or replayed.
        sent=[]
        def race(r):
            if r.request.method=='POST':
                sent.append(r.request.post_data);r.fulfill(status=503,json={'error':'RELEASE_READ_ONLY'})
            else:r.continue_()
        p.route('**/api/posts',race);f.locator('button[type=submit]').click()
        box=p.locator('#participation-notice');expect(box).to_have_attribute('data-participation-state','limited')
        expect(f.locator('#title')).to_have_value('合成：我的低光二手相机');expect(f.locator('#ask')).to_have_value('403.81')
        assert p.url.endswith('#publish') and len(sent)==1
        box.locator('[data-participation-retry]').click();expect(box).to_have_attribute('data-participation-state','open')
        expect(f.locator('#title')).to_have_value('合成：我的低光二手相机');assert len(sent)==1
        assert not errs and not foreign,(errs,foreign);c.close()
        for w,lang,kind in [(320,'zh-CN','question'),(1180,'en','note')]:
            c,p,seen,errs,foreign=setup(w,lang,'192.0.2.194' if kind=='question' else '192.0.2.195')
            path=('/life/circles?lang='+lang+'#ask') if kind=='question' else ('/life/?lang='+lang+'#write')
            # Unknown is not an empty feed and cannot authorize work or initiate account/CAPTCHA creation.
            outcome={'read':'unknown'}
            def readiness(r):
                if outcome['read']=='unknown':
                    r.fulfill(status=503,json={'ready':False,'error':'CHECK_UNAVAILABLE'})
                elif outcome['read']=='limited':
                    r.fulfill(json={**actual,'releaseMode':'catalog','sandbox':False})
                else:r.continue_()
            p.route('**/api/readiness',readiness)
            f,sub=check_form(p,path,'unknown')
            expect(state(f)).to_contain_text('could not be verified' if lang=='en' else '无法确认',ignore_case=True)
            title(f).fill(MINE);f.locator('textarea').first.fill(DETAIL)
            if kind=='note':f.locator('input[maxlength="120"]').first.fill(TIP)
            assert not snapshots(p);expect_no_draft_transmit(seen)
            outcome['read']='real';f.locator('[data-participation-retry]').click()
            expect(state(f)).to_have_attribute('data-participation-state','open')
            expect(sub).to_be_enabled();expect(title(f)).to_have_value(MINE)
            assert not consent(f).is_checked()
            if kind=='note':
                # Select a genuine 1px png; generated WebP and filename must not enter the draft or any request.
                image=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+kvD8AAAAASUVORK5CYII=')
                inp=f.locator('input[type=file]');expect(inp).to_be_enabled()
                inp.set_input_files({'name':'private-device-photo-112.png','mimeType':'image/png','buffer':image})
            consent(f).check()
            b=draft_tools(f);b.locator('[data-draft-save]').click()
            records=snapshots(p);assert len(records)==1,records
            val=next(iter(records.values()))
            assert MINE in val and DETAIL in val and ((TIP in val)==(kind=='note')),val
            assert not any(token.lower() in val.lower() for token in ['data:image','base64','blob:', 'private-device-photo', 'cookie','turnstile','consent','owner_hash','cover_key']),val
            assert not p.evaluate("Object.values(localStorage).some(x=>x.includes('QA private')||x.includes('Synthetic words'))")
            expect_no_draft_transmit(seen)
            # Another visitor, opening the same public URL, cannot read this tab's draft.
            stranger=br.new_context();other=stranger.new_page();other.goto(base+path)
            assert not snapshots(other);stranger.close()
            # Same tab / new page loads no content or consent automatically; recover explicitly.
            f,sub=check_form(p,path,'open');expect(title(f)).to_have_value('');assert not consent(f).is_checked()
            b=draft_tools(f);b.locator('[data-draft-restore]').click()
            expect(title(f)).to_have_value(MINE);expect(f.locator('textarea').first).to_have_value(DETAIL)
            assert not consent(f).is_checked()
            if kind=='note':assert not f.locator('input[type=file]').evaluate('e=>e.files.length')
            # Release changes after editing; an explicit submit must not silently deliver the draft.
            outcome['read']='limited';consent(f).check();sub.click()
            expect(state(f)).to_have_attribute('data-participation-state','limited');expect(sub).to_be_disabled()
            expect(title(f)).to_have_value(MINE);expect_no_draft_transmit(seen)
            outcome['read']='real';f.locator('[data-participation-retry]').click()
            expect(state(f)).to_have_attribute('data-participation-state','open')
            # Recovery never replays a prior send. Forget the saved copy; text on the current screen is not a promise of persistence.
            expect(sub).to_be_enabled();expect_no_draft_transmit(seen)
            b=draft_tools(f);b.locator('[data-draft-discard]').click()
            assert not snapshots(p)
            assert not [v for v in seen if v[0]!='GET'],seen
            assert not errs and not foreign,(errs,foreign);c.close()
        c,p,seen,errs,foreign=setup(390,'zh-CN','192.0.2.192')
        p.add_init_script("""Storage.prototype.setItem=function(){throw new DOMException('Synthetic storage denial','QuotaExceededError')}""")
        f,sub=check_form(p,'/life/circles?lang=zh-CN#ask','open');title(f).fill(MINE)
        b=draft_tools(f);b.locator('[data-draft-save]').click()
        txt=b.locator('[data-draft-status]').inner_text();assert txt and not any(s in txt for s in ('已保存','已存到','已存入')),txt
        assert not snapshots(p);expect(title(f)).to_have_value(MINE);expect_no_draft_transmit(seen)
        assert not errs and not foreign,(errs,foreign);c.close()
    br.close()
print('PASS release truth '+mode+': authoritative states, no unintended writes/remote recipients, two locales and widths'+('; explicit tab-only draft save/restore/discard, recovery, last-minute cutover and storage denial' if mode=='open' else '; actual formal read-only Worker including deep-linked question, note, publish, invite, detail'))
