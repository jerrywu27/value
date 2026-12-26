import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyDossier({db,call,mf,pass}){
 let serial=0;
 const make=async(title,currency='CNY',ctx='used',votes=5)=>{
  const owner='value_owner='+randomUUID(),id=(await call('/api/posts',{method:'POST',expect:201,cookie:owner,ip:'203.0.113.'+(50+serial++),body:{title,ask:'973521',category:'闲置好物',currency,evidence:{description:'DossierQuartz tactile spec',context:ctx,limits:'case missing'}}})).id;
  await db.batch(Array.from({length:votes},(_,i)=>db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,?,?)').bind(randomUUID(),id,randomUUID(),20+i*10,(20+i*10)*(currency==='JPY'?1:100))));
  return id;
 };
 const src=await make("DossierQuartz source"),p1=await make("DossierQuartz peer A"),p2=await make("DossierQuartz peer B"),p3=await make("DossierQuartz peer C"),foreign=await make("DossierQuartz USD","USD"),other=await make("DossierQuartz new","CNY","new"),pending=await make("DossierQuartz pending","CNY","used",4);
 const old=await make("DossierQuartz legacy");await db.prepare("UPDATE posts SET practice_first_context=NULL WHERE id=?").bind(old).run();
 const token=x=>x+"~0",path=(source,peers=[],q='dossierquartz tactile',check='')=>{
  const p=new URLSearchParams({source:token(source)});for(const x of peers)p.append('peer',token(x));if(peers.length)p.set('q',q);if(check)p.set('check',check);return '/api/value-dossier?'+p;
 };
 const before=await db.prepare("SELECT (SELECT COUNT(*) FROM post_views) views,(SELECT COUNT(*) FROM bids) bids,(SELECT COUNT(*) FROM api_rate_limits) rates").first();
 const data=await call(path(src,[p1,p2,p3]));assert.equal(data.source.count,5);assert.equal(data.source.medianMinor,4000);assert.deepEqual(data.summary,{posts:3,lowerMinor:4000,medianMinor:4000,upperMinor:4000});
 assert.equal(data.source.evidenceStatus,'consistent');assert.deepEqual(Object.keys(data.source).sort(),['id','version','title','category','currency','subcategory','description','limitations','context','postedAt','evidenceStatus','count','medianMinor','lowerMinor','upperMinor'].sort());
 assert.match(data.check,/^[a-f0-9]{64}$/);assert.match(data.checkedAt,/T.*Z$/);
 assert.ok(!JSON.stringify(data).includes("973521"));
 const same=await call(path(src,[p3,p1,p2],' TACTILE  DossierQuartz  tactile ',data.check));
 assert.equal(same.check,data.check);assert.equal((await call(path(src,[p1]))).summary,null);
 assert.equal((await call(path(old))).source.evidenceStatus,'unknown');
 assert.deepEqual(await db.prepare("SELECT (SELECT COUNT(*) FROM post_views) views,(SELECT COUNT(*) FROM bids) bids,(SELECT COUNT(*) FROM api_rate_limits) rates").first(),before);
 for(const candidate of [foreign,other,pending,old,randomUUID()])assert.deepEqual(await call(path(src,[candidate]),{expect:409}),{error:'DOSSIER_SCOPE_UNAVAILABLE'});
 await call(path(pending),{expect:409});await call(path(src,[p1],'unmatched query'),{expect:409});
 const response=await mf.dispatchFetch('http://localhost'+path(src));assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(response.headers.get('set-cookie'),null);
 await call(path(src,[p1])+'&ask=599',{expect:400});await call(path(src,[p1,p1]),{expect:400});
 await db.prepare('INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,?,?)').bind(randomUUID(),p1,randomUUID(),100,10000).run();
 assert.deepEqual(await call(path(src,[p1,p2,p3],'dossierquartz tactile',data.check),{expect:409}),{error:'DOSSIER_REFERENCE_CHANGED'});
 const fresh=await call(path(src,[p1,p2,p3]));assert.notEqual(fresh.check,data.check);assert.equal(fresh.peers.find(r=>r.id===p1).count,6);
 pass('public threshold, single snapshot evidence trace, explicit same-spec currency/condition/version and canonical checksum; no usage writes or private fields');
 if(process.env.RUN_BROWSER==='1'){
   const child=spawn('python3',['scripts/dossier-browser.py',String(await mf.ready),src,p1,p2,p3],{stdio:'inherit'});
   assert.equal(await new Promise((r,j)=>{child.once("close",r);child.once("error",j)}),0);
   pass('actual Chinese mobile and English desktop dossier, research selection, verified clipboard and local PDF, stale/network redaction');
 }
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(p1).run();
 assert.deepEqual(await call(path(src,[p1,p2,p3]),{expect:409}),{error:'DOSSIER_SCOPE_UNAVAILABLE'});
 await db.prepare("UPDATE posts SET status='active' WHERE id=?").bind(p1).run();await call(path(src,[p1,p2,p3]),{expect:409});
 await db.prepare("UPDATE posts SET title='DossierQuartz changed title' WHERE id=?").bind(src).run();
 await call(path(src),{expect:409});
 const version=(await db.prepare("SELECT note_context_version ver FROM posts WHERE id=?").bind(src).first()).ver;
 const changed=await call('/api/value-dossier?source='+src+'~'+version);assert.equal(changed.source.evidenceStatus,'changed');
 await call('/api/value-dossier?'+new URLSearchParams({source:src+'~'+version,peer:token(p2),q:'DossierQuartz tactile'}),{expect:409});
 pass('hidden/restored sample and changed source never resurrect old scoped reports; fresh source-only explicitly flags revised evidence');
}
