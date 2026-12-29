import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {guides,guideUrl} from '../public/decision-index.js';import {reviews} from '../src/decisions/reviews.js';import {copy} from '../src/decisions/copy.js';import {lifePage,isLife} from '../src/life-page.js';
const path=(id,lang='zh-CN')=>'https://preview.invalid'+guideUrl(id,lang);const call=(s,m='GET',sandbox=false)=>lifePage(new Request(s,{method:m}),sandbox);
test('three original, sourced, genuinely independent editorial decisions readable without DB, browser state or JS',async()=>{
 assert.equal(guides.length,3);assert.equal(new Set(guides.map(x=>x.id)).size,3);
 for(const g of guides)for(const [i,lang] of ['zh-CN','en'].entries()){
 const u=path(g.id,lang);assert(isLife(new URL(u).pathname));const r=call(u+'&private=ignore#self', 'GET',true);assert.equal(r.status,200);assert.equal(r.headers.get('content-language'),lang);assert.equal(r.headers.get('set-cookie'),null);assert.match(r.headers.get('content-security-policy'),/default-src 'none'/);assert.equal(r.headers.get('x-robots-tag'),'noindex, nofollow');
 const h=await r.text();assert(h.includes(g.title[i]));assert(h.includes(g.hook[i]));assert(h.includes('href="'+u+'"'));assert(!h.includes('private=ignore'));assert.equal(h.split('data-branch').length-1,3);assert(h.includes(reviews[g.id].checked)&&h.includes(reviews[g.id].through));assert(h.includes(copy[g.id].caveat[i]));assert(g.starter[i].length<=54);
 for(const [label,head,step,idx] of copy[g.id].branches){assert(h.includes(label[i])&&h.includes(head[i])&&h.includes(step[i]));assert(copy[g.id].sources[idx][1].startsWith('https://'))}
 assert(!/<(?:script|img)[^>]+src="https?:/.test(h));assert.equal(await call(u,'HEAD').text(),'');assert.match(readFileSync(new URL('../public/decision-art/'+g.id+'.svg',import.meta.url),'utf8'),/^<svg/);
 }});
test('no caller-supplied guide or method can create content or substitute another sheet',async()=>{
 assert.equal(guideUrl('unknown','en'),null);assert.equal(call('https://preview.invalid/life/check/also-not-here').status,404);const r=call(path('tent-fit'),'POST');assert.equal(r.status,405);assert.equal(r.headers.get('allow'),'GET, HEAD');
 const js=readFileSync(new URL('../public/decision-sheet.js',import.meta.url),'utf8');assert(!/localStorage|sessionStorage|fetch\(|sendBeacon|location\.search/.test(js));
});
