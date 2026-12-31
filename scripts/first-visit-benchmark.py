"""Cold 390px anonymous homepage, same local disposable sandbox fixture for each ref.
Record both first actionable reading link AND public-source settlement; private traffic measured separately."""
import json,os,sys,statistics
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
base,fixture,label,n=sys.argv[1:];assert urlsplit(base).hostname=='127.0.0.1'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 runs=[]
 for k in range(int(n)):
  c=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,locale='zh-CN',reduced_motion='reduce');p=c.new_page();cdp=c.new_cdp_session(p)
  cdp.send('Network.enable');cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':200000,'uploadThroughput':93750});cdp.send('Emulation.setCPUThrottlingRate',{'rate':2})
  p.add_init_script("""(()=>{const tick=()=>{if(!window.__first){const e=document.querySelector('[data-launch-read],[data-guide-entry],[data-worth-turn]');if(e&&e.getClientRects().length)window.__first=performance.now()}const s=document.querySelector('.worth-status');if(s&&s.textContent&&!/核对三类|Checking the three/.test(s.textContent)&&!window.__settled)window.__settled=performance.now()};new MutationObserver(tick).observe(document,{subtree:true,childList:true,attributes:true});})();""")
  p.goto(base+'/?lang=zh-CN#home',wait_until='commit');p.wait_for_function('window.__first&&window.__settled',timeout=55000);p.wait_for_timeout(1800)
  r=p.evaluate("""()=>{const rs=performance.getEntriesByType('resource').filter(e=>new URL(e.name).pathname.startsWith('/api/')),badge=rs.filter(e=>new URL(e.name).pathname.startsWith('/api/me/')),pub=rs.filter(e=>/\\/api\\/(life\\/(circles|feed)|topics\\?)/.test(e.name));return {firstMs:Math.round(__first),publicSettledMs:Math.round(__settled),apiBeforeFirst:rs.filter(e=>e.startTime<__first).length,privateStartsBeforePublicSettlement:badge.filter(e=>e.startTime<__settled).length,privateRequests:badge.length,publicRequests:pub.length}}""")
  assert r['publicRequests']==3 and r['privateRequests']>=5,r;runs.append(r);c.close()
 b.close()
 print(json.dumps({'variant':label,'runs':runs,'median':{k:statistics.median(r[k] for r in runs) for k in runs[0]}}),flush=True)
