import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {spawn} from 'node:child_process';
export async function verifyBlindNotes({db,mf,call,pass}){
 const owner='value_owner='+randomUUID();const voter=()=> 'value_voter='+randomUUID(),v=voter(),stranger=voter();
 const mk=async (title,currency='CNY')=>(await call('/api/posts',{method:'POST',cookie:owner,
   body:{title,category:'闲置好物',currency,ask:'180'},expect:201,ip:'192.0.2.95'})).id;
 const detail=id=>call('/api/posts/'+id), list=(session)=>call('/api/me/estimates/notes',{cookie:session});
 const options=(basis='condition',version=0)=>({basis,version,low:'80',high:'120'});
 const raw=async(id,session,amount,extras={})=>{
  const r=await mf.dispatchFetch('http://localhost/api/posts/'+id+'/bids',{method:'POST',headers:{cookie:session,'CF-Connecting-IP':'192.0.2.'+(20+Math.floor(Math.random()*150)),'Content-Type':'application/json'},body:JSON.stringify({amount,...extras})});
  return {status:r.status,data:await r.json()};
 };
 const bid=async(id,session,amount,extras={},wanted=201)=>{const r=await raw(id,session,amount,extras);assert.equal(r.status,wanted,JSON.stringify(r));return r.data};
 const remove=(cookie,id,expect)=>call('/api/me/estimates/notes/remove',{method:'POST',body:{id},cookie,expect});
 const first=await mk('Private notebook test item');let state=await detail(first);const ver=state.noteContext;
 assert.ok(Number.isInteger(ver));await bid(first,v,'100',{blindNote:options('condition',ver)});
 for(let i=0;i<4;i++)await bid(first,voter(),'200');
 const wait=(await list(v)).items[0];
 assert.equal(wait.relation,'waiting');assert.equal(wait.amountMinor,10000);assert.equal(wait.lowMinor,8000);
 assert.deepEqual(Object.keys(wait).sort(),['id','postId','title','currency','basis','lowMinor','highMinor','amountMinor','createdAt','relation'].sort());
 assert.deepEqual(await list(owner),{items:[],more:false});assert.deepEqual(await list(stranger),{items:[],more:false});
 assert.deepEqual(await list(''),{items:[],more:false});await remove(stranger,wait.id,404);
 const publicPost=await detail(first);assert.ok(!('noteContext' in publicPost));
 assert.doesNotMatch(JSON.stringify(publicPost),/lowMinor|highMinor|blindNote|context_version|myNotes|value_voter/);
 const late=await bid(first,stranger,'100',{blindNote:options('spec',ver)},409);assert.equal(late.error,'BLIND_NOTE_CHANGED');
 await bid(first,stranger,'200');assert.equal((await list(v)).items[0].relation,'above');
 await assert.rejects(db.prepare("UPDATE blind_estimate_notes SET basis='delivery' WHERE bid_id=?").bind(wait.id).run());
 await db.prepare("UPDATE posts SET evidence_description='Revised material' WHERE id=?").bind(first).run();
 assert.equal((await list(v)).items[0].relation,'changed');
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(first).run();
 assert.deepEqual((await list(v)).items,[{id:wait.id,relation:'unavailable'}]);
 await db.prepare("UPDATE posts SET status='active' WHERE id=?").bind(first).run();assert.equal((await list(v)).items[0].relation,'changed');
 await remove(v,wait.id,200);assert.equal((await list(v)).items.length,0);await remove(v,wait.id,404);
 assert.equal((await db.prepare("SELECT COUNT(*) n FROM bids WHERE post_id=?").bind(first).first()).n,6);
 pass('sealed private note: voter isolation, truthful wait for five OTHER estimates, no price/peer leakage, immutable range, redaction and separate deletion');
 const race=await mk('Notebook reveal race');const rv=(await detail(race)).noteContext;
 for(let i=0;i<4;i++)await bid(race,voter(),'110');
 const a=voter(),b=voter();const cross=await Promise.all([a,b].map(x=>raw(race,x,'100',{blindNote:options('limits',rv)})));
 assert.deepEqual(cross.map(x=>x.status).sort(),[201,409]);const winner=cross[0].status===201?a:b,other=winner===a?b:a;
 assert.equal((await db.prepare("SELECT COUNT(*) n FROM bids WHERE post_id=?").bind(race).first()).n,5);
 assert.equal((await list(other)).items.length,0);assert.equal((await list(winner)).items[0].relation,'waiting');
 await bid(race,other,'110');assert.equal((await list(winner)).items[0].relation,'inside');
 // A hide and restore is permanent for comparison even without any material edit.
 await db.prepare("UPDATE posts SET status='hidden',creator_paused=1 WHERE id=?").bind(race).run();
 await db.prepare("UPDATE posts SET status='active',creator_paused=0 WHERE id=?").bind(race).run();assert.equal((await list(winner)).items[0].relation,'changed');
 const empty=await mk('Notebook stale currency precision','JPY');const before=(await detail(empty)).noteContext;
 await bid(empty,voter(),'100',{blindNote:{...options('spec',before),low:'80.5'}},400);
 await db.prepare("UPDATE posts SET title='Revised notebook item' WHERE id=?").bind(empty).run();
 await bid(empty,voter(),'100',{blindNote:options('spec',before)},409);
 assert.equal((await db.prepare("SELECT COUNT(*) n FROM bids WHERE post_id=?").bind(empty).first()).n,0);
 pass('concurrent fifth-bid note gate rolls back the loser and its notification; changed/withdrawn context cannot revive comparison; JPY precision');
 const pager=voter(),token=pager.slice('value_voter='.length);
 for(let n=0;n<14;n++){
  const postId=randomUUID(),noteId=randomUUID();
  await db.batch([
   db.prepare("INSERT INTO posts(id,title,ask,ask_minor,currency,category) VALUES(?,?,1,100,'CNY','闲置好物')").bind(postId,'Private pagination fixture '+n),
   db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at) VALUES(?,?,?,1,100,'2026-01-01 00:00:00')").bind(noteId,postId,token),
   db.prepare("INSERT INTO blind_estimate_notes VALUES(?,0,'limits',90,100)").bind(noteId)]);
 }
 const p1=await list(pager),p2=await call('/api/me/estimates/notes?page=1',{cookie:pager});
 assert.equal(p1.items.length,12);assert.equal(p1.more,true);assert.equal(p2.items.length,2);assert.equal(p2.more,false);
 assert.equal(new Set([...p1.items,...p2.items].map(x=>x.id)).size,14);
 await call('/api/me/estimates/notes?owner='+randomUUID(),{cookie:pager,expect:400});
 pass('private notebook pagination is deterministic for same-second bids; no owner or arbitrary filter can select another notebook');
 if(process.env.RUN_BROWSER==='1'){
  const target=await mk('Browser blind note fixture');const ch=spawn('python3',['scripts/blind-notes-browser.py',String(await mf.ready),target],{stdio:'inherit'});
  assert.equal(await new Promise((ok,no)=>{ch.once('close',ok);ch.once('error',no)}),0);
  pass('real browser sealed note, no storage/URL leaks, separate estimate identity and voluntary deletion');
 }
}
