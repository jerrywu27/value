import assert from 'node:assert/strict';import test from 'node:test';
import {interleave,project} from '../public/worth-feed.js';
import {chrome} from '../src/worth-chrome.js';
const id='0862e422-e1de-46bb-a0c4-7889eb0f8fda',other='bc5e3061-64b4-4fad-9deb-04c5c1a30ad1';
test('public choices curate eligible content and project three deliberately different evidence contracts',()=>{
 const n={id,title:'汤该先喝一口吗？',lane:'eat',story:'先尝汤，再拌开葱花。',kind:'note',owner:'not public',replies:2,views:1000,ask:9072};
 const q=project('question',{items:[n,{...n,id:'bad-id'}]}),notes=project('note',{items:[{...n,id:other},{...n,kind:'question'}]});
 const p=project('price',{lens:'all',lanes:{pending:[{id:'new-thing',title:'Keyboard',category:'闲置好物',state:'pending',bidCount:2,median:12345},{id:'revealed',title:'X',category:'闲置好物',state:'revealed',bidCount:8}]}});
 assert.deepEqual(q,[{kind:'question',id,title:n.title,reason:n.story,replies:2}]);assert.deepEqual(notes,[{kind:'note',id:other,title:n.title,reason:n.story}]);assert.deepEqual(p,[{kind:'price',id:'new-thing',title:'Keyboard',sample:false}]);
 assert.deepEqual(interleave({question:q.concat(q),note:notes,price:p}),[q[0],notes[0],p[0]]);
});
test('bad payloads fail visibly, bare counters and empty sources cannot become content',()=>{
 for(const [k,v] of [['price',{lanes:{pending:[]}}],['question',{items:Array(13).fill({})}],['note',{}]])assert.throws(()=>project(k,v));
 assert.deepEqual(project('price',{lens:'all',lanes:{pending:[{id:undefined,title:'Mouse',category:'闲置好物',state:'pending',bidCount:0}]}}),[]);
 assert.deepEqual(interleave({}),[]);assert.deepEqual(project('note',{items:[]}),[]);
});
test('independently shareable pages keep common contribution and home paths without identity material',()=>{
 for(const loc of ['en','zh-CN'])for(const where of ['life','museum','play']){const s=chrome(loc,where,'','');assert.ok(s.includes('/?lang='+loc+'#home'));assert.ok(s.includes('/?lang='+loc+'#contribute'));assert.ok(s.includes('data-worth-return'));assert.ok(!s.includes('undefined'))}
});
test('a reply expressing a preference is never automatically called a standalone firsthand account',()=>{
 const reply={id,root:other,title:'Would choose the soup',story:'This is a preference rather than an experience.',kind:'note',lane:'eat'};
 assert.deepEqual(project('note',{items:[reply]}),[]);
});
test('side-by-side evidence is bound to the current source; unrelated or malformed takes are never quoted',async()=>{
 const {sourceEvidence}=await import('../public/worth-feed.js');const q={id,kind:'question',title:'How spicy?',lane:'eat',story:'On my walk'},take={id:other,kind:'note',lane:'eat',angle:'different',root:id,story:'I packed rice.'};
 assert.deepEqual(sourceEvidence('question',id,q,{items:[take,{...take,root:other},{...take,angle:'vote'}]}),{story:q.story,takes:[{angle:'different',story:take.story}]});
 assert.throws(()=>sourceEvidence('question',other,q,{items:[take]}));assert.throws(()=>sourceEvidence('note',id,q));
 assert.deepEqual(sourceEvidence('note',id,{...q,kind:'note',tip:'Bring water'}),{story:q.story,tip:'Bring water'});
});
