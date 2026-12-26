"""Real 320px source->research->scoped dossier, English recipient, browser print and verified copy."""
import os,sys,re,shutil,subprocess
from urllib.parse import urlsplit,parse_qs
from playwright.sync_api import sync_playwright,expect
url,src,*peers=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
with sync_playwright() as w:
 b=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
 m=b.new_context(viewport={"width":320,"height":820},locale="zh-CN");p=m.new_page();errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 p.goto(url+"?lang=zh-CN#item="+src);expect(p.locator("[data-open-dossier]")).to_be_visible();p.locator("[data-open-dossier]").click()
 expect(p.locator("[data-dossier-document]")).to_be_visible();expect(p.locator(".dossier-peers")).to_contain_text("本次只核对原帖")
 assert "973521" not in p.locator("[data-dossier-document]").inner_text()
 p.locator('.dossier-actions a').click();expect(p.locator("#researchLab [name=q]")).to_be_visible()
 assert "research_sourceVersion=0" in p.url
 p.locator("#researchLab [name=q]").fill("DossierQuartz tactile");p.locator("#researchLab button[type=submit]").click()
 for id in peers:expect(p.locator('input[type=checkbox][value="'+id+'"]')).to_be_visible()
 for cb in p.locator("[data-research-results] input[type=checkbox]").all():
  cb.set_checked(cb.get_attribute("value") in peers)
 p.locator("[data-research-price]").fill("999998.22")
 p.locator("[data-research-dossier]").click();expect(p.locator("[data-dossier-document]")).to_be_visible()
 expect(p.locator(".dossier-band")).to_be_visible();assert p.locator(".dossier-peers .dossier-listing").count()==3
 scope=parse_qs(urlsplit(p.url).fragment)
 assert len(scope["peer"])==3 and re.fullmatch(r"[0-9a-f]{64}",scope["check"][0]) and "999998" not in p.url
 assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
 if os.environ.get("DOSSIER_SCREENSHOTS"):p.screenshot(path="/tmp/worther-dossier-mobile.png",full_page=True)
 p.locator(".dossier-actions button").nth(1).click();copy=p.locator("[data-dossier-copy] textarea");expect(copy).to_be_visible()
 text=copy.input_value();assert "核对 UTC" in text and "不能撤回" in text and "中间区间" in text and "999998" not in text and "973521" not in text
 p.locator(".dossier-actions button").nth(2).click();expect(copy).to_have_value(re.compile(r"^https?://[^\s]+$"));shared=copy.input_value()
 assert "check=" in shared and "peer=" in shared and "999998" not in shared
 e=b.new_context(viewport={"width":1280,"height":850},locale="en")
 q=e.new_page();hits=[];q.on("request",lambda r:hits.append((r.method,r.url)));q.on("pageerror",lambda e:errors.append(str(e)))
 q.add_init_script("window.print=()=>{window.__verifiedPrint=(window.__verifiedPrint||0)+1}")
 q.goto(shared.replace("lang=zh-CN","lang=en"));expect(q.locator("[data-dossier-document]")).to_be_visible()
 expect(q.locator(".dossier-notes")).to_contain_text("not a digital signature")
 assert not any(m!='GET' or '/api/posts' in u or '/api/me/' in u for m,u in hits)
 q.emulate_media(media="print")
 expect(q.locator(".dossier-print-guard")).to_be_visible();expect(q.locator(".dossier-content")).to_be_hidden()
 q.emulate_media(media="screen");q.locator(".dossier-actions button").first.click()
 q.wait_for_function("window.__verifiedPrint===1");assert q.evaluate("document.body.classList.contains('dossier-printing')")
 q.emulate_media(media="print");expect(q.locator(".dossier-document")).to_be_visible();expect(q.locator(".dossier-actions")).to_be_hidden()
 if os.environ.get("DOSSIER_SCREENSHOTS"):
  pdf=q.pdf(path="/tmp/worther-value-dossier.pdf",format="A4",print_background=True)
  assert pdf.startswith(b"%PDF") and len(pdf)>10000
  if shutil.which("pdftotext"):
   printed=subprocess.check_output(["pdftotext","/tmp/worther-value-dossier.pdf","-"],text=True)
   assert "DossierQuartz source" in printed and "cannot be revoked" in printed.replace("\n"," ") and "Content checksum" in printed and "Live verification link" in printed
   assert "973521" not in printed and "999998" not in printed
  if shutil.which("pdftoppm"):
   subprocess.run(["pdftoppm","-f","1","-l","1","-scale-to","1100","-png","-singlefile","/tmp/worther-value-dossier.pdf","/tmp/worther-dossier-pdf-page1"],check=True)
 q.evaluate("window.dispatchEvent(new Event('afterprint'))");q.emulate_media(media="screen")
 # Never copy stale content or use an old cache on network error, scope revocation, or digest mismatch.
 q.route("**/api/value-dossier?*",lambda r:r.fulfill(status=409,json={"error":"DOSSIER_REFERENCE_CHANGED"}))
 q.locator(".dossier-actions button").nth(1).click();expect(q.locator("[data-dossier-body]")).to_contain_text("Public data has changed")
 expect(q.locator("[data-dossier-document]")).to_have_count(0);expect(q.locator("[data-dossier-copy]")).to_have_count(0)
 q.unroute("**/api/value-dossier?*");q.get_by_role("button",name="Generate a new current dossier").click();expect(q.locator("[data-dossier-document]")).to_be_visible()
 q.route("**/api/value-dossier?*",lambda r:r.abort());q.locator(".dossier-actions button").first.click()
 expect(q.locator("[data-dossier-body]")).to_contain_text("Could not verify");expect(q.locator("[data-dossier-document]")).to_have_count(0)
 assert q.evaluate("window.__verifiedPrint===1") and not errors,errors
 b.close()
print("PASS source-to-research pinned dossier, actual mobile copy, EN recipient, verified browser PDF and changed/offline redaction")
