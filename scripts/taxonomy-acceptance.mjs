import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {spawn} from 'node:child_process';
export async function verifyTaxonomy({db,mf,call,pass}){
 const owner='value_owner='+randomUUID(),peer='value_owner='+randomUUID(),watcher='value_owner='+randomUUID(),ip='192.0.2.185';
 const publish=async(subcategory,currency='CNY',expect=201,category='闲置好物')=>call('/api/posts',{method:'POST',cookie:owner,ip,expect,
  body:{title:'FacetQuartz model '+randomUUID().slice(0,5),ask:'500',category,currency,evidence:{context:'used',description:'32GB 蓝轴'},...(subcategory===undefined?{}:{subcategory})}});
 const query=(subcategory,category='闲置好物')=>call('/api/discover?'+new URLSearchParams({q:'FacetQuartz',category,...(subcategory===undefined?{}:{subcategory})}),{ip});
 const detail=id=>call('/api/posts/'+id,{ip});
 const taxonomy=(id,cookie=owner,expect=200)=>call('/api/me/posts/'+id+'/taxonomy',{cookie,ip,expect});
 const change=(id,body,expect=200,cookie=owner)=>call('/api/me/posts/'+id+'/taxonomy',{method:'PUT',cookie,ip,body,expect});
 const searches='/api/me/searches';
 const save=(filters,expect=201)=>call(searches,{method:'POST',cookie:watcher,ip,body:{filters},expect});
 const broad={q:'FacetQuartz',category:'闲置好物',currency:'CNY'};
 const old=await save(broad);
 const identical=await save({...broad,subcategory:''},200);assert.equal(identical.rule.id,old.rule.id);assert.equal(identical.created,false);
 const digital=await save({...broad,subcategory:'goods-digital'});
 assert.notEqual(digital.rule.id,old.rule.id);
 await save({...broad,subcategory:'service-tech'},400);
 const legacy=await publish(),a=await publish('goods-digital'),b=await publish('goods-home'),c=await publish('goods-digital','USD');
 await publish('service-tech','CNY',400);
 assert.equal((await query()).total,4);assert.equal((await query('goods-digital')).total,2);assert.equal((await query('unclassified')).total,1);
 await call('/api/discover?'+new URLSearchParams({subcategory:'goods-digital'}),{ip,expect:400});
 await call('/api/discover?'+new URLSearchParams({category:'闲置好物',subcategory:'service-tech'}),{ip,expect:400});
 assert.equal((await detail(a.id)).subcategory,'goods-digital');assert.equal((await detail(legacy.id)).subcategory,undefined);
 const sums=await call(searches,{cookie:watcher,ip});assert.equal(sums.rules.find(r=>r.id===old.rule.id).unread,3);assert.equal(sums.rules.find(r=>r.id===digital.rule.id).unread,1);
 await taxonomy(a.id,peer,404);await change(a.id,{subcategory:'goods-home',revision:0},404,peer);
 pass('stable old canonical subscriptions and URLs, explicit unclassified, parent-bound leaves, real discovery and new-alert matches, owner isolation');
 const before=await taxonomy(a.id),events=(await db.prepare('SELECT COUNT(*) n FROM discovery_events').first()).n;
 const raw=async(subcategory)=>mf.dispatchFetch('http://localhost/api/me/posts/'+a.id+'/taxonomy',{method:'PUT',headers:{cookie:owner,'CF-Connecting-IP':ip,'Content-Type':'application/json'},body:JSON.stringify({subcategory,revision:before.revision})});
 const race=await Promise.all([raw('goods-tools'),raw('goods-sport')]);assert.deepEqual(race.map(x=>x.status).sort(),[200,409]);
 const after=await taxonomy(a.id);assert.equal(after.revision,before.revision+1);assert.equal(after.prior,0);
 assert.equal((await db.prepare('SELECT COUNT(*) n FROM discovery_events').first()).n,events);
 // Reclassification breaks old comparable evidence only after actual bids exist.
 for(const id of [a.id,b.id,c.id,legacy.id])await db.batch(Array.from({length:5},()=>db.prepare("INSERT INTO bids(id,post_id,voter_id,amount,amount_minor) VALUES(?,?,?,200,20000)").bind(randomUUID(),id,randomUUID())));
 const filter=(subcategory)=>call('/api/market/research?'+new URLSearchParams({q:'FacetQuartz 32GB',category:'闲置好物',currency:'CNY',context:'used',...(subcategory?{subcategory}:{})}),{ip});
 assert.equal((await filter('goods-home')).items[0].id,b.id);
 const priorContext=await db.prepare('SELECT note_context_version,evidence_revision FROM posts WHERE id=?').bind(b.id).first();
 const changeAfter=await change(b.id,{subcategory:'goods-digital',revision:0});assert.equal(changeAfter.prior,1);
 const newContext=await db.prepare('SELECT note_context_version,evidence_revision FROM posts WHERE id=?').bind(b.id).first();
 assert.ok(newContext.note_context_version>priorContext.note_context_version);assert.notEqual(newContext.evidence_revision,priorContext.evidence_revision);
 const shown=await detail(b.id);assert.equal(shown.evidence.priorEstimates,true);
 const narrowed=await filter('goods-digital');assert.equal(narrowed.items.length,0);assert.equal(narrowed.coverage.revised,1);assert.equal(narrowed.summary,null);
 assert.equal((await filter('unclassified')).items[0].id,legacy.id);
 // No old bid, peer amount, or private owner fields returned by taxonomy.
 assert.deepEqual(Object.keys(changeAfter).sort(),['category','prior','revision','subcategory','title'].sort());
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(b.id).run();
 assert.ok(!(await query('goods-digital')).posts.some(p=>p.id===b.id));await taxonomy(b.id,owner,404);
 pass('concurrent taxonomy revision, no invented alert event, old-estimate warning, same-currency study excludes edited and hidden items');
 if(process.env.RUN_BROWSER==='1'){
  const child=spawn('python3',['scripts/taxonomy-browser.py',String(await mf.ready),legacy.id,owner.slice(12)],{stdio:'inherit'});
  assert.equal(await new Promise((ok,no)=>{child.once("close",ok);child.once("error",no)}),0);
  pass('actual mobile bilingual publication draft, hierarchical discovery, deep-link search and creator editing without losing state');
 }
}
