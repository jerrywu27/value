"""Transport fault injection on loopback only. Worker & SQLite are real, browser is a new anonymous author.
The forwarder never gives the first POST's response headers or body back to the author. This tests a committed
record with a lost receipt, rather than assuming a failed fetch means nothing was published.
"""
import os, sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect

base=sys.argv[1].rstrip('/');u=urlsplit(base)
assert u.scheme=='http' and u.hostname=='127.0.0.1' and u.port
expect.set_options(timeout=15000)
title='合成：第一次开题，丢失发帖回执'
body='只在确认公开时应该发送的合成文字。'

def browser_form(ctx,kind='question',lang='zh-CN'):
    assert not ctx.cookies()
    ctx.route('**/*',lambda route:route.continue_() if urlsplit(route.request.url).netloc==u.netloc else route.abort())
    p=ctx.new_page();p.goto(base+(('/life/circles?lang='+lang+'#ask') if kind=='question' else ('/life/?lang='+lang+'#write')),wait_until='domcontentloaded')
    f=p.locator('form.draft');f.locator('input[maxlength="54"]').fill(title)
    f.locator('textarea').first.fill(body);f.locator('input[required][type=checkbox]').check()
    expect(f.locator('button[type=submit],button:not([type])').last).to_be_enabled()
    # Simply reading or typing should not have minted the author identity.
    assert not any(k['name']=='value_owner' for k in ctx.cookies())
    return p,f

with sync_playwright() as pw:
    br=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
    for kind,lang,ip in [('question','zh-CN','192.0.2.240'),('note','en','192.0.2.241')]:
        ctx=br.new_context(locale=lang,viewport={'width':390,'height':844},extra_http_headers={'CF-Connecting-IP':ip})
        p,f=browser_form(ctx,kind,lang);forward=pw.request.new_context();created=[];sent=[]
        def request(r):
            if r.method not in ('GET','HEAD','OPTIONS'):sent.append((r.method,urlsplit(r.url).path))
        p.on('request',request)
        def deliver_without_ack(r):
            if r.request.method!='POST':r.continue_();return
            headers={'Content-Type':'application/json','Origin':base,'CF-Connecting-IP':ip}
            header=r.request.all_headers()
            assert header.get('x-worther-existing-owner')=='1','First-party UI must decline a different/new author at the final write'
            # Forward the form's own binding headers unchanged, without exposing their values.
            headers.update({k:v for k,v in header.items() if k.startswith('x-worther-')})
            cookie=header.get('cookie','')
            if cookie:headers['Cookie']=cookie
            res=forward.post(r.request.url,data=r.request.post_data,headers=headers)
            created.append((res.status,res.json(),any(x.strip().startswith('value_owner=') for x in cookie.split(';'))))
            r.abort('failed')
        p.route('**/api/life/'+('circles' if kind=='question' else 'notes'),deliver_without_ack)
        f.locator('button[type=submit],button:not([type])').last.click()
        expect(f.locator('[data-participation-state]')).to_have_attribute('data-participation-state','unknown')
        assert len(created)==1 and created[0][0]==201,created
        noteid=created[0][1]['id']
        assert p.request.get(base+'/api/life/notes/'+noteid).status==200
        # Chromium's secure localhost cookie handling is the user's path. An out-of-browser HTTP request on
        # http loopback need not send that Secure cookie even when Chromium demonstrably retained it.
        mine=p.evaluate("async()=>{const r=await fetch('/api/me/life',{credentials:'same-origin',cache:'no-store'});return {status:r.status,data:await r.json()}}")
        assert created[0][2] and mine['status']==200 and any(x['id']==noteid for x in mine['data'].get('items',[])),('No usable management receipt',created[0][2],mine['status'])
        expect(f.locator('input[maxlength="54"]')).to_have_value(title)
        expect(f.locator('output[role=status]')).to_contain_text('没有收到' if kind=='question' else 'No confirmed result',ignore_case=True)
        f.locator('[data-publication-lookup]').click();expect(p.locator('[data-mine-list]')).to_contain_text(title)
        f.locator('[data-participation-retry]').click();expect(f.locator('button[type=submit],button:not([type])').last).to_be_enabled()
        assert not f.locator('input[required][type=checkbox]').is_checked()
        assert len(created)==1
        row=p.locator('.mine').filter(has_text=title);expect(row).to_be_visible();row.get_by_role('button',name='撤回' if kind=='question' else 'Withdraw',exact=True).click()
        row.get_by_role('button',name='确认撤回，不能恢复' if kind=='question' else 'Confirm permanent withdrawal').click()
        expect(p.locator('[data-mine-list]')).not_to_contain_text(title)
        assert p.request.get(base+'/api/life/notes/'+noteid).status==404
        assert len(created)==1 and sent.count(('DELETE','/api/life/notes/'+noteid))==1,sent
        forward.dispose();ctx.close()
    # Browser does not retain credentials, OR handshake response cannot be read. No contribution text reaches the server.
    for kind in ('no-cookie','handshake-failed'):
        c=br.new_context(locale='zh-CN',viewport={'width':320,'height':820},extra_http_headers={'CF-Connecting-IP':'192.0.2.242'})
        p,f=browser_form(c);requests=[];handshake=[]
        p.on('request',lambda r:requests.append((r.method,urlsplit(r.url).path,r.post_data or '')))
        def cannot_establish(r):
            path=urlsplit(r.request.url).path;handshake.append(path)
            if kind=='handshake-failed':r.abort('failed');return
            if path=='/api/me/identity':r.fulfill(json={'state':'missing','recoveryEnabled':False,'voterRecovery':False})
            elif path=='/api/me/saved':r.fulfill(json={'savedIds':[]})
            else:r.abort('failed')
        p.route('**/api/me/**',cannot_establish)
        f.get_by_role('button',name='开题',exact=True).click()
        # Wait for the explicit local failure outcome, not a fixed sleep/time without a request.
        expect(f.locator('[data-participation-state]')).to_have_attribute('data-participation-state','unknown')
        expect(f.locator('output[role=status]')).to_contain_text('尚未发布')
        expect(f.locator('input[maxlength="54"]')).to_have_value(title)
        assert handshake and not any(path=='/api/life/circles' and m=='POST' for m,path,b in requests),(kind,requests)
        assert not any(title in path+payload or body in path+payload for m,path,payload in requests)
        c.close()
    br.close()
print('PASS first publication committed despite a lost response: an already confirmed browser can find and withdraw it; credentialless or failed handshake sends no content; no automatic retry')
