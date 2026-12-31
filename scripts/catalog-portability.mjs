import {nativeDb} from './native-catalog-db.mjs';
// Called only by upgrade-acceptance with its disposable local Wrangler ledger.
// No network services, user backup paths or paid-provider credentials are accepted.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {spawnSync,spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import manifest from '../src/release-manifest.js';

const origin='http://127.0.0.1';
const q=randomUUID(),a=randomUUID(),note=randomUUID(),closed=randomUUID();
const title='临时合成：借帐篷还是租帐篷？',reply='临时合成：先检查能否防雨';
const marker='owner-only-synthetic-not-for-public-reading',key='life/synthetic-fixture.webp';
const bytes=Uint8Array.of(82,73,70,70,0,0,0,0,87,69,66,80); // opaque fixture bytes, not a product photograph
const tables=[...Object.keys(manifest.tables),'d1_migrations'];
async function snapshot(read){
  const snap={};for(const table of tables){
    const rows=await read('SELECT * FROM "'+table+'"');
    snap[table]=rows.map(row=>JSON.stringify(Object.fromEntries(Object.entries(row).sort(([a],[b])=>a.localeCompare(b))))).sort();
  }return snap;
}
const clean=s=>!s.includes(marker)&&!s.includes(key)&&!s.includes('"attempt"')&&!s.includes('"owner_hash"');
async function reads(dispatch,haveMedia=true){
 const result=[];
 async function call(path,status=200,{method='GET',identity=false,host=origin}={}){
   const response=await dispatch(new Request(host+path,{method,headers:identity?{Cookie:'value_owner=synthetic-invalid; value_voter=fixture','Authorization':'Bearer dummy'}:{}}));
   assert.equal(response.status,status,method+' '+path);assert.equal(response.headers.get('Set-Cookie'),null,path);
   let value;if(method==='HEAD')value=null;else if(response.headers.get('content-type')?.includes('json'))value=await response.json();
   else value=Buffer.from(await response.arrayBuffer()).toString('base64');
   assert(clean(JSON.stringify(value)),path);
   return {value,reader:response.headers.get('X-Worther-Life-Reader'),loc:response.headers.get('Location'),desk:response.headers.get('X-Worther-Public-Takedown'),cache:response.headers.get('Cache-Control')};
 }
 const paths=[
   ['/api/life/circles',200],['/api/life/circles?q='+encodeURIComponent('帐篷'),200],['/api/life/feed?scope=standalone',200],
   ['/api/life/pulse',200],['/api/life/notes/'+q,200],['/api/life/feed?root='+q,200],['/api/life/notes/'+a,200],
   ['/api/life/notes/'+q+'/cover',302],['/api/life/notes/'+a+'/photo',haveMedia?200:404],['/api/life/notes/'+closed,404],
   ['/api/life/notes/'+closed+'/photo',404],['/api/life/feed?root='+closed,404],['/api/life/notes/'+closed+'/cover',404],['/api/life/feed?bad=1',400]
 ];
 for(const [path,status] of paths){
   const v=await call(path,status);assert.equal(v.reader,'catalog');assert.equal(v.desk,'takedown@example.invalid');assert.equal(v.cache,'no-store');
   assert.deepEqual(v,await call(path,status,{identity:true}));result.push(v);
 }
 const opening=Buffer.from((await call('/life/n/'+q+'?lang=en',200,{identity:true})).value,'base64').toString();assert(opening.includes('<h1>'+title+'</h1>')&&!opening.includes(reply)&&clean(opening));assert(!opening.split('</head>')[0].includes(title));
 assert.equal((await call('/life/n/'+q,200,{method:'HEAD'})).value,null);await call('/life/n/'+closed,404);await call('/life/n/'+q,503,{host:'http://outside.invalid'});
 assert.equal(result[0].value.items.length,1);assert.equal(result[0].value.items[0].id,q);
 assert.equal(result[2].value.items[0].id,note);assert.equal(result[4].value.replies,1);assert.equal(result[4].value.voices,1);
 assert.equal(result[5].value.items[0].title,reply);assert.equal(result[6].value.photo,haveMedia?'/api/life/notes/'+a+'/photo':null);assert.equal(result[7].loc,origin+'/cover-art/v1/camp.jpg');
 if(haveMedia)assert.equal(result[8].value,Buffer.from(bytes).toString('base64'));
 assert.equal((await call('/api/life/notes/'+q+'/cover',302,{method:'HEAD'})).loc,result[7].loc);
 for(const [path,method] of [['/api/me/life','GET'],['/api/admin/life/flags','GET'],['/api/life/circles','POST'],['/api/life/notes','POST'],['/api/life/notes/'+a,'DELETE'],['/api/life/notes/'+q+'/flag','POST'],['/api/life/notes/'+a+'/photo','HEAD'],['/api/life/unknown','GET'],['/api/me/identity','GET']]){
   const v=await call(path,503,{method,identity:true});if(method!=='HEAD')assert.equal(v.value.error,'RELEASE_READ_ONLY');assert.equal(v.reader,null)
 }
 const wrong=await call('/api/life/circles',503,{host:'http://alias.localhost'});assert.equal(wrong.value.error,'RELEASE_READ_ONLY');
 return result;
}
export async function catalogRehearsal({root,temp,config,cfgHome,dbName,worker,start,context,pass}){
 const opt={PUBLIC_LIFE_READER_HOST:'127.0.0.1',PUBLIC_LIFE_TAKEDOWN_EMAIL:'takedown@example.invalid'};
 const closedRes=await context().dispatchFetch(origin+'/api/life/circles');assert.equal(closedRes.status,503);
 let db=await start(opt,true),mf=context();
 const publicStatus=await (await mf.dispatchFetch(origin+'/api/readiness')).json();assert.equal(publicStatus.lifeReading,true);assert.equal(publicStatus.releaseMode,'catalog');
 const hiddenTitle='Never display withdrawn fixture';
 const insert=db.prepare("INSERT INTO life_notes(id,attempt,owner_hash,kind,topic,lane,title,story,mood,root_id,angle,photo_key,cover_key,state) VALUES(?,?,?,?,'open-roam','roam',?,'local-only fixture','again',?,?,?,?,?)");
 await db.batch([[q,'question',title,null,'',null,'camp','visible'],[a,'note',reply,q,'alternative',key,'','visible'],[note,'note','另一条临时独立实测',null,'',null,'','visible'],[closed,'question',hiddenTitle,null,'',null,'camp','withdrawn']]
   .map(([id,k,t,r,angle,photo,cover,state])=>insert.bind(id,randomUUID(),marker,k,t,r,angle,photo,cover,state)));
 // Real app semantics: a pruned milestone must not make old cursors overtake future events.
 await db.prepare("INSERT INTO discovery_events(seq,token,post_id,milestone) VALUES(9001,'synthetic-pruned','legacy-visible','20')").run();
 await db.prepare("DELETE FROM discovery_events WHERE token='synthetic-pruned'").run();
 const seqRows=rows=>Object.fromEntries(rows.filter(r=>tables.includes(r.name)).map(r=>[r.name,r.seq]).sort(([a],[b])=>a.localeCompare(b)));
 const seqSql='SELECT name,seq FROM sqlite_sequence';
 const sourceSeq=seqRows((await db.prepare(seqSql).all()).results);assert.equal(sourceSeq.discovery_events,9001);
 const bucket=await mf.getR2Bucket('MEDIA');await bucket.put(key,bytes);
 const inspect=()=>snapshot(sql=>db.prepare(sql).all().then(r=>r.results));
 const before=await inspect();const dispatch=req=>mf.dispatchFetch(req.url,{method:req.method,headers:req.headers,redirect:'manual'});
 const expected=await reads(dispatch);
 // A burst of anonymous readers and duplicate reloads must never bootstrap users, rates or analytics.
 const returns=await Promise.all(Array.from({length:12},()=>dispatch(new Request(origin+'/api/life/notes/'+q))));for(const r of returns){assert.equal(r.status,200);await r.arrayBuffer()}
 assert.deepEqual(await inspect(),before);assert.deepEqual(new Uint8Array(await (await bucket.get(key)).arrayBuffer()),bytes);
 pass('exact-host opt-in: current public questions, first-hand replies, covers and protected photos stay readable; identities, private/write routes and other hosts stay closed; complete row snapshots unchanged');
 if(process.env.RUN_BROWSER==='1'){
  const p=spawn('python3',[join(root,'scripts/catalog-reader-browser.py'),String(await mf.ready),q,title,reply],{stdio:'inherit'});assert.equal(await new Promise((ok,no)=>{p.once('exit',ok);p.once('error',no)}),0);
  assert.deepEqual(await inspect(),before);
 }
 await mf.dispose();
 // Logical export by Wrangler itself, NOT a provider-internal DB path or a raw WAL copy.
 const file=join(temp,'temporary-synthetic-export.sql'),nativePath=join(temp,'restored.sqlite');
 const run=spawnSync(process.execPath,[join(root,'node_modules/wrangler/bin/wrangler.js'),'d1','export',dbName,'--local','--output',file,'--config',config],{cwd:temp,encoding:'utf8',maxBuffer:4*1024*1024,env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false',XDG_CONFIG_HOME:cfgHome}});
 assert.equal(run.status,0,run.stdout+'\n'+run.stderr);const writer=new DatabaseSync(nativePath);
 try{writer.exec('PRAGMA foreign_keys=ON; BEGIN IMMEDIATE;');writer.exec(await readFile(file,'utf8'));writer.exec('COMMIT;');
  assert.equal(Object.values(writer.prepare('PRAGMA integrity_check').get())[0],'ok');
  assert.equal(writer.prepare('PRAGMA foreign_key_check').all().length,0);
  // Equal rows alone cannot prove cursor continuity. Check source counters
  // directly; refuse the restore rather than inventing new high-water marks.
  assert.deepEqual(seqRows(writer.prepare(seqSql).all()),sourceSeq,'AUTOINCREMENT high-water marks differ');

 }finally{writer.close()}
 const restored=new DatabaseSync(nativePath,{readOnly:true});try{
  restored.exec('PRAGMA query_only=ON');assert.throws(()=>restored.exec("UPDATE life_notes SET title='blocked' WHERE 0"),/readonly|read-only/i);
  const frozen=await snapshot(sql=>restored.prepare(sql).all());assert.deepEqual(frozen,before,'local D1 and restored SQLite rows / complete migration ledger differ');
  const module=await import('data:text/javascript;base64,'+Buffer.from(worker).toString('base64'));
  const stored={get:async k=>k===key?{body:bytes.slice()}:null};
  const serve=(req,media=stored)=>module.default.fetch(req,{...opt,DB:nativeDb(restored),...(media?{MEDIA:media}:{})});
  const status=await (await serve(new Request(origin+'/api/readiness'))).json();assert.deepEqual(status,publicStatus);
  assert.deepEqual(await reads(serve),expected,'different response on independent read-only native SQLite');
  await reads(req=>serve(req,null),false);
  for(const config of [{},{PUBLIC_LIFE_READER_HOST:'127.0.0.1'},{...opt,PUBLIC_LIFE_TAKEDOWN_EMAIL:'test@example.invalid?bcc=extra'},{...opt,PUBLIC_LIFE_READER_HOST:'*'}]){
   const off=await module.default.fetch(new Request(origin+'/api/life/circles'),{DB:nativeDb(restored),...config});assert.equal(off.status,503);
  }
  assert.deepEqual(await snapshot(sql=>restored.prepare(sql).all()),frozen);
 }finally{restored.close()}
 pass('Wrangler SQL export restored to independent native read-only SQLite: integrity, foreign keys, exact ordered ledger, application rows and pruned-event sequence high-water marks; same real Worker HTTP contract with and without an object store');
 db=await start(opt,true);mf=context();
 await db.prepare("UPDATE life_notes SET state='withdrawn' WHERE id=?").bind(q).run();
 for(const path of ['/life/n/'+q,'/life/n/'+a,'/api/life/notes/'+q,'/api/life/notes/'+a,'/api/life/notes/'+a+'/photo','/api/life/notes/'+q+'/cover','/api/life/feed?root='+q]){
  const r=await mf.dispatchFetch(origin+path);assert.equal(r.status,404,path);assert.equal(r.headers.get('cache-control'),'no-store');
 }
 assert(!(await (await mf.dispatchFetch(origin+'/api/life/feed')).json()).items.some(v=>v.id===a));
 assert.equal((await (await mf.dispatchFetch(origin+'/api/life/circles')).json()).items.length,0);
 pass('withdrawal on the authoritative DB removes parent, replies, photo and cover on subsequent requests, including old share URLs');
}
