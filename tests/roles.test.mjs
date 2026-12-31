import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {lifePage} from '../src/life-page.js';
import {editions,parseRole,rolePath,artPath} from '../public/role-index.js';
import {score,pairing,savedRole,storeRole} from '../public/role-score.js';
import {stories} from '../public/role-scenes.js';

const origin='https://example.test';
const url=path=>new URL(path,origin);
const votes=[0,1,2,3];

test('six complete bilingual scenes, distinct actions, role illustrations and all twenty pairings',()=>{
 const duos=new Set();
 for(const q of editions){
  const story=stories[q.id];
  assert.equal(story.scenes.length,6);
  assert.equal(story.roles.length,4);
  for(const i of [0,1]){
   for(const scene of [...story.scenes,story.tie]){
    assert.ok(scene.beat[i]&&scene.question[i]);
    const actions=scene.actions.map(a=>a[i]);
    assert.equal(new Set(actions).size,4);
    assert.ok(actions.every(Boolean));
   }
   for(const r of story.roles)assert.ok(Object.values(r).every(v=>v[i]));
  }
  for(const r of q.roles){
   assert.ok(existsSync('public'+artPath(r)));
   for(const other of q.roles){
    const match=pairing(q.id,r,other);
    assert.deepEqual(match,pairing(q.id,other,r));
    assert.ok([...match.name,...match.advice].every(Boolean));
    duos.add(match.name[0]);
   }
  }
 }
 assert.equal(duos.size,20);
 assert.throws(()=>pairing('joy','fox','clock'));
});
test('all 8192 response paths and every valid runoff preserve evidence, leading votes and role symmetry',()=>{
 for(const q of editions){
  let totals=[0,0,0,0];
  for(let n=0;n<4096;n++){
   const answers=[...n.toString(4).padStart(6,'0')].map(Number);
   const counts=votes.map(v=>answers.filter(c=>c===v).length);
   const leaders=votes.filter(v=>counts[v]===Math.max(...counts));
   const route=score(q.id,answers);
   const tied=leaders.length>1;
   if(tied)assert.deepEqual(route.choices,leaders);
   else assert.equal(route.winner,leaders[0]);
   for(const winner of leaders){
    const result=tied?score(q.id,[...answers,winner]):route;
    totals[winner]++;
    assert.equal(result.winner,winner);
    assert.deepEqual(result.counts,counts);
    assert.equal(result.runoff,tied);
    assert.deepEqual(result.evidence,stories[q.id].scenes.filter((_,k)=>answers[k]===winner));
    assert.ok(result.evidence.length>=2);
    const repeated=counts.filter(v=>v>=2).length;
    assert.equal(!!result.blend,repeated===2);
    if(result.blend)assert.ok(result.blend[0]&&result.blend[1]);
    assert.equal(!!result.other,repeated===2||counts[winner]===5);
    if(result.other){
     assert.notEqual(result.other.key,winner);
     assert.equal(answers[stories[q.id].scenes.indexOf(result.other.scene)],result.other.key);
    }
   }
  }
  assert.equal(new Set(totals).size,1);
  const opts=votes.map(()=>new Set());
  for(let n=0;n<6;n++){
   const positions=score(q.id,Array(n).fill(0)).choices;
   assert.deepEqual([...positions].sort(),votes);
   positions.forEach((k,j)=>opts[j].add(k));
  }
  assert.ok(opts.every(set=>set.size===4));
 }
 for(const bad of [[4],[null],['1'],[0,0,0,1,1,1,2],[0,0,0,0,0,0,0],[0,0,1,1,2,2,0,2]])assert.throws(()=>score('pals',bad));
});
test('only share the specific role after explicit export, no transcript or peer on fresh URLs',()=>{
 for(const q of editions)for(const lang of ['zh-CN','en']){
  const path=rolePath(q.id,lang);
  assert.deepEqual(parseRole(url(path)),{q,peer:null});
  for(const peer of q.roles){
   const u=url(rolePath(q.id,lang,peer));
   assert.equal(u.pathname+u.search,path);
   assert.deepEqual(parseRole(u),{q,peer});
   assert.equal( rolePath(q.id,lang,parseRole(u).peer),path+'#duo='+q.id+'.'+peer);
  }
 }
 for(const tail of ['?role=fox','?duo=fox','?picks=01','#duo=pals.clock','#duo=joy.fox','#duo=pals.fox&other=1','#duo=pals.fox.0','#duo=pals.constructor'])
  assert.equal(parseRole(url('/life/quiz/pals'+tail)),null);
 assert.throws(()=>rolePath('pals','zh-CN','clock'));
});
test('no personalized role or private data in preview HTML, unknown and malformed paths rejected',async()=>{
 for(const q of editions)for(const lang of ['zh-CN','en']){
  const path=rolePath(q.id,lang);
  const res=lifePage(new Request(url(path),{headers:{cookie:'value_owner=private-example'}}),true);
  assert.equal(res.status,200);
  assert.equal(res.headers.get('set-cookie'),null);
  assert.equal(res.headers.get('referrer-policy'),'no-referrer');
  assert.equal(res.headers.get('x-community-mode'),'sandbox');
  const html=await res.text();
  assert.ok(html.includes(q.title[Number(lang==='en')]));
  assert.doesNotMatch(html,/private-example|#duo=|兜底水獭|回忆富翁|\/api\//);
  assert.equal(await lifePage(new Request(url(path),{method:'HEAD'})).text(),'');
  assert.equal(lifePage(new Request(url(path),{method:'POST'})).status,405);
 }
 for(const bad of ['mode','pals/x','constructor','joy?role=chair'])assert.equal(lifePage(new Request(url('/life/quiz/'+bad))).status,404);
});
test('only an opt-in role name and date are saved per quiz, with expiry, deletion and unavailable storage',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),m=new Map(),now=1e12;
 try{
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}});
  assert.equal(savedRole('pals',now),null);
  assert.equal(storeRole('pals','clock',now),false);
  assert.equal(storeRole('pals','fox',now),true);
  assert.deepEqual(JSON.parse([...m.values()][0]),{role:'fox',saved:now});
  assert.equal(savedRole('pals',now+30*86400000-1),'fox');
  assert.equal(savedRole('pals',now+30*86400000),null);
  assert.equal(m.size,0);
  assert.ok(storeRole('joy','chair',now));
  assert.ok(storeRole('joy',null));
  assert.equal(m.size,0);
  Object.defineProperty(globalThis,'localStorage',{get(){throw Error('Blocked')},configurable:true});
  assert.equal(savedRole('pals'),null);
  assert.equal(storeRole('pals','rabbit'),false);
 }finally{if(previous)Object.defineProperty(globalThis,'localStorage',previous);else delete globalThis.localStorage}
});
