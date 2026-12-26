import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyDuel({db,mf,pass}){
 async function seed(title){
  const id=randomUUID();await db.prepare("INSERT INTO posts(id,title,category,currency,ask,ask_minor,evidence_description,evidence_context) VALUES(?,?,'闲置好物','CNY',98765,9876500,'无包装的便携款','used')").bind(id,title).run();
  for(const [i,value] of [80,90,100,110,120].entries())await db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at) VALUES(?,?,?,?,?,?)").bind(randomUUID(),id,randomUUID(),value,value*100,'2025-01-01 00:00:0'+i).run();
  return id;
 }
 const source=await seed("Duel sample keyboard"),browser=await seed("Duel browser bicycle"),stale=await seed("Duel stale fixture");
 const prefix='/api/practice/duels';
 async function raw(path,method='GET',body,cookie='',ip='203.0.113.201'){
  const headers={'CF-Connecting-IP':ip};if(cookie)headers.Cookie=cookie;
  if(body){headers['Content-Type']='application/json';body=JSON.stringify(body);}
  const r=await mf.dispatchFetch('http://localhost'+path,{method,headers,body});const data=await r.json();return {r,data};
 }
 const metrics=()=>db.prepare("SELECT (SELECT COUNT(*) FROM bids) bids,(SELECT COUNT(*) FROM post_views) views,(SELECT COUNT(*) FROM discovery_events) events,(SELECT SUM(votes) FROM posts) votes").first();
 const before=await metrics();
 const host=await raw(prefix,'POST',{round:source+'~0',guess:'103.00'});
 assert.equal(host.r.status,201,JSON.stringify(host.data));
 const id=host.data.id,hostCookie=host.r.headers.get('set-cookie').split(';')[0];
 assert.match(host.r.headers.get('set-cookie'),/Path=\/api\/practice\/duels\/[a-f0-9]{32}; Max-Age=\d+; HttpOnly; Secure; SameSite=Lax/);
 assert.match(id,/^[a-f0-9]{32}$/);assert.equal(host.data.role,'host');assert.equal(host.data.result,undefined);assert.equal(host.data.card.title,'Duel sample keyboard');
 assert.equal(host.r.headers.get('cache-control'),'no-store');assert.equal(host.r.headers.get('x-robots-tag'),'noindex, nofollow');assert.equal(host.r.headers.get('referrer-policy'),'no-referrer');
 const publicBefore=await raw(prefix+'/'+id);assert.equal(publicBefore.data.role,'visitor');assert.equal(publicBefore.data.result,undefined);assert.equal(publicBefore.r.headers.get('set-cookie'),null);
 assert.equal((await raw(prefix+'/'+id+'/join','POST',{guess:'100'},hostCookie,'203.0.113.202')).r.status,403);
 const races=await Promise.all([raw(prefix+'/'+id+'/join','POST',{guess:'125.00'},'','203.0.113.203'),raw(prefix+'/'+id+'/join','POST',{guess:'140.00'},'','203.0.113.204')]);
 assert.deepEqual(races.map(x=>x.r.status).sort(),[201,409]);const guest=races.find(x=>x.r.status===201),guestCookie=guest.r.headers.get('set-cookie').split(';')[0];
 assert.equal(guest.data.result.outcome,'other');assert.equal(guest.data.result.medianMinor,10000);assert.equal(guest.data.role,'guest');
 const h=await raw(prefix+'/'+id,'GET',undefined,hostCookie);
 assert.deepEqual(h.data.result,{outcome:'closer',band:'near',medianMinor:10000,count:5});
 assert.deepEqual((await raw(prefix+'/'+id)).data,{id,state:'complete',role:'visitor'});
 const persisted=await db.prepare('SELECT * FROM practice_duels WHERE id=?').bind(id).first();
 assert.equal(persisted.host_score,3);assert.ok([25,40].includes(persisted.guest_score));assert.ok(!Object.keys(persisted).some(k=>k.includes('guess')||k.includes('voter')||k.includes('owner')));
 assert.ok(!JSON.stringify(persisted).includes(hostCookie.split('=')[1]));
 assert.equal((await raw(prefix+'/'+id+'/join','POST',{guess:'100'},guestCookie,'203.0.113.205')).r.status,409);
 assert.equal((await raw(prefix+'/'+id,'DELETE')).r.status,404);
 assert.equal((await raw(prefix+'/'+id,'DELETE',undefined,guestCookie,'203.0.113.206')).r.status,200);
 assert.equal((await raw(prefix+'/'+id,'GET',undefined,hostCookie)).r.status,404);
 assert.deepEqual(await metrics(),before);
 pass('real two-party challenge, atomic competing guests, cookie-scoped results, no opponent amount/score, no bid/view/event/analytics writes; own withdrawal');
 const start=await raw(prefix,'POST',{round:stale+'~0',guess:'100'},'','203.0.113.207');assert.equal(start.r.status,201);
 const staleId=start.data.id,staleCookie=start.r.headers.get('set-cookie').split(';')[0];
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(stale).run();
 assert.deepEqual((await raw(prefix+'/'+staleId)).data,{error:'DUEL_UNAVAILABLE'});
 assert.equal((await raw(prefix+'/'+staleId+'/join','POST',{guess:'100'},'','203.0.113.208')).r.status,404);
 await db.prepare("UPDATE posts SET status='active' WHERE id=?").bind(stale).run();
 assert.equal((await raw(prefix+'/'+staleId,'GET',undefined,staleCookie)).r.status,404);
 // Expiry is an access gate, not a countdown. Expired rows are pruned on subsequent creations.
 const expired='0'.repeat(32);await db.prepare("INSERT INTO practice_duels(id,post_id,context_version,reference_minor,reference_count,host_hash,host_score,expires_at) VALUES(?,?,0,10000,5,?,1,?)").bind(expired,source,'1'.repeat(64),Math.floor(Date.now()/1000)-1).run();
 assert.equal((await raw(prefix+'/'+expired)).r.status,404);
 assert.equal((await raw(prefix+'/'+staleId,'DELETE',undefined,staleCookie,'203.0.113.209')).r.status,200);
 const again=await raw(prefix,'POST',{round:source+'~0',guess:'100'},'','203.0.113.210');assert.equal(again.r.status,201);
 assert.equal(await db.prepare('SELECT id FROM practice_duels WHERE id=?').bind(expired).first(),null);
 for(let i=0;i<10;i++)assert.equal((await raw(prefix,'POST',{round:'bad',guess:'100'},'','203.0.113.211')).r.status,400);
 assert.equal((await raw(prefix,'POST',{round:source+'~0',guess:'100'},'','203.0.113.211')).r.status,429);
 // Fill the current sample's bounded capacity with disposable rows; no real bids added.
 const expiry=Math.floor(Date.now()/1000)+1800;
 await db.batch(Array.from({length:119},()=>db.prepare("INSERT INTO practice_duels(id,post_id,context_version,reference_minor,reference_count,host_hash,host_score,expires_at) VALUES(?,?,0,10000,5,?,1,?)").bind(randomUUID().replace(/-/g,''),source,'2'.repeat(64),expiry)));
 assert.equal((await raw(prefix,'POST',{round:source+'~0',guess:'100'},'','203.0.113.212')).r.status,409);
 await db.prepare("DELETE FROM practice_duels WHERE post_id=? AND host_hash=?").bind(source,'2'.repeat(64)).run();
 pass('hidden/restored version invalidation, stale participant withdrawal, privacy expiry, bounded cleanup, create rate ceiling and replay rejection');
 if(process.env.RUN_BROWSER==='1'){
  const p=spawn('python3',['scripts/duel-browser.py',String(await mf.ready),browser,source],{stdio:'inherit'});
  assert.equal(await new Promise((resolve,reject)=>{p.once("close",resolve);p.once("error",reject)}),0);
  pass('actual two independent mobile browsers, private completion and anonymous share card, third browser privacy, reduced-motion and withdrawal');
 }
}
