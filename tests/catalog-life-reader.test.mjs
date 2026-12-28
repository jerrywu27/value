import test from 'node:test';
import assert from 'node:assert/strict';
import {readableLifePath,publicLifeRead} from '../src/life-reader.js';
import {lifeReaderHost,publicTakedown} from '../src/index.js';

test('maintenance reader requires both the exact hostname and an intentionally publishable contact',()=>{
 const config={PUBLIC_LIFE_READER_HOST:'read.example',PUBLIC_LIFE_TAKEDOWN_EMAIL:'desk+worther@example.org'};
 assert.equal(lifeReaderHost(config,'READ.EXAMPLE'),true);
 for(const host of ['sub.read.example','example','','read.example.'])assert.equal(lifeReaderHost(config,host),false);
 for(const email of [undefined,'',' desk@example.org','a@example.org?cc=leak','a@example.org\nBCC: x','https://example.org','<a@example.org>']){
  assert.equal(publicTakedown({...config,PUBLIC_LIFE_TAKEDOWN_EMAIL:email}), '');
  assert.equal(lifeReaderHost({...config,PUBLIC_LIFE_TAKEDOWN_EMAIL:email},'read.example'),false);
 }
});
test('public life path grammar does not widen read-only by verb or prefix',()=>{
 const url=s=>new URL(s,'https://read.example'),base='/api/life/notes/12345678-abcd-4000-b000-abcdef123456';
 for(const [s,m] of [[base,'POST'],[base,'PATCH'],[base+'/photo','HEAD'],[base+'/flag','GET'],[base+'/anything','GET'],['/api/life/circles/','GET'],['/api/me/life','GET'],['/api/life/notes/not-an-id','GET']])assert.equal(readableLifePath(url(s),m),false);
 for(const [s,m] of [[base,'GET'],[base+'/photo','GET'],[base+'/cover','HEAD'],['/api/life/circles?q=tent','GET']])assert.equal(readableLifePath(url(s),m),true);
});
test('when content is withdrawn during object retrieval the media body is never returned',async()=>{
 let visible=true,checks=0;const db={prepare:()=>({bind:()=>({first:()=>{checks++;return visible?{photo_key:'fixture'}:null}})})};
 const media={get:async()=>{visible=false;return {body:'not public now'}}};
 const r=await publicLifeRead('https://read.example/api/life/notes/12345678-abcd-4000-b000-abcdef123456/photo','GET',db,media,(data,status)=>Response.json(data,{status}));
 assert.equal(checks,2);assert.equal(r.status,404);assert.deepEqual(await r.json(),{error:'NOT_FOUND'});
});
