import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyInvitation({db,mf,call,pass}){
 const owner='value_owner='+randomUUID(),id=(await call('/api/posts',{method:'POST',cookie:owner,ip:'192.0.2.186',expect:201,body:{title:'InviteFixture Mark 734231',ask:'181811.34',category:'闲置好物',currency:'CNY',evidence:{description:'Version A — blue switch',context:'used'}}})).id;
 const path='/api/invitation/'+id,bidPath='/api/posts/'+id+'/bids';
 for(let i=0;i<4;i++)await db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,100,7654321)").bind(randomUUID(),id,randomUUID()).run();
 const prompt=await call(path);assert.deepEqual(Object.keys(prompt).sort(),['id','title','category','subcategory','currency','description','limits','context','changedEvidence','version','imageUrls','state','factorOpen'].sort());
 const count=()=>db.prepare('SELECT COUNT(*) n FROM bids WHERE post_id=?').bind(id).first();assert.equal((await count()).n,4);
 assert.equal((await call(path,{cookie:owner})).state,'owner');
 const meta=await mf.dispatchFetch('http://localhost/share/'+id+'?invite=1&lang=en');assert.equal(meta.status,200);assert.equal(meta.headers.get('cache-control'),'no-store');const html=await meta.text();
 assert.match(html,/#invite=/);assert.doesNotMatch(html,/734231|181811|7654321|owner_hash|value_owner/);
 const baseStats=await db.prepare('SELECT (SELECT COUNT(*) FROM post_views WHERE post_id=?) seen,(SELECT COUNT(*) FROM api_rate_limits) limits').bind(id).first();
 const pure=await mf.dispatchFetch('http://localhost'+path);assert.equal(pure.headers.get('set-cookie'),null);assert.equal(pure.headers.get('cache-control'),'no-store');
 assert.deepEqual(await db.prepare('SELECT (SELECT COUNT(*) FROM post_views WHERE post_id=?) seen,(SELECT COUNT(*) FROM api_rate_limits) limits').bind(id).first(),baseStats);
 const peer='value_voter='+randomUUID(),send=(version,cookie,expect,ip)=>call(bidPath,{method:'POST',cookie,expect,ip,body:{amount:'192.34',invitationContext:version}});
 await send(prompt.version,owner,403,'192.0.2.187');
 await db.prepare("UPDATE posts SET title='InviteFixture Version B' WHERE id=?").bind(id).run();
 assert.deepEqual(await send(prompt.version,peer,409,'192.0.2.188'),{error:'INVITATION_CHANGED'});
 assert.equal((await count()).n,4);
 const next=await call(path);assert.ok(next.version>prompt.version);
 const fifth=await send(next.version,peer,201,'192.0.2.188');assert.equal(fifth.votes,5);assert.equal(fifth.revealed,true);
 assert.equal((await call(path,{cookie:peer})).state,'submitted');
 assert.equal((await call(path)).state,'open');assert.equal((await call(path)).median,undefined);
 await send(next.version,peer,409,'192.0.2.188');assert.equal((await count()).n,5);
 assert.equal((await db.prepare("SELECT COUNT(*) n FROM creator_notifications WHERE post_id=? AND type='new_reveal'").bind(id).first()).n,1);
 // A fresh anonymous user arriving on an already revealed post still gets no prices.
 const fresh='value_voter='+randomUUID();await call(path,{cookie:fresh});const post=await call('/api/posts/'+id);assert.ok(post.median>0&&post.ask>0);
 await send(next.version,fresh,201,'192.0.2.189');
 assert.equal((await count()).n,6);
 await call(path+'?price=99',{expect:400});
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(id).run();
 await call(path,{expect:404});assert.equal((await mf.dispatchFetch('http://localhost/share/'+id+'?invite=1')).status,404);
 await db.prepare("UPDATE posts SET status='active' WHERE id=?").bind(id).run();
 await send(next.version,'value_voter='+randomUUID(),409,'192.0.2.190');
 assert.equal((await count()).n,6);
 pass('blind invitation metadata and reads never reveal prices or create metrics; real bid dedupe/owner protection, threshold, stale evidence and hidden/restore checks');
 if(process.env.RUN_BROWSER==='1'){
  const b=spawn('python3',['scripts/invitation-browser.py',String(await mf.ready),id],{stdio:'inherit'});
  assert.equal(await new Promise((resolve,reject)=>{b.once("close",resolve);b.once("error",reject)}),0);
  pass('actual narrow first-visit, publication-to-share, separate browser invited bid, safe return, revealed spoiler suppression, stale evidence and weak-feed independence');
 }
}
