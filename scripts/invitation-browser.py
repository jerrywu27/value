"""Only disposable D1: first visit, publish, share without price, real guest estimate, revisit."""
import os,sys,re
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
url,already=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 sender=b.new_context(viewport={"width":320,"height":800},locale="zh-CN",extra_http_headers={"CF-Connecting-IP":"192.0.2.193"})
 p=sender.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 p.route("**/api/posts?offset=0",lambda r:r.fulfill(status=503,json={"error":"Unavailable"}))
 p.goto(url+"#valuation");expect(p.locator("[data-entry-status]")).to_contain_text("列表暂时加载失败")
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 if os.environ.get("INVITE_SCREENSHOTS"):p.screenshot(path="/tmp/worther-first-visit.png",full_page=False)
 p.locator("[data-entry-estimate]").click();expect(p.locator("#results")).to_be_visible();assert "reveal=eligible" in p.url
 p.goto(url+"#valuation");p.locator(".entry-choices [data-go='publish']").click();expect(p.locator("#postForm")).to_be_visible()
 p.locator("#title").fill("测试独立邀请键盘");p.locator("#ask").fill("173251.87")
 p.locator("#postForm button[type=submit]").click();expect(p.locator(".detail-title")).to_have_text("测试独立邀请键盘")
 pid=p.url.split("#item=")[1]
 p.locator("[data-invite-post]").click();dlg=p.locator("#invitation-dialog");expect(dlg).to_be_visible()
 payload=dlg.locator("textarea").input_value();shared=re.search(r'http[^\s]+',payload)[0]
 assert "173251" not in payload and "invite=1" in shared
 if os.environ.get("INVITE_SCREENSHOTS"):p.screenshot(path="/tmp/worther-blind-share.png")
 dlg.locator("button").last.click()
 receiver=b.new_context(viewport={"width":320,"height":800},locale="zh-CN",extra_http_headers={"CF-Connecting-IP":"192.0.2.194"})
 r=receiver.new_page();seen=[];r.on("pageerror",lambda e:errors.append(str(e)));r.on("request",lambda q:seen.append((q.method,q.url,q.post_data)))
 r.goto(shared);expect(r.locator("#invite-amount")).to_be_visible();expect(r.locator("[data-invitation-title]")).to_have_text("测试独立邀请键盘")
 assert r.evaluate("document.documentElement.scrollWidth<=innerWidth")
 assert "173251" not in r.locator("body").inner_text()
 expect(r.locator("#inviteTurnstile")).to_contain_text("开发模式")
 assert not any(m!='GET' or "/api/posts/" in u or "/api/me/" in u for m,u,_ in seen)
 if os.environ.get("INVITE_SCREENSHOTS"):r.screenshot(path="/tmp/worther-invited-guest.png")
 r.locator("#invite-amount").fill("191234.12");r.locator(".inv-form button").click()
 expect(r.locator("[data-invite-receipt] h1")).to_be_focused();expect(r.locator("[data-invite-receipt] h1")).to_contain_text("真实估价已提交");expect(r.locator("[data-invite-receipt]")).to_contain_text("1 份估价")
 writes=[(u,v) for m,u,v in seen if m=="POST"];assert len(writes)==1 and writes[0][0].endswith("/api/posts/"+pid+"/bids")
 assert "invitationContext" in writes[0][1] and "191234.12" in writes[0][1]
 assert "191234" not in r.url
 r.reload();expect(r.locator("[data-invite-receipt] h1")).to_contain_text("已估过这条内容");expect(r.locator("#invite-amount")).to_have_count(0)
 r.locator('[data-invite-receipt] a[href="#estimates"]').click();expect(r.locator(".estimate-page")).to_be_visible()
 # On a previously revealed post, new browser still obtains only clues.
 desktop=b.new_context(viewport={"width":1280,"height":850},locale="en",extra_http_headers={"CF-Connecting-IP":"192.0.2.195"})
 q=desktop.new_page();hit=[];q.on("pageerror",lambda e:errors.append(str(e)));q.on("request",lambda x:hit.append(x.url))
 q.goto(url+"?lang=en#invite="+already);expect(q.locator("#invite-amount")).to_be_visible();expect(q.locator("[data-invitation-title]")).to_contain_text("Version B")
 assert not any("/api/posts" in u for u in hit)
 if os.environ.get("INVITE_SCREENSHOTS"):q.screenshot(path="/tmp/worther-revealed-invite-desktop.png")
 q.route("**/api/posts/"+already+"/bids",lambda route:route.fulfill(status=409,json={"error":"INVITATION_CHANGED"}))
 expect(q.locator("#inviteTurnstile")).to_contain_text("development mode");q.locator("#invite-amount").fill("101");q.locator(".inv-form button").click()
 expect(q.locator("[data-invitation-body]")).to_contain_text("The clues changed");expect(q.locator("#invite-amount")).to_have_count(0)
 q.locator("[data-invitation-body] button").click();expect(q.locator("#invite-amount")).to_be_visible();assert q.locator("#invite-amount").input_value()==""
 q.route("**/api/invitation/"+already,lambda route:route.fulfill(status=404,json={"error":"NOT_FOUND"}));q.reload();expect(q.locator("[data-invitation-body]")).to_contain_text("unavailable");expect(q.locator("[data-invitation-title]")).to_have_count(0)
 assert not errors,errors;b.close()
print("PASS first visit even with failed feed, actual publish, spoiler-free share to separate participant, same real bid ledger, reload and stale evidence")
