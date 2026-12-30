import test from 'node:test';import assert from 'node:assert/strict';
import {status,begin,cutoff,reviews} from '../src/decisions/reviews.js';
import {lifePage} from '../src/life-page.js';
const id='new-year-library',first=begin(reviews[id].checked),last=cutoff(reviews[id]);
const page=(route,loc,now)=>lifePage(new Request('https://local.invalid'+route+'?lang='+loc+'&detail=private'),true,now);
test('manually checked windows are per article; Shanghai midnight and the exact library closing hour never auto-renew',()=>{
 for(const [k,r] of Object.entries(reviews)) {
  assert.equal(status(k,begin(r.checked)-1),'unpublished');assert.equal(status(k,begin(r.checked)),'checked');
  assert.equal(status(k,cutoff(r)-1),'checked');assert.equal(status(k,cutoff(r)),r.mode==='issue'?'archive':'due');
  assert.equal(status(k,Infinity),'unknown');
 }
 assert.equal(last,Date.parse('2027-01-01T08:00:00Z'));assert.equal(status('__proto__',first),'unknown');
});
test('dated notice is in the current issue or the archive, never both; the shared no-JS notice carries dated source and limits',async()=>{
 for(const l of ['zh-CN','en']){
 const fetchAt=now=>page('/life/check/'+id,l,now);
 assert.equal(fetchAt(first-1).status,404);
 for(const [now,state] of [[first,'checked'],[last-1,'checked'],[last,'archive'],[last+365*86400000,'archive']]){
  const r=fetchAt(now),html=await r.text(),almanac=await page('/life/now',l,now).text();
  assert.equal(r.status,200);assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('cache-control'),'no-store');
  assert(html.includes('data-review-state="'+state+'"')&&html.includes('https://www.library.sh.cn/article/102113')&&html.includes('15:30')&&html.includes('10:00–16:00'));
  assert(html.split('</head>')[0].includes('2027-01-01 16:00')&&!html.includes('detail=private'));
  assert.equal(almanac.split('data-guide-id="new-year-library"').length-1,1);assert(almanac.includes('data-timed-guide="'+state+'"'));
  if(state==='archive')assert(almanac.indexOf('data-guide-id="new-year-library"')>almanac.indexOf(l==='en'?'Archive and paused picks':'过刊与暂停'));
 }assert(!(await page('/life/now',l,first-1).text()).includes('data-timed-guide='));
 }
});
test('evergreen guides stay accessible when due but their status, share metadata and specific sources do not masquerade as current',async()=>{
 for(const k of ['secondhand-phone','one-painting','tent-fit']){
  const r=reviews[k];const html=await page('/life/check/'+k,'en',cutoff(r)).text();assert(html.includes('data-review-state="due"'));assert(html.split('</head>')[0].includes('Review due'));assert(html.includes(r.checked)&&html.includes(r.through));
 }
});
test('the half-hour museum question succeeds the library without claiming a session or losing the archive',async()=>{
 const k='whale-half-hour',first=begin(reviews[k].checked),end=cutoff(reviews[k]),listing=async n=>await page('/life/now','en',n).text();
 assert.equal((await page('/life/check/'+k,'en',first-1)).status,404);
 for(const [clock,featured,whaleState,libraryState] of [[first,'new-year-library','checked','checked'],[last,k,'checked','archive'],[end,null,'archive','archive']]){
  const h=await listing(clock);
  for(const [key,state] of [[k,whaleState],['new-year-library',libraryState]])assert(h.includes('data-timed-guide="'+state+'" data-guide-id="'+key+'"'));
  if(featured)assert(h.includes('id="decision-note" data-timed-guide="checked" data-guide-id="'+featured+'"'));
  else assert(h.includes('data-empty-edition'));
  const guide=await page('/life/check/'+k,'en',clock).text();assert(guide.includes('22 minutes')&&guide.includes('21 February 2027')&&guide.includes('not guarantee')&&guide.includes('https://museumofartpd.org.cn/ticketing'));
 }
});
