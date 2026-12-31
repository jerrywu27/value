import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyFactors({db,call,mf,pass}){
 const owner='value_owner='+randomUUID(),make=()=> 'value_voter='+randomUUID();
 let postNo=0;
 const publish=async title=>(await call('/api/posts',{method:'POST',expect:201,cookie:owner,ip:'198.51.100.'+(1+postNo++),body:{title,ask:'99',category:'闲置好物',currency:'CNY',evidence:{description:'明确规格',context:'used'}}})).id;
 const id=await publish('Factor cohort sample'),p2=await publish('Factor revision sample'),p3=await publish('Factor form browser'),p4=await publish('Factor normal form browser');
 const report=(id,cookie,expect=200)=>call('/api/valuation-factors/'+id,{cookie,expect});
 const state=await report(id);assert.deepEqual(state,{state:'waiting',myContribution:false,version:0});
 let ip=15;
 const contribution=(post,cookie,version,factor='condition',gap='proof',expect=201,extra={})=>call('/api/posts/'+post+'/bids',{method:'POST',cookie,expect,ip:'198.51.100.'+(ip++),body:{amount:'87.77',valuationFactors:{version,factor,gap},...extra}});
 await contribution(id,owner,0,'condition','proof',403);
 await contribution(id,make(),0,'scope','proof',400);
 const peers=Array.from({length:13},make);
 await contribution(id,peers[0],0,'condition','proof',201,{blindNote:{basis:'spec',low:'80',high:'90',version:0}});
 assert.deepEqual(await report(id),{state:'waiting',myContribution:false,version:0});
 assert.deepEqual(await report(id,peers[0]),{state:'waiting',myContribution:true,version:0});
 await contribution(id,peers[0],0,'condition','proof',409);
 // 8 condition, 4 comparables; gaps 8 proof, two each spec and condition.
 for(let n=1;n<11;n++)await contribution(id,peers[n],0,n<8?'condition':'comparables',n<8?'proof':n<10?'spec':'condition');
 let before=await report(id);assert.deepEqual(before,state);assert.equal(before.sampleSize,undefined);
 // Two different identities race for the last opt-in slot. Both prices valid and recorded, exactly one contribution counted.
 const race=await Promise.all([contribution(id,peers[11],0,'comparables','condition'),contribution(id,peers[12],0,'comparables','condition')]);
 assert.deepEqual(race.map(x=>x.factorAccepted).sort(),[false,true]);
 const frozen=await report(id);
 assert.deepEqual(frozen,{state:'published',myContribution:false,version:0,sampleSize:12,factors:[{code:'comparables',band:'several'},{code:'condition',band:'many'}],gaps:[{code:'proof',band:'many'}]});
 const later=await contribution(id,make(),0,'condition','proof');assert.equal(later.factorAccepted,false);assert.deepEqual(await report(id),frozen);
 const ownList=await call('/api/me/valuation-factor-contributions',{cookie:peers[0]});assert.equal(ownList.items.length,1);assert.deepEqual(Object.keys(ownList.items[0]).sort(),['ref','title']);
 assert.deepEqual(await call('/api/me/valuation-factor-contributions',{cookie:make()}),{items:[],more:false});
 const r=await mf.dispatchFetch('http://localhost/api/valuation-factors/'+id);assert.equal(r.headers.get('set-cookie'),null);assert.equal(r.headers.get('cache-control'),'no-store');
 assert.equal((await call('/api/invitation/'+id)).factorOpen,false);assert.equal((await call('/api/invitation/'+id)).factors,undefined);
 pass('fixed 12-opt-in cohort, concurrent final slot, broad threshold bands, no partial tally, no crossed price/private note or raw participant fields');
 // First-party voluntary retraction permanently removes that version's publication, not bid, note or vote count.
 const oldRef=ownList.items[0].ref,del='/api/me/valuation-factor-contributions/'+oldRef;
 await call(del,{method:'DELETE',expect:401});
 assert.equal((await call(del,{method:'DELETE',cookie:make(),ip:'198.51.100.160'})).removed,false);
 assert.equal((await call(del,{method:'DELETE',cookie:peers[0],ip:'198.51.100.161'})).removed,true);
 assert.deepEqual(await report(id),{state:'withdrawn',myContribution:false,version:0});
 assert.ok(await db.prepare("SELECT 1 FROM bids WHERE id=?").bind(oldRef).first());assert.ok(await db.prepare("SELECT 1 FROM blind_estimate_notes WHERE bid_id=?").bind(oldRef).first());
 assert.equal((await contribution(id,make(),0)).factorAccepted,false);assert.equal((await report(id)).state,'withdrawn');
 // Separate active source: context edits or moderation invalidate prior report and stale requests, no old count resurrection.
 const prev=await report(p2),v=make();await contribution(p2,v,prev.version);
 for(let i=0;i<11;i++)await contribution(p2,make(),prev.version);assert.equal((await report(p2)).state,"published");
 await db.prepare("UPDATE posts SET title='Factor revision sample v2' WHERE id=?").bind(p2).run();
 await contribution(p2,make(),prev.version,'condition','proof',409);
 const current=await report(p2);assert.ok(current.version>prev.version);assert.equal(current.state,'waiting');
 assert.equal((await contribution(p2,make(),current.version,'condition','proof',201,{invitationContext:current.version})).factorAccepted,true);
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(p2).run();
 await report(p2,undefined,404);
 const hidden=await call('/api/me/valuation-factor-contributions',{cookie:v});assert.deepEqual(Object.keys(hidden.items[0]).sort(),['ref','unavailable']);
 assert.equal((await call('/api/me/valuation-factor-contributions/'+hidden.items[0].ref,{method:'DELETE',cookie:v,ip:'198.51.100.162'})).removed,true);
 await db.prepare("UPDATE posts SET status='active' WHERE id=?").bind(p2).run();assert.equal((await report(p2)).state,'waiting');
 // Browser sample with eleven contributions, twelfth will actually submit through form.
 const browserVoters=[];
 for(let n=0;n<11;n++){const voter=make();browserVoters.push(voter);await contribution(p3,voter,0,n<8?'condition':'comparables',n<8?'proof':'none');}
 pass('own-only withdrawal including hidden redaction, no bid/note retraction, no repeated cohort or stale contextual price submission');
 if(process.env.RUN_BROWSER==='1'){
  const b=spawn('python3',['scripts/factors-browser.py',String(await mf.ready),p3,owner.slice(12),p4],{stdio:'inherit'});
  assert.equal(await new Promise((resolve,reject)=>{b.once("close",resolve);b.once("error",reject)}),0);
  pass('actual mobile invite opt-in and 12th report, desktop creator actionable evidence, voluntary withdrawal in estimates workspace');
 }
}
