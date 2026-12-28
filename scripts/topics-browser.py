"""Actual isolated local D1 topic/estimate/discussion entry flow."""
import os,sys,re,unicodedata
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect
url,idea,pending=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 browser=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 c=browser.new_context(viewport={"width":320,"height":820},locale="zh-CN",extra_http_headers={"CF-Connecting-IP":"203.0.113.228"})
 p=c.new_page();requests=[];errors=[];p.on("request",lambda r:requests.append((r.method,r.url,r.post_data)));p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(url+"?lang=zh-CN#valuation")
 expect(p.locator("[data-home-entry] .topic-home-link")).to_be_visible()
 assert not any("/api/topics" in u or "/topics.js" in u for _,u,_ in requests)
 p.locator("[data-home-entry] .topic-home-link").focus();p.keyboard.press("Enter")
 room=p.locator("[data-topic-page]");expect(room).to_be_visible()
 expect(p.locator("#topic-heading")).to_have_text("脑洞价值话题场")
 expect(p.locator("[data-topic-lane='discussing'] [data-topic-card]").first).to_be_visible()
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 assert p.evaluate("getComputedStyle(document.querySelector('.topic-mark')).animationName")=="topic-pop"
 assert "PRIVATE_TOPIC_COMMENT" not in room.inner_text() and "98765" not in room.inner_text() and "TOPIC_SECRET_AUTHOR" not in room.inner_text()
 if os.environ.get("TOPIC_SCREENSHOTS"):p.wait_for_timeout(500);p.screenshot(path="/tmp/worther-topics-mobile.png",full_page=True)
 p.get_by_role("link",name="奇怪需求 · 脑洞").click()
 expect(p.locator("[data-topic-card='"+idea+"']")).to_be_visible()
 expect(p.locator("[data-topic-card='"+pending+"']")).to_be_visible()
 assert p.url.endswith("#topics?lens=ideas")
 p.get_by_role("button",name="复制分场邀请").click();board_share=p.get_by_label("话题分享文案");expect(board_share).to_be_visible()
 assert "#topics?lens=ideas" in board_share.input_value() and idea not in board_share.input_value()
 assert p.locator("[data-topic-lane='pending'] [data-topic-card='"+pending+"'] .topic-signal").inner_text().startswith("4 / 5")
 requests.clear();p.locator("[data-topic-card='"+idea+"'] .topic-solid").click()
 detail=p.locator("[data-topic-detail]");expect(detail.locator("h2")).to_be_visible()
 expect(detail.locator(".topic-signal")).to_contain_text("近7日 2")
 p.get_by_role("button",name="角度 2").click();prompt=detail.locator(".topic-prompt-picker h3").inner_text()
 assert "限制" in prompt and "prompt=idea-limits" in p.url
 p.get_by_role("button",name="复制无金额话题邀请").click();field=p.get_by_label("话题分享文案");expect(field).to_be_visible()
 text=field.input_value();shared=re.search(r'http[^\s]+',text)[0]
 assert "prompt=idea-limits" in shared and "lens=ideas" in shared and idea in shared and "PRIVATE_TOPIC_COMMENT" not in text and "98765" not in text and detail.locator("h2").inner_text() not in text
 assert not any(m!="GET" or b or "/api/posts" in u or "/api/me/" in u for m,u,b in requests)
 if os.environ.get("TOPIC_SCREENSHOTS"):p.screenshot(path="/tmp/worther-topic-detail-mobile.png",full_page=True)
 # Independent English recipient, actual shared scope and question, reduced motion.
 d=browser.new_context(viewport={"width":1180,"height":850},locale="en",reduced_motion="reduce")
 q=d.new_page();q.on("pageerror",lambda e:errors.append(str(e)));q.goto(shared.replace("lang=zh-CN","lang=en"));expect(q.locator("[data-topic-detail] h2")).to_be_visible()
 expect(q.locator("#topic-heading")).to_have_text("What's your angle?")
 expect(q.locator(".topic-prompt-picker h3")).to_contain_text("practical constraints")
 assert q.evaluate("getComputedStyle(document.querySelector('.topic-mark')).animationName")=="none"
 if os.environ.get("TOPIC_SCREENSHOTS"):q.screenshot(path="/tmp/worther-topic-detail-desktop.png",full_page=True)
 d.close()
 # Explicitly bring a controlled prompt to the actual visible discussion form.
 p.locator("[data-topic-detail] .topic-solid").click();starter=p.locator("[data-topic-starter]");expect(starter).to_be_visible();expect(starter.locator("h3")).to_have_text(prompt)
 draft=p.locator("#commentContent");expect(draft).to_be_visible();requests.clear()
 draft.fill("我自己的草稿不要覆盖。")
 starter.get_by_role("button",name="把问题带到评论草稿").click();expect(draft).to_have_value("我自己的草稿不要覆盖。")
 expect(starter).to_contain_text("已保留原文字")
 draft.fill("");starter.get_by_role("button",name="把问题带到评论草稿").click();expect(draft).to_have_value(prompt+"\n")
 assert not any(m=="POST" and "/comments" in u for m,u,b in requests)
 # User explicitly edits and submits; existing identity/moderation path only.
 contribution="我觉得要先确认纸箱承重和材料安全，才谈价格。"
 draft.fill(prompt+"\n"+contribution);p.locator("#commentForm button[type='submit']").click()
 expect(p.locator("#commentsList")).to_contain_text(unicodedata.normalize("NFKC",contribution),timeout=20000)
 assert any(m=="POST" and "/comments" in u for m,u,b in requests)
 assert "prompt=idea-limits" in p.url and "comment=" in p.url
 expect(starter).to_be_visible()
 starter.get_by_role("link",name="← 返回话题场").click();expect(room).to_be_visible()
 card=p.locator("[data-topic-card='"+idea+"']");expect(card.locator(".topic-signal")).to_contain_text("近7日 3")
 # Pending lane never calls real detail/price statistics before explicit invite.
 requests.clear();p.locator("[data-topic-card='"+pending+"'] .topic-solid").click();expect(detail.locator("h2")).to_be_visible()
 expect(detail).to_contain_text("4 / 5 份")
 assert "留言" not in detail.locator(".topic-signal").inner_text() and "98765" not in detail.inner_text()
 assert not any("/api/posts/" in u or "/comments" in u for _,u,_ in requests)
 p.locator("[data-topic-detail] .topic-solid").click();expect(p.locator("#invite-amount")).to_be_visible(timeout=20000)
 assert p.url.endswith("#invite="+pending)
 assert not p.locator(".price-insight").count() and not any(m=="POST" for m,u,b in requests)
 p.go_back();expect(detail.locator("h2")).to_be_visible()
 # Stale share after board: old title and share payload removed.
 p.route("**/api/topics/post?id="+pending,lambda r:r.fulfill(status=404,json={"error":"TOPIC_UNAVAILABLE"}))
 p.get_by_role("button",name="复制无金额话题邀请").click();expect(detail).to_contain_text("不复制旧链接")
 expect(detail.locator("h2")).to_have_count(0);expect(p.get_by_label("话题分享文案")).to_have_count(0)
 p.reload();expect(detail).to_contain_text("已经不可见或下架");assert "新做一座猫咪纸箱城堡" not in detail.inner_text()
 p.unroute_all(behavior="wait")
 # Direct empty/failed data never fabricates counts, canonical filters survive refresh.
 p.goto(url+"?lang=zh-CN#topics?lens=ideas");expect(p.locator("[data-topic-card='"+idea+"']")).to_be_visible()
 p.route("**/api/topics?lens=ideas",lambda r:r.abort());p.reload()
 expect(p.locator("[data-topic-lanes]")).to_contain_text("话题暂时读不到");expect(p.locator("[data-topic-card]")).to_have_count(0)
 p.unroute_all(behavior="wait");p.locator("[data-topic-lanes] button").click();expect(p.locator("[data-topic-card='"+idea+"']")).to_be_visible()
 p.locator("#language-toggle").click();expect(p.locator("#topic-heading")).to_have_text("The value topic room")
 assert p.url.endswith("#topics?lens=ideas")
 p.goto(url+"?lang=en#topic="+idea+"&prompt=evil");expect(p.locator("[data-topic-body]")).to_contain_text("Invalid topic link")
 assert not errors,errors;c.close();browser.close()
print("PASS topic discovery actual 320px Chinese, English recipient, current share link, preserved draft, real discussion submit/return, blind invite, hidden/stale and network-safe states")
