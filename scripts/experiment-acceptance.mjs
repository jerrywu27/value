import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyExperiments({db,mf,call,pass}){
 const owner='value_owner='+randomUUID(),other='value_owner='+randomUUID(),ip='192.0.2.177';
 const mk=async title=>(await call('/api/posts',{method:'POST',body:{title,category:'闲置好物',currency:'CNY',ask:'210'},cookie:owner,expect:201,ip})).id;
 const make=(postId,cookie=owner,expect=201,days=7)=>call('/api/me/experiments/start',{method:'POST',body:{postId,action:'evidence',days},cookie,expect,ip});
 const action=(id,op,cookie=owner,expect=200)=>call('/api/me/experiments/action',{method:'POST',body:{id,op},cookie,expect,ip});
 const list=(cookie=owner)=>call('/api/me/experiments',{cookie,ip});
 const now=(await db.prepare("SELECT unixepoch() AS n").first()).n,D=86400;
 async function view(p,t){await db.prepare("INSERT INTO post_views(post_id,viewer_id,viewed_at) VALUES(?,?,?)").bind(p,randomUUID(),t*1000).run();}
 async function bid(p,t){await db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor,created_at) VALUES(?,?,?,777,77700,datetime(?,'unixepoch'))").bind(randomUUID(),p,randomUUID(),t).run();}
 const p=await mk('Experiment alpha');await db.prepare("UPDATE posts SET created_at=datetime(?,'unixepoch'),views=9999,votes=99 WHERE id=?").bind(now-20*D,p).run();
 for(const t of [now-8*D,now-2*D,now-D,now+8*D]){await view(p,t);await bid(p,t)}
 const req=await make(p);let row=(await list()).items.find(r=>r.id===req.id);
 assert.deepEqual(row.baseline,{full:true,views:2,bids:2});assert.deepEqual(row.followup,{views:0,bids:0});assert.equal(row.readyToFinish,false);
 assert.ok(!JSON.stringify(row).includes('77700'));assert.ok(!('amount'in row));assert.equal(row.endAt-row.startedAt,7*D);
 assert.deepEqual(await list(other),{items:[],more:false});await make(p,other,404);await action(req.id,'cancel',other,404);
 await make(p,owner,409);await action(req.id,'complete',owner,409);await action(req.id,'delete',owner,404);
 await view(p,now-3*D);await bid(p,now-3*D);row=(await list()).items.find(r=>r.id===req.id);assert.equal(row.baseline.views,2);
 await action(req.id,'cancel');assert.equal((await action(req.id,'cancel')).state,'cancelled');await action(req.id,'delete');
 pass('experiment frozen real timestamped history, no cached counters or prices, same length, no early completion, idempotent cancel, owner isolation');
 const race=await mk('Fresh experiment race');
 const raw=(path,body)=>mf.dispatchFetch('http://localhost'+path,{method:'POST',body:JSON.stringify(body),headers:{cookie:owner,'CF-Connecting-IP':ip,'Content-Type':'application/json'}});
 const pair=await Promise.all([1,2].map(()=>raw('/api/me/experiments/start',{postId:race,action:'title',days:7})));
 assert.deepEqual(pair.map(r=>r.status).sort(),[201,409]);const active=await pair.find(r=>r.status===201).json();
 let r=(await list()).items.find(x=>x.id===active.id);assert.equal(r.baseline.full,false);
 await db.prepare("UPDATE posts SET evidence_description='new facts' WHERE id=?").bind(race).run();
 r=(await list()).items.find(x=>x.id===active.id);assert.equal(r.furtherChange,true);
 await db.prepare("UPDATE posts SET status='hidden',creator_paused=1 WHERE id=?").bind(race).run();r=(await list()).items.find(x=>x.id===active.id);assert.deepEqual(r,{id:active.id,state:'interrupted',available:false});
 await db.prepare("UPDATE posts SET status='active',creator_paused=0 WHERE id=?").bind(race).run();
 await action(active.id,'complete',owner,409);await action(active.id,'delete');
 pass('concurrent starts, insufficient prior history, changes detected, pause interruption and no resurrection on restoration');
 // Time advancement fixture represents an observation opened eight days earlier.
 // Never change any production or remote clock; all events below are synthetic.
 const q=await mk('Completed period fixture'),start=now-8*D,due=start+7*D,done=randomUUID();
 await db.prepare("UPDATE posts SET created_at=datetime(?,'unixepoch') WHERE id=?").bind(now-40*D,q).run();
 await db.prepare("INSERT INTO creator_experiments(id,post_id,action,days,started_at,baseline_full,baseline_views,baseline_bids,start_context) VALUES(?,?,'gallery',7,?,1,25,5,(SELECT note_context_version FROM posts WHERE id=?))").bind(done,q,start,q).run();
 for(let i=0;i<26;i++)await view(q,start+100+i);for(let i=0;i<7;i++)await bid(q,start+200+i);
 for(const t of [start-1,start,due-1,due,due+1]){await view(q,t);await bid(q,t)}
 r=(await list()).items.find(x=>x.id===done);assert.equal(r.readyToFinish,true);assert.deepEqual(r.followup,{views:28,bids:9});
 const finish=await Promise.all([1,2].map(()=>raw('/api/me/experiments/action',{id:done,op:'complete'})));assert.deepEqual(finish.map(x=>x.status),[200,200]);
 await view(q,start+300);await bid(q,start+300);r=(await list()).items.find(x=>x.id===done);assert.equal(r.state,'completed');assert.deepEqual(r.followup,{views:28,bids:9});assert.equal(r.elapsedSeconds,7*D);
 await assert.rejects(db.prepare("UPDATE creator_experiments SET follow_views=0 WHERE id=?").bind(done).run());
 pass('fixed half-open windows, due-only concurrent completion, exactly-on-boundary events, frozen final counts despite later data');
 // Real recovery/rotation of the original creator. The row is bound to the post's
 // stable owner_hash, not a UUID session or any voter identity.
 const prep=await call('/api/me/recovery-code/prepare',{method:'POST',cookie:owner,body:{},ip});
 const activate=await raw('/api/me/recovery-code',{replacement:prep.code,saved:true});assert.equal(activate.status,200,await activate.clone().text());
 const session=activate.headers.get('set-cookie').split(';')[0];assert.equal((await list(session)).items.find(x=>x.id===done).state,'completed');
 await call('/api/me/experiments',{cookie:owner,expect:401,ip});
 await call('/api/me/experiments?owner=secret',{cookie:session,expect:400,ip});
 pass('experiment history persists through verified creator session rotation, old cookie denied, arbitrary owner parameter rejected');
 if(process.env.RUN_BROWSER==='1'){
  const browserDue=randomUUID();
  await db.prepare("INSERT INTO creator_experiments(id,post_id,action,days,started_at,baseline_full,baseline_views,baseline_bids,start_context) VALUES(?,?,'intake',7,?,1,1,1,(SELECT note_context_version FROM posts WHERE id=?))").bind(browserDue,q,start,q).run();
  const resp=await call('/api/posts',{method:'POST',body:{title:'Browser experiment fixture',category:'闲置好物',currency:'CNY',ask:'25'},cookie:session,expect:201,ip});
  const child=spawn('python3',['scripts/experiment-browser.py',String(await mf.ready),resp.id,session.slice('value_owner='.length),done,browserDue],{stdio:'inherit'});
  assert.equal(await new Promise((ok,no)=>{child.once('close',ok);child.once('error',no)}),0);pass('real narrow creator workflow start, view recorded scope, cancel/delete; final result displayed to recovered identity');
 }
}
