"""Actual served delivery, local sandbox only. No data mutation or authentication."""
import os,sys,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
origin=sys.argv[1];assert urlsplit(origin).hostname in ('127.0.0.1','localhost','::1')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox']);expect.set_options(timeout=12000)
 def fresh(lang='zh-CN',width=320):
  c=b.new_context(locale=lang,viewport={'width':width,'height':844},reduced_motion='reduce')
  p=c.new_page();req=[];err=[];p.on('request',lambda r:req.append((r.method,urlsplit(r.url).path)));p.on('pageerror',lambda e:err.append(str(e)));return c,p,req,err
 def has(req,k):return sum(1 for _,path in req if path.startswith('/delivery/'+k+'.'))
 def nav(p,h):p.evaluate('(h)=>location.hash=h',h)
 c,p,req,err=fresh();p.goto(origin+'?lang=zh-CN#case=small-poster');expect(p.locator('[data-case-headline]')).to_be_visible()
 assert has(req,'community')==1 and not has(req,'space') and not has(req,'admin'),req
 nav(p,'space');p.locator("[data-space-group=access] > summary").click();expect(p.locator('#identity-center button').first).to_be_visible();assert has(req,'space')==1
 nav(p,'case=small-poster');expect(p.locator('[data-case-headline]')).to_be_visible();p.go_back();p.locator("[data-space-group=access] > summary").click();expect(p.locator('#identity-center button').first).to_be_visible()
 assert has(req,'space')==1 and not has(req,'admin') and not err,(req,err)
 assert not any(path in ('/identity.js','/estimates.js','/watchlist.js') for _,path in req);c.close()
 c,p,req,err=fresh('en-US',1180);pat='**/delivery/space.*.js';p.route(pat,lambda route:route.fulfill(status=503,body='Unavailable'))
 p.goto(origin+'?lang=en#space');retry=p.locator('[data-route-retry]');expect(retry).to_be_visible();expect(p.locator('#identity-center')).to_have_count(0);p.unroute(pat);retry.click();p.locator("[data-space-group=access] > summary").click();expect(p.locator('#identity-center button').first).to_be_visible();assert not err,err;c.close()
 c,p,req,err=fresh();pat='**/delivery/community.*.js';p.route(pat,lambda route:route.fulfill(status=503,body='Unavailable'))
 p.goto(origin+'?lang=zh-CN#publish');retry=p.locator('[data-retry-load]');expect(retry).to_be_visible();expect(p.locator('#postForm')).to_have_count(0)
 assert not any('/api/me/' in path or method!='GET' for method,path in req),req
 p.unroute(pat);retry.click();expect(p.locator('[data-studio-start]')).to_be_visible();assert not err,err;c.close()
 c,p,req,err=fresh('en-US',1180);p.route('**/api/readiness',lambda r:r.fulfill(json={'ready':False,'sandbox':False,'releaseMode':'read_only','checks':{'catalog':True}}))
 p.goto(origin+'?lang=en#space');expect(p.locator('#basic-catalog')).to_be_visible()
 assert not has(req,'space') and not has(req,'admin') and not any('/api/me/' in path or m!='GET' for m,path in req) and not err,(req,err)
 c.close();b.close();print('PASS delivered shell, lazy private route reuse, two failure recovery paths and read-only deep link; no business writes')
