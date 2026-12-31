"""Loopback disposable fixtures only. Check the real rendered journey across themes, not source strings."""
import os,sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright,expect
base,q,n,post=sys.argv[1:];base=base.rstrip('/')
assert urlsplit(base).hostname=='127.0.0.1'
pages=[('/?lang=L#home','.worth-room'),('/?lang=L#contribute','.worth-contribute'),
       ('/life/circles?lang=L','[data-questions] .question'),('/life/n/'+q+'?lang=L','[data-detail] h1'),
       ('/life/n/'+n+'?lang=L','[data-detail] h1'),('/life/check/tent-fit?lang=L','.sheet h1'),
       ('/life/choose/queue?lang=L','.wq-actions button'),('/?lang=L#publish','#postForm'),
       ('/?lang=L#invite='+post,'.inv-form'),('/?lang=L&tag=repair#home','.choice-results h2'),
       ('/?lang=L#playground','[data-play-daily]'),('/museum/?lang=L','.gallery a')]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,loc in [(320,'zh-CN'),(390,'zh-CN'),(1180,'en')]:
  c=b.new_context(viewport={'width':width,'height':844},reduced_motion='reduce',locale=loc)
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') and r.request.method=='GET' else r.abort())
  p=c.new_page()
  for path,selector in pages:
   p.goto(base+path.replace('=L','='+loc),wait_until='domcontentloaded')
   target=p.locator(selector).first;expect(target).to_be_visible(timeout=15000)
   palette=p.evaluate("""()=>{const body=getComputedStyle(document.body),root=getComputedStyle(document.documentElement);return {canvas:root.getPropertyValue('--w-canvas').trim(),bg:body.backgroundColor==='rgba(0, 0, 0, 0)'?root.backgroundColor:body.backgroundColor,overflow:document.documentElement.scrollWidth>innerWidth}}""")
   assert palette['canvas']=='#f6f7f5' and not palette['overflow'],(path,width,palette)
   assert palette['bg']=='rgb(246, 247, 245)',(path,width,palette)
   if path.startswith('/life/circles') and width<500:assert target.bounding_box()['width']>width*.84
   if path.startswith('/life/') or path.startswith('/museum/'):
    links=p.locator('.worth-global nav a,.worth-global [data-switch-lang]')
    assert links.count()==4,(path,width,links.count())
    dims=links.evaluate_all('els=>els.map(el=>[el.clientWidth,el.getBoundingClientRect().height])')
    assert min(min(d) for d in dims)>=44,(path,width,dims)
   if '/life/choose/' in path:
    btns=p.locator('.wq-actions button:visible')
    assert btns.count()==2
    colors=btns.evaluate_all("els=>els.map(el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor,el.getBoundingClientRect().height])")
    assert colors[0][:2]==colors[1][:2] and min(r[2] for r in colors)>=44,colors
    btns.first.focus();p.keyboard.press('Enter');expect(p.locator('.wq-previous')).to_be_visible()
  c.close()
 b.close()
print('PASS unified light canvas, readable full-width questions, equal-weight keyboard choices and no page overflow at 36 route/viewport pairs.')
