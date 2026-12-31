import assert from 'node:assert/strict';import {randomUUID,createHash} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyCall({db,call,mf,pass}){
 const id=randomUUID(),other=randomUUID(),oc='value_owner='+id,owner=createHash('sha256').update(id).digest('hex'),url='/api/me/museum/desk';
 await call(url,{expect:401});await call(url+'?owner=anything',{cookie:oc,expect:400});await call(url+'?before=no',{cookie:oc,expect:400});
 const r=await mf.dispatchFetch('http://localhost'+url,{headers:{cookie:oc}});assert.equal(r.headers.get('set-cookie'),null);assert.match(r.headers.get('cache-control'),/no-store/);assert.deepEqual((await r.json()).items,[]);
 const row=(id,title,facts)=>db.prepare("INSERT INTO posts(id,title,category,ask,ask_minor,owner_hash,evidence_description,votes,created_at) VALUES(?,?,'技能服务',8181,818100,?,?,70,'2025-01-03 00:00:00')").bind(id,title,owner,facts);
 const ids=Array.from({length:10},(_,i)=>'call-'+id+'-'+i);
 await db.batch(ids.map((v,i)=>row(v,'候场合成 '+i,i?'测试过三种尺寸':'')));
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(ids[9]).run();
 const before=()=>db.prepare('SELECT (SELECT COUNT(*) FROM museum_entries) shows,(SELECT COUNT(*) FROM bids) bids,(SELECT COUNT(*) FROM post_views) views,(SELECT TOTAL(views) FROM posts) totals').first(),snap=await before();
 const page=()=>call(url,{cookie:oc}),one=await page(),two=await call(url+'?before='+encodeURIComponent(one.next),{cookie:oc});
 assert.equal(one.items.length,8);assert.equal(two.items.length,1);assert.equal(two.next,null);assert.equal(two.items[0].stage,'needs-evidence');assert.equal(new Set([...one.items,...two.items].map(r=>r.id)).size,9);assert.ok(one.items.every(r=>r.stage==='waiting'&&r.count===0));assert.ok(!JSON.stringify(one).includes(owner)&&!JSON.stringify(one).includes('8181')&&!JSON.stringify(one).includes('候场合成 9'));assert.deepEqual((await call(url,{cookie:'value_owner='+other})).items,[]);assert.deepEqual(await before(),snap);
 pass('private staging: real capped counts not cached votes; stable keyset, hidden and other-owner isolation, no price or identity, zero post/bid/view writes');
 for(let n=1;n<=5;n++){for(let k=0;k<6;k++)await db.prepare('INSERT INTO bids(id,post_id,voter_id,amount_minor,amount) VALUES(?,?,?,1200,12)').bind(randomUUID(),ids[n],randomUUID()).run();}
 const find=async n=>(await page()).items.find(r=>r.id===ids[n]);
 const enter=async n=>{const p=await call('/api/me/posts/'+ids[n]+'/museum',{cookie:oc});return call('/api/me/posts/'+ids[n]+'/museum',{method:'PUT',cookie:oc,body:{revision:p.revision,version:p.version,lens:0},ip:'192.0.2.231'})};
 assert.equal((await find(1)).count,5);assert.equal((await find(1)).stage,'ready');for(let n=1;n<=3;n++)await enter(n);assert.equal((await find(1)).stage,'exhibiting');assert.equal((await find(4)).stage,'full');
 await db.prepare('UPDATE posts SET practice_first_context=NULL WHERE id=?').bind(ids[5]).run();assert.equal((await find(5)).stage,'changed');
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(ids[2]).run();assert.equal((await find(4)).stage,'ready');assert.equal((await page()).slots,2);
 pass('five actual independent estimates do not enter a post; explicit permission, quota across all pages, unrecoverable evidence history and withdrawals are distinct');
 if(process.env.RUN_BROWSER==='1'){const p=spawn('python3',['scripts/museum-call-browser.py',String(await mf.ready)],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{p.once('exit',ok);p.once('error',no)}),0);pass('actual mobile observation → confirmed publish → private desk → real blind invitations → opt-in wall and withdrawal; protected drafts and existing listings');}
}
