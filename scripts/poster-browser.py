"""Local disposable browser QA. PNG round-trip/offscreen decoding, no external posting."""
import os,sys,json,re,tempfile
from urllib.parse import urlsplit,parse_qs
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
url,token,post=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
demo=token=="demo"
SCREEN=os.environ.get("POSTER_SCREENSHOTS")=="1"
def inspect_png(download,expected,name):
    with tempfile.TemporaryDirectory() as d:
        path=Path(d)/"poster.png";download.save_as(str(path))
        assert 10000<path.stat().st_size<6*1024*1024
        img=Image.open(path);assert img.size==(1080,1440) and img.format=="PNG"
        # Independent scanner used in local QA (not a frontend dependency).
        if os.environ.get("POSTER_DECODE")=="1":
            import zxingcpp
            result=zxingcpp.read_barcode(img.convert("RGB"))
            assert result and result.text==expected,(result.text if result else None,expected)
        if SCREEN:img.save("/tmp/worther-poster-"+name+".png")
def query(url):
    return parse_qs(urlsplit(url).fragment.split("?")[1])
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
    c=browser.new_context(viewport={"width":320,"height":820},locale="zh-CN",accept_downloads=True,extra_http_headers={"CF-Connecting-IP":"203.0.113.224"})
    # Headless Chromium has no actual mobile OS chooser. Stub only the OS
    # transport to verify that files are submitted solely on explicit click.
    c.add_init_script("""window.__posterNative=[];Object.defineProperty(navigator,'canShare',{configurable:true,value:d=>d.files?.length===1&&d.files[0].type==='image/png'});Object.defineProperty(navigator,'share',{configurable:true,value:async d=>window.__posterNative.push({name:d.files[0].name,size:d.files[0].size,type:d.files[0].type,title:d.title})});""")
    p=c.new_page();requests=[];errors=[];downloads=[]
    p.on("request",lambda r:requests.append((r.method,r.url,r.post_data)));p.on("pageerror",lambda e:errors.append(str(e)));p.on("download",lambda d:downloads.append(d))
    def studio():return p.locator("[data-poster-studio]")
    def gen():
        s=studio();s.get_by_role("button",name="核对并生成 PNG").click()
        img=s.locator("[data-poster-image]");expect(img).to_be_visible(timeout=20000)
        assert img.evaluate("n=>n.complete && n.naturalWidth===1080 && n.naturalHeight===1440")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        expect(s.locator("[data-poster-status]")).to_contain_text("海报已生成")
        return s,s.get_by_label("公开海报链接").input_value(),img
    def save(expected,name):
        with p.expect_download(timeout=20000) as info:studio().get_by_role("button",name="核对后下载 PNG").click()
        inspect_png(info.value,expected,name)
    def close():
        studio().get_by_role("button",name="关闭",exact=True).click();expect(studio()).to_have_count(0)
    # Ordinary or dedicated simulated single clue; no reveal before selection.
    if demo:
        p.goto(url+"?lang=zh-CN#practice?demo=1");expect(p.locator("#practice-guess")).to_be_visible(timeout=20000)
        token=query(p.url)["round"][0]
    else:
        p.goto(url+"?lang=zh-CN#valuation");expect(p.locator("#home-pick [data-board-title]")).to_be_visible(timeout=20000)
        assert not any("/share-poster.js" in u or "/vendor/qr.js" in u for _,u,_ in requests)
        p.locator("[data-open-play-poster]").click();expect(studio()).to_be_visible()
        s,link,img=gen();assert link.endswith("#playground")
        assert "模拟" not in img.get_attribute("alt")
        assert p.evaluate("window.__posterNative.length")==0
        save(link,"playground")
        s.get_by_role("button",name="核对后复制公开链接").click()
        expect(s.locator("[data-poster-status]")).to_contain_text(re.compile("公开链接已复制|手动复制"))
        assert s.get_by_label("公开海报链接").input_value()==link
        s.get_by_role("button",name="核对后打开系统分享").click();expect(s.locator("[data-poster-status]")).to_contain_text("系统分享已返回")
        assert p.evaluate("window.__posterNative.length")==1
        assert p.evaluate("window.__posterNative[0].type")=="image/png"
        obj=img.get_attribute("src");close()
        assert p.evaluate("u=>fetch(u).then(()=>false).catch(()=>true)",obj)
        # Same generic poster from play hub.
        p.goto(url+"?lang=zh-CN#playground");p.locator("[data-play-invitations]>summary").click();p.get_by_role("button",name="制作游乐场海报").click();expect(studio()).to_be_visible()
        s,link2,img=gen();assert link==link2;close()
        p.goto(url+"?lang=zh-CN#practice?round="+token);expect(p.locator("#practice-guess")).to_be_visible()
    requests.clear();p.locator("[data-poster-trigger]").click();expect(studio()).to_be_visible()
    s,link,img=gen();assert query(link)["round"]==[token] and ("demo" in query(link))==demo
    assert "practice" in urlsplit(link).fragment and "id=" not in link
    assert not any("/reveal" in u or m!="GET" or b for m,u,b in requests)
    if demo:assert "隔离模拟" in img.get_attribute("alt")
    save(link,"demo-challenge" if demo else "solo-challenge")
    # Source unavailable after preview, before export; no stale file or public link.
    p.route("**/api/practice"+("-demo" if demo else "")+"/card?*",lambda r:r.fulfill(status=404,json={"error":"ROUND_UNAVAILABLE"}))
    n=len(downloads);s.get_by_role("button",name="核对后下载 PNG").click()
    expect(s.locator("[data-poster-status]")).to_contain_text("无法核对");expect(s.locator("[data-poster-image]")).to_have_count(0);assert len(downloads)==n
    p.unroute_all(behavior="wait");close()
    # Actual solo guess is local. Explicit result opt-in, only broad result
    # band; exact guesses and reference are never in QR or network payload.
    requests.clear();p.locator("#practice-guess").fill("777777");p.locator(".pp-form button").click();expect(p.locator("[data-practice-result]")).to_be_visible()
    p.locator("[data-poster-trigger]").click();s=studio();s.get_by_label("单人匿名练习战报").check()
    s.get_by_role("button",name="核对并生成 PNG").click();expect(s.locator("[data-poster-image]")).to_have_count(0)
    s.locator(".poster-consent input").check();s,link,img=gen()
    alt=img.get_attribute("alt");assert "36%" in alt and "777777" not in alt and "777777" not in link
    assert not any(m!="GET" or b or "777777" in u for m,u,b in requests)
    if demo:assert "隔离模拟" in alt
    save(link,"demo-result" if demo else "solo-result")
    if SCREEN:p.screenshot(path="/tmp/worther-poster-studio-mobile.png")
    # A changed reference blocks even a fresh export of previously drawn image.
    prefix="/api/practice-demo/" if demo else "/api/practice/"
    p.route("**"+prefix+"reveal?*",lambda r:r.fulfill(status=200,json={"round":token,"medianMinor":13,"count":1},headers={"x-community-mode":"sandbox","x-practice-fixture":"synthetic-walkthrough"}))
    n=len(downloads);s.get_by_role("button",name="核对后下载 PNG").click();expect(s.locator("[data-poster-status]")).to_contain_text("无法核对");assert len(downloads)==n;expect(s.locator("[data-poster-image]")).to_have_count(0)
    p.unroute_all(behavior="wait");close()
    if not demo:
        # Real independent invite from the actual post detail. The second
        # dialog's output must be a public share URL, not a real submission.
        p.goto(url+"?lang=zh-CN#item="+post);expect(p.locator("[data-invite-post]").first).to_be_visible()
        p.locator("[data-invite-post]").first.click();expect(p.locator("#invitation-dialog")).to_be_visible()
        p.get_by_role("button",name="制作独立估价邀请海报").click();s,link,img=gen()
        u=urlsplit(link);assert u.path=="/share/"+post and parse_qs(u.query)["invite"]==["1"]
        assert "独立估价邀请" in img.get_attribute("alt")
        save(link,"invitation")
        recipient=browser.new_context(viewport={"width":1180,"height":860},locale="en",reduced_motion="reduce")
        q=recipient.new_page();q.goto(link.replace("lang=zh-CN","lang=en"))
        expect(q.locator("#invite-amount")).to_be_visible(timeout=20000)
        assert not q.locator("[data-practice-result]").count()
        recipient.close()
        p.route("**/api/invitation/"+post,lambda r:r.fulfill(json={"id":post,"version":9007199254740991}))
        n=len(downloads);s.get_by_role("button",name="核对后下载 PNG").click();expect(s.locator("[data-poster-status]")).to_contain_text("无法核对");assert len(downloads)==n;expect(s.locator("[data-poster-image]")).to_have_count(0)
        p.unroute_all(behavior="wait");close();p.locator("#invitation-dialog").get_by_role("button",name="关闭").click()
        # Authentic completed duel in two independent browsers. The QR
        # points to the public same-clue route, not the consumed invitation.
        p.goto(url+"?lang=zh-CN#duel?round="+token);expect(p.locator("#duel-guess")).to_be_visible()
        p.locator("#duel-guess").fill("121");p.locator(".duel-consent input").check();p.locator(".duel-form button").click();expect(p.locator("[data-duel-body]")).to_contain_text("第一把尺子")
        invite=p.url;duel_id=query(invite)["id"][0]
        g=browser.new_context(viewport={"width":1180,"height":860},locale="en",reduced_motion="reduce",extra_http_headers={"CF-Connecting-IP":"203.0.113.225"})
        q=g.new_page();q.goto(invite.replace("lang=zh-CN","lang=en"));expect(q.locator("#duel-guess")).to_be_visible()
        q.locator("#duel-guess").fill("657321");q.locator(".duel-consent input").check();q.locator(".duel-form button").click();expect(q.locator("[data-duel-result]")).to_be_visible(timeout=20000)
        p.get_by_role("button",name="核对好友是否已完成").click();expect(p.locator("[data-duel-result]")).to_be_visible()
        p.locator("[data-poster-trigger]").click();s=studio();s.get_by_label("好友擂台 · 我的区间").check();s.locator(".poster-consent input").check();s,link,img=gen()
        assert query(link)=={"round":[token]} and duel_id not in link and "657321" not in img.get_attribute("alt")
        assert "输赢" not in img.get_attribute("alt") and "好友擂台 · 我的区间" in img.get_attribute("alt")
        save(link,"duel-result")
        # English actual guest can produce the same public target in her own locale.
        q.locator("[data-poster-trigger]").click();ds=q.locator("[data-poster-studio]");ds.get_by_label("DUEL · MY BAND").check();ds.locator(".poster-consent input").check();ds.get_by_role("button",name="Verify and make PNG").click()
        expect(ds.locator("[data-poster-image]")).to_be_visible(timeout=20000)
        guest_link=ds.get_by_label("Public poster link").input_value();assert query(guest_link)=={"round":[token]} and duel_id not in guest_link
        with q.expect_download(timeout=20000) as info:ds.get_by_role("button",name="Verify and download PNG").click()
        inspect_png(info.value,guest_link,"duel-english")
        if SCREEN:q.screenshot(path="/tmp/worther-poster-studio-desktop.png")
        ds.get_by_role("button",name="Close",exact=True).click()
        q.get_by_role("button",name="Withdraw this duel").click();q.get_by_role("button",name="Confirm withdrawal").click();expect(q.locator("[data-duel-body]")).to_contain_text("withdrawn")
        n=len(downloads);s.get_by_role("button",name="核对后下载 PNG").click();expect(s.locator("[data-poster-status]")).to_contain_text("无法核对");assert len(downloads)==n;expect(s.locator("[data-poster-image]")).to_have_count(0)
        close();g.close()
    assert not errors,errors;c.close();browser.close()
print("PASS actual 320px Chinese & desktop English poster PNG export, opt-in coarse recap, scope/revocation, explicit share and decoded public-only QR" if not demo else "PASS isolated simulated poster PNG, permanent fixture label, no answer in challenge, stale reference rejection and decoded demo-only QR")
