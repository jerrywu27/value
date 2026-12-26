"""Two actual isolated browser sessions on disposable D1 or synthetic demo DO. No production."""
import os,sys,re
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect
url,source,*rest=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
demo=source=="demo"
with sync_playwright() as w:
 browser=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 host=browser.new_context(viewport={"width":320,"height":800},locale="zh-CN",extra_http_headers={"CF-Connecting-IP":"203.0.113.215"})
 p=host.new_page();seen=[];errors=[];p.on("request",lambda r:seen.append((r.method,r.url,r.post_data)));p.on("pageerror",lambda e:errors.append(str(e)))
 if demo:p.goto(url+"?lang=zh-CN#duel?demo=1")
 else:
  p.goto(url+"?lang=zh-CN#practice?round="+source+"~0");invite=p.get_by_role("link",name="同一道题，发个好友对决 →");expect(invite).to_be_visible();invite.click()
 expect(p.locator("#duel-guess")).to_be_visible();title=p.locator("[data-duel-title]").inner_text()
 if demo:
  expect(p.locator(".duel-demo-banner")).to_contain_text("预设样例");assert "【示例】" in title
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 p.locator("#duel-guess").fill("103");p.locator(".duel-form button").click()
 assert not any(m=="POST" for m,u,v in seen)
 p.locator(".duel-consent input").check();p.locator(".duel-form button").click()
 expect(p.locator("[data-duel-body]")).to_contain_text("第一把尺子")
 assert "id=" in p.url and not p.locator("[data-duel-result]").count()
 key="value_practice_duel_links_v1"+("_demo" if demo else "")
 assert p.evaluate("k=>JSON.parse(localStorage.getItem(k)).length",key)==1
 if demo:assert p.evaluate("localStorage.getItem('value_practice_duel_links_v1')")==None
 p.locator(".duel-copy button").click();ta=p.locator(".duel-copy textarea");expect(ta).to_be_visible()
 payload=ta.input_value();shared=re.search(r'http[^\s]+',payload)[0]
 assert "103" not in payload.replace(shared,"") and "#duel?" in shared and "id=" in shared and "guess" not in shared
 if demo:assert "demo=1" in shared and "隔离模拟对决" in payload
 if os.environ.get("DUEL_SCREENSHOTS"):p.screenshot(path="/tmp/worther-duel-host-waiting.png",full_page=True)
 # Second independent browser, no owner/voter/control cookies from first.
 guest=browser.new_context(viewport={"width":320,"height":800},locale="zh-CN",reduced_motion="reduce",extra_http_headers={"CF-Connecting-IP":"203.0.113.216"})
 q=guest.new_page();guest_seen=[];q.on("request",lambda r:guest_seen.append((r.method,r.url,r.post_data)));q.on("pageerror",lambda e:errors.append(str(e)));q.goto(shared)
 expect(q.locator("#duel-guess")).to_be_visible();expect(q.locator("[data-duel-title]")).to_have_text(title);assert not q.locator("[data-duel-result]").count()
 assert not any("/reveal" in u or "/api/posts" in u for m,u,v in guest_seen)
 q.locator("#duel-guess").fill("12345.67");q.locator(".duel-consent input").check();q.locator(".duel-form button").click()
 result=q.locator("[data-duel-result]");expect(result).to_be_visible()
 assert q.evaluate("getComputedStyle(document.querySelector('.duel-reference strong')).animationName")=="none"
 expect(result).to_contain_text("对方的具体分值")
 assert "12345.67" not in result.inner_text() and "103.00" not in result.inner_text()
 q.reload();expect(result).to_be_visible()
 p.get_by_role("button",name="核对好友是否已完成").click();host_result=p.locator("[data-duel-result]");expect(host_result).to_be_visible()
 assert p.evaluate("getComputedStyle(document.querySelector('.duel-reference strong')).animationName")=="duel-rise"
 if not demo:expect(host_result).to_contain_text("你更接近群体参照")
 if os.environ.get("DUEL_SCREENSHOTS"):
  p.wait_for_timeout(550);p.screenshot(path="/tmp/worther-duel-host-result.png",full_page=True)
 # Nonparticipant with the same unguessable invitation link sees no result/price/clue.
 third=browser.new_context(viewport={"width":1100,"height":850},locale="en");s=third.new_page();s.goto(shared.replace("lang=zh-CN","lang=en"))
 expect(s.locator("[data-duel-body]")).to_contain_text("Only participating browsers")
 expect(s.locator("[data-duel-result]")).to_have_count(0);expect(s.locator("[data-duel-title]")).to_have_count(0)
 p.locator(".duel-copy button").click();expect(ta).to_be_visible();result_card=ta.input_value()
 if demo:assert "隔离模拟对决" in result_card
 assert "12345.67" not in result_card and "103.00" not in result_card and "round=" in result_card and "id=" not in result_card
 q.get_by_role("button",name="撤回本局").click();q.get_by_role("button",name="确认撤回").click();expect(q.locator("[data-duel-body]")).to_contain_text("已撤回")
 p.reload();expect(p.locator("[data-duel-body]")).to_contain_text("暂时不可用");expect(p.locator("[data-duel-result]")).to_have_count(0)
 assert p.evaluate("k=>localStorage.getItem(k)",key)==None
 assert q.evaluate("k=>localStorage.getItem(k)",key)==None
 for m,u,v in seen+guest_seen:
  assert "/api/posts/" not in u and "/api/me/" not in u and "/view" not in u
 assert not errors,errors
 browser.close()
print("PASS actual two-browser "+("isolated synthetic" if demo else "ordinary")+" duel, anonymous result, reduced-motion, controls and no real estimate writes")
