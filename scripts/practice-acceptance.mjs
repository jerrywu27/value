import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyPractice({db,mf,call,pass}){
 const id=randomUUID(),peer=randomUUID(),bad=randomUUID(),hint=randomUUID(),closed=randomUUID();
 async function source(id,title='便携机械键盘',currency='CNY'){
  await db.prepare("INSERT INTO posts(id,title,ask,ask_minor,currency,category,votes,views,evidence_description) VALUES(?,?,800,80000,?,'闲置好物',87,23,'蓝轴、无包装')").bind(id,title,currency).run();
 }
 async function vote(id,minor,at){
  await db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at) VALUES(?,?,?,100,?,?)").bind(randomUUID(),id,randomUUID(),minor,'2025-01-01 00:00:'+at).run();
 }
 const card=(tok,expect=200)=>call('/api/practice/card?round='+encodeURIComponent(tok),{expect});
 const reveal=(tok,expect=200)=>call('/api/practice/reveal?round='+encodeURIComponent(tok),{expect});
 const tokenFor=async id=>id+'~'+(await db.prepare("SELECT note_context_version n FROM posts WHERE id=?").bind(id).first()).n;
 for(const [i,title,currency] of [[id],[peer,'旧相机','JPY'],[bad],[hint,'售价 888 元'],[closed]])await source(i,title,currency);
 for(const x of [id,peer,bad,hint,closed])for(const [i,price] of [100,200,300,400,500,600].entries()){
  if(x===bad&&i>=4)continue;await vote(x,price,String(Math.min(i,4)).padStart(2,'0'));}
 const target=await tokenFor(id),other=await tokenFor(peer);
 const metrics=()=>db.prepare("SELECT p.views,p.votes,(SELECT COUNT(*) FROM bids WHERE post_id=p.id) bids,(SELECT COUNT(*) FROM post_views WHERE post_id=p.id) seen,(SELECT COUNT(*) FROM discovery_events) feed,(SELECT COUNT(*) FROM api_rate_limits) rates FROM posts p WHERE id=?").bind(id).first();
 const before=await metrics();const prompt=await card(target);
 assert.deepEqual(Object.keys(prompt).sort(),['category','context','currency','description','limits','round','title'].sort());
 assert.deepEqual(await reveal(target),{round:target,source:id,medianMinor:350,count:6});
 const res=await mf.dispatchFetch('http://localhost/api/practice/card?round='+target);assert.equal(res.headers.get('set-cookie'),null);assert.equal(res.headers.get('cache-control'),'no-store');
 assert.deepEqual(await metrics(),before);await vote(id,999999,'05');assert.equal((await reveal(target)).medianMinor,350);
 await card(await tokenFor(bad),404);await reveal(await tokenFor(hint),404);
 await call('/api/practice/card?round='+target+'&guess=88',{expect:400});await call('/api/practice/reveal?round='+target+'&round='+target,{expect:400});
 await call('/api/practice/deck?price=5',{expect:400});await call('/api/practice/reveal?round='+target,{method:'POST',body:{price:99},expect:405});
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(closed).run();
 assert.deepEqual(await card(closed+'~0',404),{error:'ROUND_UNAVAILABLE'});
 await db.prepare("UPDATE posts SET status='active' WHERE id=?").bind(closed).run();
 await reveal(await tokenFor(closed),404);await card(closed+'~0',404);
 await db.prepare("UPDATE posts SET title='更新的原帖标题' WHERE id=?").bind(hint).run();
 await card(await tokenFor(hint),404);await db.prepare('UPDATE posts SET practice_first_context=NULL WHERE id=?').bind(hint).run();await card(await tokenFor(hint),404);
 pass('read-only replay with real five-identity threshold, immutable earliest-second comparison, withheld source and invalidated changed/hidden evidence');
 if(process.env.RUN_BROWSER==='1'){
   const child=spawn('python3',['scripts/practice-browser.py',String(await mf.ready),target,other],{stdio:'inherit'});
   assert.equal(await new Promise((ok,no)=>{child.once("close",ok);child.once("error",no)}),0);
   pass('actual mobile and desktop practice, share, revisit, local history deletion and network/empty/revocation states');
 }
}
