"""Actual disposable local D1, no outside requests or remote state."""
import os,sys,re,json
from atlas_nav import nav_to
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect
url=sys.argv[1];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 browser=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 c=browser.new_context(viewport={"width":320,"height":820},locale="zh-CN",extra_http_headers={"CF-Connecting-IP":"203.0.113.219"})
 p=c.new_page();traffic=[];errors=[]
 p.on("request",lambda req:traffic.append((req.method,req.url,req.post_data)));p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(url+"?lang=zh-CN#valuation")
 expect(p.locator(".play-home-ticket")).to_be_visible()
 expect(p.locator(".entry-choices [data-go='publish']")).to_be_visible()
 expect(p.locator("[data-entry-estimate]")).to_be_visible()
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 if os.environ.get("PLAY_SCREENSHOTS"):p.wait_for_timeout(650);p.screenshot(path="/tmp/worther-after-home-mobile.png")
 # Home may not fetch the new lineup or load the new route asset before opening it.
 assert not any("/api/practice/lineup" in u or "/playground.js" in u for _,u,_ in traffic)
 hero=p.locator(".play-ticket-main");hero.focus();p.keyboard.press("Enter")
 hub=p.locator("[data-playground]");expect(hub).to_be_visible();expect(p.locator("#playground-title")).to_have_text("今天玩什么？")
 expect(p.locator(".play-clue").first).to_be_visible()
 expect(p.locator(".play-real-list article").first).to_be_visible()
 expect(p.locator(".play-date")).to_contain_text("UTC+8")
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 assert p.locator(".play-clue input").count()==0
 assert p.evaluate("getComputedStyle(document.querySelector('.playground-hero .play-mascot')).animationName")=="play-peek"
 assert not any("/api/practice/reveal" in u or "/duels/" in u for _,u,_ in traffic)
 if os.environ.get("PLAY_SCREENSHOTS"):p.wait_for_timeout(630);p.screenshot(path="/tmp/worther-after-playground-mobile.png",full_page=True)
 # Solo practice choice is truly the same card, never loaded from a real bid.
 first=p.locator(".play-clue").first;title=first.locator("h3").inner_text();link=first.get_by_role("link",name="一个人猜 →")
 tok=parse_qs(link.get_attribute("href").split("?")[1])["round"][0];traffic.clear()
 link.click();guess=p.locator("#practice-guess");expect(guess).to_be_visible()
 expect(p.locator("[data-practice-title]")).to_have_text(title)
 assert not any("/api/practice/reveal" in u for _,u,_ in traffic)
 guess.fill("94721");p.locator(".pp-form button").click();expect(p.locator("[data-practice-result]")).to_be_visible()
 assert not any(m!="GET" or "94721" in u or v or "/api/posts/" in u or "/api/me/" in u for m,u,v in traffic)
 p.locator(".play-back").click();expect(hub).to_be_visible();expect(p.locator(".play-clue").first.locator(".play-done")).to_contain_text("本机练过")
 # Duel from the same clue: host locks, leaves and resumes with an actual scoped cookie.
 dlink=p.locator(".play-clue").first.get_by_role("link",name="两个人比 ⇄")
 assert parse_qs(dlink.get_attribute("href").split("?")[1])["round"][0]==tok
 dlink.click();expect(p.locator("#duel-guess")).to_be_visible();expect(p.locator("[data-duel-title]")).to_have_text(title)
 p.locator("#duel-guess").fill("83");p.locator(".duel-consent input").check();p.locator(".duel-form button").click()
 expect(p.locator("[data-duel-body]")).to_contain_text("第一把尺子")
 duel_id=parse_qs(urlsplit(p.url).fragment.split("?")[1])["id"][0]
 record=p.evaluate("JSON.parse(localStorage.getItem('value_practice_duel_links_v1'))")
 assert len(record)==1 and set(record[0])=={"id","expires"} and record[0]["id"]==duel_id
 traffic.clear();p.locator(".play-back").click();expect(hub).to_be_visible();expect(p.locator("[data-play-records] a")).to_have_attribute("href","#duel?id="+duel_id)
 expect(p.locator(".play-clue").first).to_be_visible()
 assert not any("/duels/" in u or "/reveal" in u or m!="GET" for m,u,_ in traffic)
 p.locator("[data-play-invitations]>summary").click();p.get_by_role("button",name="↗ 复制游乐场链接").click()
 payload=p.locator(".play-copy textarea");expect(payload).to_be_visible()
 text=payload.input_value();assert "#playground" in text and duel_id not in text and tok not in text and "94721" not in text and "83" not in text.replace(url,"")
 p.locator("[data-play-records] a").click();expect(p.locator("[data-duel-body]")).to_contain_text("第一把尺子")
 p.get_by_role("button",name="撤回本局").click();p.get_by_role("button",name="确认撤回").click()
 expect(p.locator("[data-duel-body]")).to_contain_text("已撤回")
 p.locator(".play-back").click();expect(p.locator("[data-play-records]")).to_contain_text("暂无可续局")
 p.get_by_role("button",name="清除练习记录").click();expect(p.locator("[data-play-records]")).to_contain_text("0 题")
 expect(p.locator(".play-clue").first.locator(".play-done")).to_contain_text("群体参照未展示")
 # Independently failed data read: no replay of old clues; real content works and can open.
 p.route("**/api/practice/lineup",lambda route:route.abort())
 p.reload();expect(p.locator("[data-play-daily]")).to_contain_text("题单暂时读不到")
 expect(p.locator(".play-clue")).to_have_count(0);expect(p.locator(".play-real-list article").first).to_be_visible()
 p.unroute("**/api/practice/lineup");p.locator("[data-play-daily] button").click();expect(p.locator(".play-clue").first).to_be_visible()
 real=p.locator(".play-real-list article").first;href=real.get_by_role("link",name="打开原帖估价 →").get_attribute("href")
 real.get_by_role("link",name="打开原帖估价 →").click();expect(p.locator(".detail-title")).to_be_visible();assert p.url.endswith(href)
 nav_to(p,"discover");p.locator(".worth-sidepaths summary").click();expect(p.locator("#search")).to_be_visible();expect(p.locator(".discovery-play")).to_be_visible()
 p.locator(".discovery-play").click();expect(hub).to_be_visible();expect(p.locator(".play-clue").first).to_be_visible()
 assert not errors,errors;c.close()
 # English recipient, keyboard, reduced motion, honest empty. No demo fallback outside sandbox.
 d=browser.new_context(viewport={"width":1180,"height":850},locale="en",reduced_motion="reduce")
 q=d.new_page();reqs=[];q.on("request",lambda r:reqs.append((r.method,r.url)));q.on("pageerror",lambda e:errors.append(str(e)))
 q.goto(url+"?lang=en#playground");expect(q.locator("#playground-title")).to_have_text("What's worth playing?")
 expect(q.locator(".play-clue").first).to_be_visible();expect(q.locator(".play-real-list article").first).to_be_visible()
 assert q.evaluate("getComputedStyle(document.querySelector('.playground-hero .play-mascot')).animationName")=="none"
 assert q.evaluate("document.documentElement.scrollWidth<=innerWidth")
 expect(q.locator("[data-play-demo-records]")).to_have_count(0)
 if os.environ.get("PLAY_SCREENSHOTS"):q.screenshot(path="/tmp/worther-after-playground-desktop.png",full_page=True)
 assert not any("/api/posts" in u or "/api/me/" in u or "/duels/" in u or "/reveal" in u or m!="GET" for m,u in reqs)
 q.route("**/api/practice/lineup",lambda route:route.fulfill(json={"day":"2026-12-31","cards":[]}))
 q.reload();expect(q.locator("[data-play-daily]")).to_contain_text("no eligible clues right now");expect(q.locator(".play-clue")).to_have_count(0)
 expect(q.locator(".play-real-list article").first).to_be_visible()
 q.locator("#language-toggle").click();expect(q.locator("#playground-title")).to_have_text("今天玩什么？")
 expect(q.locator("[data-play-daily]")).to_contain_text("暂无符合条件")
 assert not errors,errors;d.close()
 # Weak-network home first-entry: blocked feed doesn't block the Playground.
 e=browser.new_context(viewport={"width":390,"height":844},locale="zh-CN")
 r=e.new_page();r.route("**/api/posts?*",lambda route:route.abort());r.route("**/api/posts",lambda route:route.abort())
 r.goto(url+"?lang=zh-CN#valuation");expect(r.locator(".play-ticket-main")).to_be_visible()
 r.locator(".play-ticket-main").click();expect(r.locator("[data-playground]")).to_be_visible();expect(r.locator(".play-clue").first).to_be_visible()
 e.close();browser.close()
print("PASS Playground actual 320px Chinese & English desktop, no auto answers/duel requests, same-round practice/duel, private browser recall and independent real-estimate states")
