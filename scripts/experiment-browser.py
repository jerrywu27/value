"""Local-only owner experiment flow; all identities/events are synthetic."""
import sys,os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
url,pid,session,done,due=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 for width,lang in [(320,"zh-CN"),(1280,"en")]:
  ctx=b.new_context(viewport={"width":width,"height":840},locale=lang)
  ctx.add_cookies([{"name":"value_owner","value":session,"url":url,"httpOnly":True}])
  p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
  p.goto(url+"?lang="+lang+"#space")
  p.locator("[data-space-group=posts] > summary").click()
  root=p.locator("#creator-experiments")
  trigger=p.locator('[data-experiment-start="'+pid+'"]')
  expect(trigger).to_be_visible();trigger.click()
  form=root.locator("form");expect(form).to_be_visible()
  form.locator("[name=action]").select_option("evidence")
  form.locator("[name=days]").select_option("14")
  form.locator("[name=confirm]").check()
  with p.expect_response(lambda r:r.url.endswith("/experiments/start") and r.request.method=="POST") as start:form.locator("button[type=submit]").click()
  assert start.value.status==201,start.value.text();newid=start.value.json()["id"]
  card=root.locator("[data-experiment-card]").filter(has_text="Browser experiment fixture")
  expect(card).to_contain_text("14")
  expect(card).to_contain_text("发布未满" if lang=="zh-CN" else "full baseline")
  expect(card.locator("[data-exp-op=complete]")).to_have_count(0)
  final=root.locator("[data-experiment-card]").filter(has=p.locator('[data-exp-id="'+done+'"]'))
  expect(final.locator("[data-exp-delta]")).to_contain_text("+3")
  matured=root.locator("[data-experiment-card]").filter(has=p.locator('[data-exp-id="'+due+'"]'))
  if lang=="zh-CN":
   with p.expect_response(lambda r:r.url.endswith("/experiments/action") and r.request.method=="POST") as completed:matured.locator("[data-exp-op=complete]").click()
   assert completed.value.status==200,completed.value.text()
  expect(matured).to_contain_text("已完成" if lang=="zh-CN" else "Completed")
  expect(matured).to_contain_text("计数较少" if lang=="zh-CN" else "Small event counts")
  assert "77700" not in root.inner_text() and session not in root.inner_text() and session not in p.url
  p.once("dialog",lambda d:d.accept());card.locator("[data-exp-op=cancel]").click()
  expect(card).to_contain_text("已取消" if lang=="zh-CN" else "Cancelled")
  p.once("dialog",lambda d:d.accept());card.locator("[data-exp-op=delete]").click()
  expect(card).to_have_count(0)
  assert p.evaluate("document.documentElement.scrollWidth<=innerWidth") and not errors,errors
  ctx.close()
 b.close()
print("PASS creator experiment browser: 320px Chinese and 1280px English, owner action, 14-day window, frozen results, cancel and delete")
