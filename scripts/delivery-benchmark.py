"""Compare first useful controls and a same-tab refresh. Local synthetic Worker only."""
import json,os,statistics,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
url,fixture,label,repeats=sys.argv[1:];assert urlsplit(url).hostname=="127.0.0.1"
cases=[("case","#case=small-poster","[data-case-headline]"),("discover","#discover","#results [data-open-post]"),("publish","#publish","[data-studio-start]"),("space","#space","[data-space-group=access] > summary")]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for name,route,target in cases:
  data={'cold':[],'revisit':[]}
  for _ in range(int(repeats)):
   c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='zh-CN',reduced_motion='reduce');p=c.new_page();cdp=c.new_cdp_session(p)
   cdp.send('Network.enable');cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':200000,'uploadThroughput':93750});cdp.send('Emulation.setCPUThrottlingRate',{'rate':2})
   p.add_init_script("""(()=>{const select=%s;const obs=new MutationObserver(()=>{const e=document.querySelector(select);if(e&&e.getClientRects().length){window.__usable=performance.now();obs.disconnect()}});obs.observe(document,{childList:true,subtree:true,attributes:true});})();"""%json.dumps(target))
   for mode in data:
    if mode=='cold':p.goto(url+route,wait_until='commit')
    else:p.reload(wait_until='commit')
    p.wait_for_function('Boolean(window.__usable)',timeout=60000);p.wait_for_timeout(250)
    r=p.evaluate("""()=>{const t=window.__usable;const n=performance.getEntriesByType('navigation')[0];const all=performance.getEntriesByType('resource').filter(e=>e.startTime<t);const scripts=all.filter(e=>new URL(e.name).pathname.endsWith('.js'));return{ms:Math.round(t),htmlBytes:n.encodedBodySize,scriptCount:scripts.length,api:all.filter(e=>new URL(e.name).pathname.startsWith('/api/')).length,jsBytes:scripts.reduce((a,e)=>a+e.encodedBodySize,0)};}""")
    data[mode].append(r)
   c.close()
  print(json.dumps({'variant':label,'route':name,**{m:{'medianMs':round(statistics.median(a['ms'] for a in r)),'runsMs':[a['ms'] for a in r],'first':r[0]} for m,r in data.items()}},ensure_ascii=False),flush=True)
 b.close()
