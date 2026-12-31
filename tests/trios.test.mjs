import test from 'node:test';
import assert from 'node:assert/strict';
import {sets,themes,compareTrio,trioPath,readTrio,readMine,saveMine,removeMine,dailyTrio} from '../public/trios.js';
import {dailyPrompt,prompts,promptFor} from '../public/everyday-choices.js';
import {lifePage} from '../src/life-page.js';

const origin='https://example.test';
const url=path=>new URL(path,origin);
const bits=n=>n.toString(2).padStart(6,'0');
const day=86400000;

test('stable trios, every topic covered once and three fresh days across Shanghai midnight',()=>{
 const start=Date.parse('2026-12-30T00:00:00+08:00');
 assert.deepEqual(themes.map(d=>[d.id,...d.ids]),[
  ['meal','queue','mystery','pot'],['trip','coast','camera','detour'],
  ['weekend','live','sunrise','clay'],['home','flowers','sweater','lamp']
 ]);
 assert.equal(new Set(sets.map(d=>d.id)).size,16);
 assert.deepEqual(themes.flatMap(d=>d.ids).sort(),prompts.map(p=>p.id).sort());
 assert.equal(new Set(sets.map(d=>[...d.ids].sort().join())).size,16);
 for(let i=-12;i<25;i++){
  const now=start+i*day,d=dailyTrio(now);
  assert.equal(d,dailyTrio(now+day-1));
  assert.notEqual(d,dailyTrio(now-1));
  assert.equal(d,dailyTrio(now+12*day));
  assert.ok(!d.ids.includes(dailyPrompt(now).id));
  assert.ok(d.ids.every(id=>promptFor(id)));
  assert.equal(new Set([0,1,2].flatMap(n=>dailyTrio(now+n*day).ids)).size,9);
 }
});
test('all pick pairs score by situation, highlighting a new divergence before an old one',()=>{
 for(let a=0;a<64;a++)for(let b=0;b<64;b++){
  const mine=bits(a),peer=bits(b);
  const r=compareTrio('meal',mine,peer);
  assert.equal(r.same,[...mine].filter((v,k)=>v===peer[k]).length);
  assert.equal(r.changes,[0,2,4].filter(k=>mine[k]!==mine[k+1]).length);
  assert.equal(r.rows.map(row=>row.mine).join(''),mine);
  assert.equal(r.rows.map(row=>row.peer).join(''),peer);
  if(a!==b)assert.ok(r.topic.matches.includes(false));
 }
 assert.equal(compareTrio('meal','000000','100100').topic.prompt.id,'mystery');
 const alone=compareTrio('trip','110100');
 assert.equal(alone.same,null);
 assert.equal(alone.topic.prompt.id,'camera');
 assert.throws(()=>compareTrio('unknown','000000'));
 assert.throws(()=>compareTrio('trip','00111'));
});
test('every invitation round-trips with an explicit deck and no previous picks on fresh share',()=>{
 for(const d of sets)for(const lang of ['zh-CN','en']){
  const clean=trioPath(d.id,lang);
  assert.deepEqual(readTrio(url(clean)),{deck:d,peer:null});
  for(let n=0;n<64;n++){
   const path=trioPath(d.id,lang,bits(n));
   const pair=url(path);
   assert.equal(pair.pathname+pair.search,clean);
   assert.deepEqual(readTrio(pair),{deck:d,peer:bits(n)});
   assert.equal(trioPath(readTrio(pair).deck.id,lang),clean);
  }
 }
 for(const fragment of ['with=trip.001100','with=meal.0000','with=meal.1010110','with=meal.010111&other=1','with=meal.10010x','pair=meal.01']){
  assert.equal(readTrio(url('/life/trio/meal#'+fragment)),null);
 }
 for(const picks of [true,0,111111,'011','0110101','111110&foo=1',[],['000111']]){
  assert.throws(()=>trioPath('meal','en',picks));
 }
 assert.throws(()=>trioPath('unknown','en'));
});
test('only the first situation in a share preview. Read-only routes with no cookie or tracking fields',async()=>{
 for(const d of sets)for(const lang of ['zh-CN','en']){
  const path=trioPath(d.id,lang),i=Number(lang==='en');
  const res=lifePage(new Request(url(path+'&myText=private-2794')),true);
  assert.equal(res.status,200);
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.equal(res.headers.get('set-cookie'),null);
  assert.equal(res.headers.get('content-language'),lang);
  const html=await res.text();
  const p=promptFor(d.ids[0]);
  assert.ok(html.includes('property="og:url" content="'+origin+path+'"'));
  assert.ok(html.includes(p.setup[i])&&html.includes(p.title[i]));
  assert.ok(!html.includes(p.twist[i]));
  assert.ok(!html.includes(promptFor(d.ids[1]).title[i]));
  assert.doesNotMatch(html,/private-2794|with=|\/api\//);
  assert.ok(Buffer.byteLength(html)<4096);
 }
 const route='/life/trio/trip';
 for(const extra of ['?pair=00','?with=trip.011011','?picks=111000','/extra','4']){
  assert.equal(lifePage(new Request(url(route+extra))).status,404);
 }
 assert.equal(await lifePage(new Request(url(route),{method:'HEAD'})).text(),'');
 assert.equal(lifePage(new Request(url(route),{method:'POST'})).status,405);
});
test('local record includes only my six choices and timestamp. Invalid, expired and unavailable data stay out',()=>{
 const values=new Map(),now=1741000000000;
 const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)??null,removeItem:k=>values.delete(k)
  }});
  assert.equal(saveMine('meal','000110',now),true);
  const key=[...values.keys()][0];
  assert.deepEqual(JSON.parse(values.get(key)),{picks:'000110',saved:now});
  assert.equal(readMine('meal',now+30*day-1).picks,'000110');
  assert.equal(readMine('meal',now+30*day),null);
  assert.equal(values.size,0);
  values.set(key,'broken');
  assert.equal(readMine('meal',now),null);
  assert.equal(saveMine('meal','bad',now),false);
  assert.equal(removeMine('meal'),true);
  assert.equal(values.size,0);
  Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('denied')}});
  assert.equal(readMine('meal'),null);
  assert.equal(saveMine('meal','010000'),false);
 }finally{
  if(original)Object.defineProperty(globalThis,'localStorage',original);
  else delete globalThis.localStorage;
 }
});
