"""Real opted-in 12th contribution in a disposable browser session; withdraw by same voter."""
import os,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
url,id,owner,ordinary=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 mobile=b.new_context(viewport={"width":320,"height":800},locale="zh-CN",extra_http_headers={"CF-Connecting-IP":"198.51.100.170"})
 p=mobile.new_page();requests=[];errs=[];p.on("request",lambda r:requests.append((r.method,r.url,r.post_data)));p.on("pageerror",lambda e:errs.append(str(e)))
 p.goto(url+"?lang=zh-CN#invite="+id);expect(p.locator("#invite-amount")).to_be_visible()
 expect(p.locator("[data-factor-form]")).to_be_visible();assert not any("/api/valuation-factors" in u or "/api/posts" in u for m,u,v in requests)
 p.locator("[data-factor-form] summary").click();expect(p.locator("[data-factor-focus]")).to_be_disabled()
 p.locator("[data-factor-consent]").check();p.locator("[data-factor-focus]").select_option("comparables")
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth");p.locator("#invite-amount").fill("92")
 expect(p.locator("#inviteTurnstile")).to_contain_text("开发模式")
 if os.environ.get("FACTOR_SCREENSHOTS"):p.screenshot(path="/tmp/worther-factor-optin.png",full_page=True)
 p.locator(".inv-form button").click();expect(p.locator("[data-invite-receipt]")).to_be_visible()
 posts=[v for m,u,v in requests if m=="POST" and u.endswith("/bids")];assert len(posts)==1 and '"valuationFactors"' in posts[0] and '"factor":"comparables"' in posts[0] and 'blindNote' not in posts[0]
 p.locator('[data-invite-receipt] a[href="#item='+id+'"]').click();summary=p.locator("[data-factor-report]")
 expect(summary).to_contain_text("前 12 份");expect(summary).to_contain_text("成色与使用状态");expect(summary).to_contain_text("实拍、样例或可核对说明")
 expect(summary).to_contain_text("撤回我的线索")
 assert summary.locator(".factor-signal").count()==3 and p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 desk=b.new_context(viewport={"width":1280,"height":850},locale="en");desk.add_cookies([{"url":url,"name":"value_owner","value":owner,"httpOnly":True}])
 q=desk.new_page();q.on("pageerror",lambda e:errs.append(str(e)));q.goto(url+"?lang=en#item="+id)
 d=q.locator("[data-factor-report]");expect(d).to_contain_text("first 12 voluntary");expect(d).to_contain_text("Photos, examples or verifiable details");expect(d).to_contain_text("not verified");expect(d).to_contain_text("Edit in My space")
 if os.environ.get("FACTOR_SCREENSHOTS"):d.screenshot(path="/tmp/worther-factor-report.png")
 assert d.locator(".factor-withdraw").count()==0
 p.goto(url+"?lang=zh-CN#estimates");manage=p.locator("[data-my-factor-contributions]");manage.locator("summary").click()
 expect(manage).to_contain_text("Factor form browser");manage.get_by_role("button",name="撤回线索").click()
 manage.get_by_role("button",name="确认撤回").click();expect(manage).to_contain_text("没有可撤回")
 q.reload();expect(d).to_contain_text("report was withdrawn");assert d.locator(".factor-signal").count()==0
 # A normal estimate without explicit opt-in remains a real bid, not a factor.
 p.goto(url+"?lang=zh-CN#item="+ordinary);expect(p.locator("#bidForm")).to_be_visible();expect(p.locator("[data-factor-consent]")).not_to_be_checked()
 expect(p.locator("#bidTurnstile")).to_contain_text("开发模式")
 p.locator("#bidAmount").fill("111")
 with p.expect_response(lambda r:r.url.endswith("/api/posts/"+ordinary+"/bids") and r.request.method=="POST") as submitted:p.locator("#bidForm button[type=submit]").click()
 assert submitted.value.status==201 and "factorAccepted" not in submitted.value.json()
 assert "valuationFactors" not in submitted.value.request.post_data
 # A separate normal voter can choose a public clue and a distinct private notebook value.
 other=b.new_context(viewport={"width":320,"height":800},locale="zh-CN",extra_http_headers={"CF-Connecting-IP":"198.51.100.171"})
 s=other.new_page();s.on("pageerror",lambda e:errs.append(str(e)));s.goto(url+"?lang=zh-CN#item="+ordinary);expect(s.locator("#bidForm")).to_be_visible()
 s.locator("[data-factor-form] summary").click();s.locator("[data-factor-consent]").check();s.locator("[data-factor-focus]").select_option("condition")
 s.locator("[data-blind-form] summary").click();s.locator("[data-note-enable]").check();s.locator("[data-note-basis]").select_option("spec");s.locator("[data-note-low]").fill("70");s.locator("[data-note-high]").fill("130")
 expect(s.locator("#bidTurnstile")).to_contain_text("开发模式");s.locator("#bidAmount").fill("101")
 with s.expect_response(lambda r:r.url.endswith("/api/posts/"+ordinary+"/bids") and r.request.method=="POST") as both:s.locator("#bidForm button[type=submit]").click()
 assert both.value.status==201 and both.value.json()["factorAccepted"] is True
 payload=both.value.request.post_data_json;assert payload["valuationFactors"]["factor"]=="condition" and payload["blindNote"]["basis"]=="spec"
 assert not errs,errs;b.close()
print("PASS real 320px optional invitation factors, frozen aggregate report, creator evidence direction and voter-only retraction")
