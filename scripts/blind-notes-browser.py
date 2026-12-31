"""Only exercise private reasoning notes on a disposable local Worker."""
import os,sys,uuid
from urllib.parse import urlsplit
from atlas_nav import nav_to,nav_to_async
from playwright.sync_api import sync_playwright,expect
url,item=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 ctx=b.new_context(viewport={"width":320,"height":810},is_mobile=True,has_touch=True,locale="zh-CN")
 p=ctx.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(url+"?lang=zh-CN#item="+item);form=p.locator("#bidForm");expect(form).to_be_visible()
 form.locator("summary").filter(has_text="盲估判断").click();box=form.locator("[data-note-enable]");box.check()
 form.locator("[data-note-basis]").select_option("condition");form.locator("[data-note-low]").fill("83.45");form.locator("[data-note-high]").fill("135.82")
 form.locator("#bidAmount").fill("140");form.locator("button[type=submit]").click()
 expect(form.locator("#bidStatus")).to_contain_text("包含");form.locator("#bidAmount").fill("101.01")
 with p.expect_response(lambda r:r.url.endswith("/bids") and r.request.method=="POST") as posted:form.locator("button[type=submit]").click()
 assert posted.value.status==201,posted.value.text();expect(form).to_have_count(0)
 nav_to(p,"estimates");vault=p.locator("[data-private-notes]");vault.locator("summary").click()
 expect(vault.locator("[data-private-note]")).to_contain_text("83.45")
 expect(vault.locator("[data-note-relation]")).to_contain_text("等待至少五份")
 assert not p.evaluate("'83.45' in localStorage || JSON.stringify({...localStorage}).includes('135.82') || JSON.stringify({...sessionStorage}).includes('83.45')") and "83.45" not in p.url
 for i in range(5):
  peer=w.request.new_context();res=peer.post(url+"api/posts/"+item+"/bids",headers={"Cookie":"value_voter="+str(uuid.uuid4()),"CF-Connecting-IP":"192.0.2."+str(170+i)},data={"amount":"65.55"})
  assert res.status==201,res.text();peer.dispose()
 vault.locator("summary").click();vault.locator("summary").click();expect(vault.locator("[data-note-relation]")).to_contain_text("低于我的区间")
 assert "65.55" not in vault.inner_text()
 other=b.new_context(viewport={"width":1280,"height":800});otherp=other.new_page();otherp.goto(url+"?lang=en#estimates")
 otherVault=otherp.locator("[data-private-notes]");otherVault.locator("summary").click();expect(otherVault).to_contain_text("No notes")
 assert otherVault.locator("[data-private-note]").count()==0
 p.once("dialog",lambda d:d.accept());vault.locator("[data-remove-note]").click();expect(vault.locator("[data-private-note]")).to_have_count(0)
 p.reload();vault=p.locator("[data-private-notes]");vault.locator("summary").click();expect(vault).to_contain_text("还没有手记")
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth") and not errors,errors
 ctx.close();other.close();b.close()
print("PASS private blind notebook: voluntary sealed range, unanchored note, private coarse peer relation, cross-session isolation, mobile, deletion")
