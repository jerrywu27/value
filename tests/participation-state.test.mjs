import test from 'node:test';import assert from 'node:assert/strict';import {classifyParticipation as classify,checkParticipation as check,invalidateParticipation as drop} from '../public/participation-state.js';
test('open only on matching authoritative release state; unreachable, malformed or remote-local is unknown',()=>{
 for(const [data,host,want] of [
 [null,'example.com','unknown'],[{},'example.com','unknown'],[{ready:true,sandbox:false,releaseMode:'public'},'real.example','open'],
 [{ready:true,sandbox:true,releaseMode:'sandbox'},'test.example','open'],[{ready:true,sandbox:false,releaseMode:'local'},'127.0.0.1','open'],
 [{ready:true,sandbox:false,releaseMode:'local'},'real.example','unknown'],[{ready:false,sandbox:false,releaseMode:'catalog'},'real.example','limited'],
 [{ready:true,sandbox:false,releaseMode:'catalog'},'real.example','limited'],[{ready:false,error:'CHECK_UNAVAILABLE',sandbox:false,releaseMode:'catalog'},'real.example','unknown'],
 [{ready:true,sandbox:true,releaseMode:'public'},'x','unknown'],[{ready:true,releaseMode:'public'},'x','unknown']])assert.equal(classify(data,host),want);
});
test('status-only GET: coalesces active checks, failures are not reusable success, invalidation beats an older response',async()=>{
 const raw=globalThis.fetch;let seen=0,finish;Object.defineProperty(globalThis,'location',{value:{hostname:'localhost'},configurable:true});globalThis.fetch=async(path,opts)=>{assert.equal(path,'/api/readiness');assert.equal(opts.credentials,'omit');seen++;return await new Promise(resolve=>finish=resolve)};drop();
 try{const a=check({force:true}),b=check({force:true});assert.equal(seen,1);
 drop('limited');finish(Response.json({ready:true,sandbox:false,releaseMode:'public'}));assert.deepEqual(await Promise.all([a,b]),['limited','limited']);
 const c=check();finish(new Response('',{status:503}));assert.equal(await c,'unknown');
 const d=check();finish(Response.json({ready:true,sandbox:true,releaseMode:'sandbox'}));assert.equal(await d,'open');assert.equal(await check(),'open');assert.equal(seen,3)
 }finally{globalThis.fetch=raw;delete globalThis.location;drop()}
});
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../src/ui/index.source.html',import.meta.url),'utf8'),s=html.slice(html.indexOf('function requiresOwnerBootstrap('),html.indexOf('async function loadTurnstileConfig()'));
test('SPA: blocked preflight never transmits payload; late rejection or uncertain receipt is not reported as success',async()=>{
 for(const [mode,expected,attempts,noticed] of [['closed','RELEASE_READ_ONLY',0,[]],['unknown','RELEASE_UNKNOWN',0,[]],['late','RELEASE_READ_ONLY',1,[['limited',undefined]]],['cut','RECEIPT_UNCONFIRMED',1,[['unknown',true]]],['open',null,1,[]]]){
 let sent=0,events=[];const err=c=>Object.assign(new Error(c),{code:c});
 const api=new Function('mutationPermission','participationWarning','releaseClient','fetch','bootPending','catalogOnly','savedLoaded',s+';return api')(async()=>{if(mode==='closed')throw err('RELEASE_READ_ONLY');if(mode==='unknown')throw err('RELEASE_UNKNOWN')},(st,un)=>events.push([st,un]),async()=>({invalidateParticipation(){}}),async()=>{sent++;return mode==='late'?Response.json({error:'RELEASE_READ_ONLY'},{status:503}):mode==='cut'?new Response('<html>',{status:200}):Response.json({id:'ok'})},false,false,true);
 const r=api('/api/posts/x/comments',{method:'POST',body:{content:'local synthetic'}});if(expected)await assert.rejects(r,{code:expected});else assert.deepEqual(await r,{id:'ok'});assert.equal(sent,attempts);assert.deepEqual(events,noticed)
 }});
