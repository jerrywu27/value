import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {signature,mark,iconHead} from '../public/worth-signature.js';
import {lifePage} from '../src/life-page.js';
import {renderCaseShare} from '../src/case-share.js';
const req=path=>new Request('https://local.invalid'+path);
test('each evidence source has a distinct bilingual explanation, independent of user input and real photos',()=>{
 for(const locale of ['zh-CN','en']){
  const kinds=['question','note','price','revealed','editorial','sample'];
  const out=kinds.map(k=>signature(k,locale));
  assert.equal(new Set(out).size,kinds.length);
  out.forEach((s,i)=>{assert(s.includes('data-source-signature="'+kinds[i]+'"'));assert.match(s,/<summary>[^]*<\/summary><p>[^<]+<\/p>/);assert(!s.includes('<img')&&!s.includes('href='))});
 }
 for(const key of ['toString','__proto__','<script>','',null])assert.equal(signature(key,'en'),'');
 assert.match(mark,/worther-mark\.svg/);assert.match(iconHead,/worther-mark\.svg/);
 const svg=readFileSync(new URL('../public/worther-mark.svg',import.meta.url),'utf8');
 assert.match(svg,/viewBox="0 0 32 32"/);assert(!/script|href=|<text/.test(svg));assert(Buffer.byteLength(svg)<500);
});
test('original, checklist and practice share retain the same favicon; unavailable UGC receives no evidence badge',async()=>{
 for(const lang of ['zh-CN','en']){
 const base='/life/n/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa?lang='+lang;
 for(const kind of ['question','note']){
 const opening={status:200,kind,title:'私人测试题',excerpt:'',social:false,art:false};
 // This is the actual data transfer shape of the bounded SSR reader.
 const html=await lifePage(req(base),true,0,opening).text();
 assert(html.includes(iconHead)&&html.includes('data-source-signature="'+kind+'"')&&html.includes('<h1>私人测试题</h1>'));assert(!html.split('</head>')[0].includes('私人测试题'));
 }
 const bad=await lifePage(req(base),true,0,{status:404}).text();assert(!bad.includes('data-source-signature='));
 const guide=await lifePage(req('/life/check/tent-fit?lang='+lang),true).text();assert(guide.includes(iconHead)&&guide.includes('data-source-signature="editorial"'));
 const play=await renderCaseShare(req('/play/case/small-poster?lang='+lang),true).text();
 assert(play.includes(iconHead)&&play.includes(mark)&&play.includes('/case-invites/v1/'));assert(!play.includes('data-source-signature="price"'));
 }
});
