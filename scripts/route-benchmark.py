"""Cold mobile journey, same machine + fixtures; no external websites or analytics."""
import json, os, sys, statistics
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
url,post,label,repeats=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
cases=[("market","#market","#researchLab input[name=q]"),("detail","#item="+post,".detail-title"),
       ("discover","#discover","#results [data-open-post]")]
with sync_playwright() as w:
    browser=w.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"),args=["--no-sandbox"])
    for name,route,selector in cases:
        samples=[]
        for iteration in range(int(repeats)):
            ctx=browser.new_context(viewport={"width":390,"height":844},is_mobile=True,has_touch=True,locale="zh-CN")
            p=ctx.new_page();session=ctx.new_cdp_session(p)
            starts=[];session.on("Network.requestWillBeSent",lambda e:starts.append((e["timestamp"],e["request"]["url"])))
            session.send("Network.enable");session.send("Network.setCacheDisabled",{"cacheDisabled":True})
            session.send("Network.emulateNetworkConditions",{"offline":False,"latency":150,"downloadThroughput":200000,"uploadThroughput":93750})
            # Mark the first usable target inside the DOM, independent of Playwright polling intervals.
            p.add_init_script("""(()=>{const selector=%s;const sample=()=>{const e=document.querySelector(selector);if(!window.__routeReady&&e&&e.getClientRects().length){window.__routeReady=performance.now();obs.disconnect();}};const obs=new MutationObserver(sample);obs.observe(document,{childList:true,subtree:true,attributes:true});})();""" % json.dumps(selector))
            p.goto(url+route,wait_until="commit");p.wait_for_function("Boolean(window.__routeReady)",timeout=45000)
            p.wait_for_timeout(400)
            sample=p.evaluate("""() => {const ms=window.__routeReady;const entries=performance.getEntriesByType('resource').filter(e=>e.startTime<ms);
              return {ms:Math.round(ms), scripts:entries.filter(e=>new URL(e.name).pathname.endsWith('.js')).length,
              api:entries.filter(e=>new URL(e.name).pathname.startsWith('/api/')).map(e=>new URL(e.name).pathname+new URL(e.name).search),
              apiMs:entries.filter(e=>new URL(e.name).pathname.startsWith('/api/')).map(e=>[new URL(e.name).pathname,Math.round(e.startTime),Math.round(e.responseEnd)])};}""")
            tick=starts[0][0]
            sample["beforeReadyApiStarts"]=[urlsplit(target).path for t,target in starts if (t-tick)*1000 <= sample["ms"] and urlsplit(target).path.startswith("/api/")]
            samples.append(sample);ctx.close()
        print(json.dumps({"variant":label,"route":name,"medianMs":round(statistics.median(x["ms"] for x in samples)),
            "samplesMs":[x["ms"] for x in samples],"firstRun":samples[0]},ensure_ascii=False),flush=True)
    browser.close()
