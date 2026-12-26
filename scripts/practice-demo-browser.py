"""The normal preview must stay honestly empty; synthetic data requires an explicit action."""
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlsplit
import os,sys
url=sys.argv[1];assert urlsplit(url).hostname=='127.0.0.1'
with sync_playwright() as w:
 browser=w.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox'])
 p=browser.new_page(viewport={'width':320,'height':780},locale='zh-CN');seen=[]
 p.on('request',lambda r:seen.append((r.method,r.url,r.post_data)))
 p.route('**/api/practice/deck',lambda r:r.fulfill(json={'day':'2026-12-26','rounds':[]}))
 p.goto(url+'?lang=zh-CN#practice');offer=p.locator('[data-practice-demo]');expect(offer).to_be_visible()
 assert not any('/api/practice-demo/' in u for m,u,v in seen)
 offer.click();expect(p.locator('.price-practice')).to_contain_text('不来自真实用户');expect(p.locator('#practice-guess')).to_be_visible()
 assert 'demo=1&round=' in p.url;assert not any('practice-demo/reveal' in u for m,u,v in seen)
 p.locator('#practice-guess').fill('725371');p.locator('.pp-form button').click();expect(p.locator('[data-practice-result]')).to_contain_text('预设报价')
 assert not p.locator('.pp-result a[href^="#item="]').count()
 assert p.evaluate('localStorage.getItem("value_price_practice_done_v1")') is None
 assert len(p.evaluate('JSON.parse(localStorage.getItem("value_price_practice_done_v1_demo"))'))==1
 p.locator('.pp-share button').click();shared=p.locator('.pp-share input').input_value();assert 'demo=1&round=' in shared and '725371' not in shared
 p.goto(shared);expect(p.locator('#practice-guess')).to_be_visible();expect(p.locator('[data-practice-result]')).to_have_count(0)
 p.locator('#language-toggle').click();expect(p.locator('.price-practice')).to_contain_text('preset fixtures')
 assert not any(m!='GET' or v or '725371' in u for m,u,v in seen)
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 browser.close()
print('PASS separately labeled synthetic walkthrough, clean ordinary progress, read-only traffic and spoiler-free demo share')
