"""Disposable local D1 only; checks API traffic as well as the rendered experience."""
import os,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
url,token,other=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 for lang,width,tok in [("zh-CN",320,token),("en",1180,other)]:
  c=b.new_context(locale=lang,viewport={"width":width,"height":820});p=c.new_page()
  traffic=[];errors=[];p.on("request",lambda req:traffic.append((req.method,req.url,req.post_data)));p.on("pageerror",lambda e:errors.append(str(e)))
  link=url+"?lang="+lang+"#practice?round="+tok;p.goto(link)
  field=p.locator("#practice-guess");expect(field).to_be_visible()
  assert not any("/api/practice/reveal" in u for _,u,_ in traffic);expect(p.locator('.pp-card a[href^="#item="]')).to_have_count(0)
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
  field.fill("937211.20" if lang!="en" else "937211");p.locator(".pp-form button").click();expect(p.locator("[data-practice-result]")).to_be_visible()
  assert tok.split("~")[0] in p.locator('.pp-result a[href^="#item="]').get_attribute("href")
  assert not any(m!="GET" or v or "937211" in u or "/bids" in u or "/view" in u or "/api/me/" in u for m,u,v in traffic)
  assert p.evaluate('JSON.parse(localStorage.getItem("value_price_practice_done_v1"))')==[tok]
  p.locator(".pp-share button").click();expect(p.locator(".pp-share input")).to_be_visible()
  shared=p.locator(".pp-share input").input_value();assert shared.endswith("#practice?round="+tok) and "937211" not in shared and "lang=" not in shared
  p.reload();expect(field).to_be_visible();expect(p.locator("[data-practice-result]")).to_have_count(0)
  expect(p.locator(".price-practice aside")).to_contain_text("1");p.locator(".price-practice aside button").click()
  expect(p.locator(".price-practice aside")).to_contain_text("0")
  p.route("**/api/practice/reveal?*",lambda route:route.fulfill(status=404,json={"error":"ROUND_UNAVAILABLE"}))
  field.fill("50");p.locator(".pp-form button").click();expect(p.locator("[data-practice-body]")).to_contain_text("不可用" if lang!="en" else "unavailable")
  expect(p.locator("[data-practice-title]")).to_have_count(0);expect(p.locator("[data-practice-result]")).to_have_count(0)
  p.route("**/api/practice/deck",lambda route:route.fulfill(json={"day":"2026-12-01","rounds":[]}));p.goto(url+"?lang="+lang+"#practice")
  expect(p.locator("[data-practice-body]")).to_contain_text("没有合适" if lang!="en" else "No eligible")
  p.route("**/api/practice/deck",lambda route:route.abort());p.reload();expect(p.locator("[data-practice-body]")).to_contain_text("联网" if lang!="en" else "Reconnect")
  p.unroute_all(behavior="wait")
  p.goto(url+"?lang="+lang+"#valuation");cta=p.locator('[data-go="practice"]');expect(cta).to_be_visible();cta.click()
  expect(field).to_be_visible();assert "#practice?round=" in p.url
  p.locator("#language-toggle").click()
  expect(p.locator("#price-practice-heading")).to_have_text("The daily price challenge" if lang!="en" else "今日眼力价")
  p.locator("#practice-guess").fill("222");p.locator(".pp-form button").click();expect(p.locator("[data-practice-result]")).to_be_visible()
  nxt=p.locator(".pp-result a[href^='#practice?']");expect(nxt).to_be_visible();previous=p.url;nxt.click()
  expect(field).to_be_visible();assert previous!=p.url;p.go_back();expect(field).to_be_visible();assert p.url==previous
  assert not errors,errors;c.close()
 b.close()
print("PASS independent replay on 320px Chinese / desktop English, local-only guess, spoiler-free sharing and de-listing")
