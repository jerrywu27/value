// Actual Worker entry point, Wrangler LOCAL migration ledger, disposable data.
// Never reads production configuration or invokes a remote command.
import assert from "node:assert/strict";
import {readFile,readdir,writeFile,mkdir,mkdtemp,copyFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {fileURLToPath} from "node:url";
import {createHash,randomUUID} from "node:crypto";
import {spawn,spawnSync} from "node:child_process";
import {buildSync} from "esbuild";
import {Miniflare,convertV4MiniflareOptions} from "miniflare";
import {catalogRehearsal} from "./catalog-portability.mjs";
import manifest from "../src/release-manifest.js";

const root=fileURLToPath(new URL("../",import.meta.url));
const baseline=JSON.parse(await readFile(join(root,"scripts/legacy-baseline.json"),"utf8"));
const baseNames=Object.keys(baseline.migrations);
const temp=await mkdtemp(join(tmpdir(),"worther-upgrade-"));
const config=join(temp,"wrangler.json");
const state=join(temp,".wrangler","state"),legacy=join(temp,"legacy"),cfgHome=join(temp,"config");
const id="00000000-0000-4000-8000-000000000002",dbName="disposable-upgrade-only";
const admin="synthetic-release-check-admin-token-only";
const site="synthetic-site-key",secret="synthetic-secret-unused-in-network";
const validBindings={PUBLIC_WRITES_ENABLED:"true",ADMIN_TOKEN:admin,TURNSTILE_REQUIRED:"true",
  TURNSTILE_SITE_KEY:site,TURNSTILE_SECRET_KEY:secret,TURNSTILE_HOSTNAME:"localhost"};
const worker=buildSync({entryPoints:[join(root,"src/worker.js")],bundle:true,format:"esm",loader:{".sql":"text"},write:false}).outputFiles[0].text;
let mf,count=0;
function pass(message){console.log("PASS U"+(++count)+": "+message)}
async function apply(dir){
  await writeFile(config,JSON.stringify({name:"upgrade-local-only",main:join(root,"src/index.js"),compatibility_date:"2025-01-01",
    d1_databases:[{binding:"DB",database_name:dbName,database_id:id,migrations_dir:dir}]}));
  const r=spawnSync(process.execPath,[join(root,"node_modules/wrangler/bin/wrangler.js"),"d1","migrations","apply",dbName,"--local","--persist-to",state,"--config",config],
    {cwd:root,encoding:"utf8",maxBuffer:8*1024*1024,env:{...process.env,CI:"true",WRANGLER_SEND_METRICS:"false",XDG_CONFIG_HOME:cfgHome}});
  if(r.status!==0)throw Error("Local-only upgrade failed: "+r.stdout+"\n"+r.stderr);
}
async function start(bindings={},media=false){
  if(mf)await mf.dispose();
  mf=new Miniflare(convertV4MiniflareOptions({name:"upgrade-local-only",modules:true,script:worker,compatibilityDate:"2025-01-01",host:"127.0.0.1",port:0,
    resourcePersistencePath:join(state,"v3"),d1Databases:{DB:id},bindings,...(media?{r2Buckets:["MEDIA"]}:{}),
    assets:{directory:join(root,"public"),binding:"ASSETS",routerConfig:{has_user_worker:true,static_routing:{user_worker:["/api/*","/play/case","/play/case/*","/museum","/museum/*","/life","/life/*"]}}}}));
  return await mf.getD1Database("DB");
}
async function call(path,{method="GET",body,cookie,auth,expect=200,host="localhost"}={}){
  const headers={"CF-Connecting-IP":"192.0.2.221"};if(cookie)headers.cookie=cookie;if(auth)headers.authorization="Bearer "+auth;
  if(body!==undefined){headers["Content-Type"]="application/json";body=JSON.stringify(body)}
  const res=await mf.dispatchFetch("http://"+host+path,{method,headers,body});
  const content=await res.text();
  assert.equal(res.status,expect,method+" "+path+" "+content.slice(0,180));
  return {data:JSON.parse(content),headers:res.headers};
}
async function browser(){
  if(process.env.RUN_BROWSER!=="1")return;
  const child=spawn("python3",[join(root,"scripts/release-browser.py"),String(await mf.ready)],{stdio:"inherit"});
  assert.equal(await new Promise(resolve=>child.on("exit",resolve)),0);
}
async function limitedContributionBrowser(){
  if(process.env.RUN_BROWSER!=="1")return;
  const p=spawn("python3",[join(root,"scripts/release-truth-browser.py"),String(await mf.ready),"limited"],{stdio:"inherit"});
  assert.equal(await new Promise((ok,no)=>{p.once("exit",ok);p.once("error",no)}),0);
}
const oldVoter=randomUUID(),oldViewer=randomUUID();
try {
  await mkdir(legacy);await mkdir(cfgHome);
  for(const [name,hash] of Object.entries(baseline.migrations)){
    const original=join(root,"migrations",name);
    assert.equal(createHash("sha256").update(await readFile(original)).digest("hex"),hash);
    await copyFile(original,join(legacy,name));
  }
  assert.deepEqual(manifest.migrations,(await readdir(join(root,"migrations"))).sort());
  await apply(legacy);
  let db=await start({...validBindings,PUBLIC_LIFE_READER_HOST:"localhost",PUBLIC_LIFE_TAKEDOWN_EMAIL:"takedown@example.invalid"});
  await call("/api/practice-demo/deck",{expect:404});
  const ledger=async()=> (await db.prepare("SELECT name FROM d1_migrations ORDER BY id").all()).results.map(r=>r.name);
  assert.deepEqual(await ledger(),baseNames);
  // Main's schema is the verified baseline, not a claim about the deployed DB.
  const posts=[
    ["legacy-visible","Legacy public","闲置好物",120,12,5,"active","2026-01-01 00:00:00"],
    ["legacy-wait","Legacy waiting","技能服务",777,2,1,"active","2026-01-02 00:00:00"],
    ["legacy-hidden","Legacy hidden","奇怪需求",900,0,0,"hidden","2026-01-03 00:00:00"],
    ["legacy-deleted","Legacy deleted","闲置好物",200,0,0,"deleted","2026-01-04 00:00:00"]];
  await db.batch(posts.map(p=>db.prepare("INSERT INTO posts(id,title,category,ask,views,votes,status,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(...p)));
  const bidRows=[];
  for(let i=0;i<5;i++)bidRows.push(["historic-bid-"+i,"legacy-visible",i===0?oldVoter:randomUUID(),i===0?null:randomUUID(),80+i*10,"2026-01-01 01:00:0"+i]);
  const pendingVoter=randomUUID();
  bidRows.push(["historic-wait","legacy-wait",randomUUID(),pendingVoter,400,"2026-01-02 02:00:00"]);
  await db.batch(bidRows.map(b=>db.prepare("INSERT INTO bids(id,post_id,visitor_id,voter_id,amount,created_at) VALUES(?,?,?,?,?,?)").bind(...b)));
  await db.prepare("INSERT INTO post_views(post_id,visitor_id,created_at) VALUES ('legacy-visible',?,'2026-01-01 12:34:56')").bind(oldViewer).run();
  await call("/api/life/circles",{expect:503});
  const r=(await call("/api/readiness")).data;
  assert.equal(r.ready,false);assert.equal(r.releaseMode,"catalog");assert.equal(r.checks.catalog,true);
  const cat=(await call("/api/catalog")).data;
  assert.deepEqual(cat.items.map(x=>x.title).sort(),["Legacy public","Legacy waiting"]);
  assert.ok(cat.items.every(x=>Object.keys(x).sort().join(",")==="category,title,views"));
  const invite=await mf.dispatchFetch("http://localhost/play/case/small-poster?lang=en");assert.equal(invite.status,200);
  assert.equal(invite.headers.get("set-cookie"),null);assert.match(await invite.text(),/who gets the final say/);
  const rejected=await mf.dispatchFetch("http://localhost/play/case/small-poster",{method:"POST"});assert.equal(rejected.status,405);
  await call("/api/posts",{method:"POST",body:{title:"blocked",ask:1,category:"闲置好物"},expect:503});
  await call("/api/posts",{expect:503});
  await call("/api/invitation/legacy-visible",{expect:503});
  await call("/api/valuation-factors/legacy-visible",{expect:503});
  await call("/api/value-dossier?source=legacy-visible~0",{expect:503});
  await call("/api/practice/lineup",{expect:503});
  await call("/api/topics",{expect:503});
  await call("/api/life/circles",{expect:503});
  await call("/api/life/circles",{method:"POST",body:{},expect:503});
  await call("/api/life/feed",{expect:503});
  await call("/api/life/notes",{method:"POST",body:{},expect:503});
  await call("/api/admin/life/flags",{expect:503});
  await call("/api/me/museum/desk",{expect:503});
  await call("/api/museum/rooms/second-life",{expect:503});
  await call("/api/museum/tour/stops?ids="+"a".repeat(32),{expect:503});
  await call("/api/topics/post?id=legacy-visible",{expect:503});
  await call("/api/practice/duels",{method:"POST",body:{round:"legacy-visible~0",guess:"100"},expect:503});
  await call("/api/practice-duel-demo/deck",{expect:404});
  const unauthorized=await call("/api/admin/release-preflight",{expect:401});assert.equal(unauthorized.data.error,"UNAUTHORIZED");
  const pre=(await call("/api/admin/release-preflight",{auth:admin})).data;
  assert.equal(pre.ledgerComplete,false);assert.equal(pre.releaseMode,"catalog");
  assert.ok(!JSON.stringify(pre).includes(admin)&&!JSON.stringify(pre).includes(secret)&&!JSON.stringify(pre).includes(oldVoter));
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM posts").first()).n,4);
  await limitedContributionBrowser();
  pass("verified main migration bytes, populated legacy baseline, safe catalog and blocked legacy writes even when configured");
  await mf.dispose();mf=null;
  await apply(join(root,"migrations"));
  db=await start({});
  assert.deepEqual(await ledger(),manifest.migrations);
  const afterPosts=(await db.prepare("SELECT id,title,category,ask,views,votes,status,created_at,currency,ask_minor,owner_hash FROM posts ORDER BY id").all()).results;
  for(const old of posts){
    const row=afterPosts.find(r=>r.id===old[0]);
    assert.deepEqual(Object.values(row).slice(0,8),old);
    assert.equal(row.currency,"CNY");assert.equal(row.ask_minor,row.ask*100);assert.equal(row.owner_hash,null);
  }
  const afterBids=(await db.prepare("SELECT id,post_id,voter_id,amount,created_at,amount_minor FROM bids ORDER BY id").all()).results;
  assert.equal(afterBids.length,bidRows.length);
  for(const b of bidRows)assert.deepEqual(Object.values(afterBids.find(r=>r.id===b[0])),[b[0],b[1],b[3]||b[2],b[4],b[5],b[4]*100]);
  assert.deepEqual((await db.prepare("SELECT viewer_id,viewed_at FROM post_views WHERE post_id='legacy-visible'").first()),{viewer_id:oldViewer,viewed_at:Date.parse("2026-01-01T12:34:56Z")});
  assert.deepEqual((await db.prepare("PRAGMA foreign_key_check").all()).results,[]);
  pass("all missing migrations applied via real local Wrangler; exact historical records, identifiers, money, timestamps and unclaimed ownership retained");
  const limited=(await call("/api/readiness")).data;
  assert.equal(limited.ready,true);assert.equal(limited.releaseMode,"catalog");
  assert.equal(limited.checks.complete,true);
  assert.equal(limited.checks.discussions,true);
  assert.equal(limited.checks.searches,true);
  await call("/api/me/searches",{expect:503});
  await call("/api/me/searches",{method:"POST",body:{filters:{reveal:"accepting"}},expect:503});
  await call("/api/discover?reveal=accepting",{expect:503});
  await call("/api/me/intents?role=creator",{expect:503});
  await call("/api/me/discussions",{expect:503});
  await call("/api/me/discussions/read",{method:"POST",body:{items:[]},expect:503});
  const listed=(await call("/api/posts")).data;
  assert.ok(listed.every(x=>["legacy-visible","legacy-wait"].includes(x.id)));
  assert.equal((await call("/api/posts/legacy-wait")).data.ask,null);
  assert.equal((await call("/api/posts/legacy-visible")).data.median,100);
  await call("/api/posts/legacy-hidden",{expect:404});
  await call("/api/posts",{method:"POST",body:{title:"No access",ask:1,category:"闲置好物"},expect:503});
  // A GET that issues identity or writes rate-limit counters is not a safe read.
  const denied=await call("/api/me/saved",{expect:503});
  assert.equal(denied.headers.get("set-cookie"),null);
  await call("/api/market/overview",{expect:503});
  await call("/api/me/estimates/notes",{expect:503});
  await call("/api/me/experiments",{expect:503});
  await call("/api/me/posts/legacy-visible/taxonomy",{expect:503});
  await call("/api/me/experiments/start",{method:"POST",body:{},expect:503});
  await call("/api/me/estimates/notes/remove",{method:"POST",body:{id:"fixture"},expect:503});
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM api_rate_limits").first()).n,0);
  pass("fully migrated but gated production exposes intended public reads without any write or identity issuance");
  await browser();
  for(const route of ["/life/circles?lang=zh-CN","/life/?lang=en","/life/check/tent-fit?lang=en"]){
    const read=await mf.dispatchFetch("http://localhost"+route);assert.equal(read.status,200);
    assert.equal(read.headers.get("Set-Cookie"),null);assert.match(await read.text(),/Worther/);
  }
  await limitedContributionBrowser();
  assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM life_notes").first()).n,0);
  pass("catalog-mode life deep links and editorial sheets read without a write; production-style submission policy before entry");
  await catalogRehearsal({root,temp,config,cfgHome,dbName,worker,start,context:()=>mf,pass});
  db=await start({...validBindings,PUBLIC_LIFE_READER_HOST:"localhost",PUBLIC_LIFE_TAKEDOWN_EMAIL:"takedown@example.invalid"});
  const live=(await call("/api/readiness")).data;
  assert.equal(live.ready,true);assert.equal(live.releaseMode,"public");
  const wrongHost=(await call("/api/readiness",{host:"alt.localhost"})).data;
  assert.equal(wrongHost.releaseMode,"catalog");
  await call("/api/posts",{method:"POST",body:{title:"wrong host",ask:1,category:"闲置好物"},host:"alt.localhost",expect:503});
  const good=(await call("/api/admin/release-preflight",{auth:admin})).data;
  assert.equal(good.ledgerComplete,true);assert.equal(good.releaseMode,"public");
  assert.ok(Object.values(good.configuration).every(Boolean));
  assert.ok(!JSON.stringify(good).includes(secret)&&!JSON.stringify(good).includes(site)&&!JSON.stringify(good).includes(admin));
  const badToken=await call("/api/posts",{method:"POST",body:{title:"No Turnstile",ask:1,category:"闲置好物"},expect:400});
  assert.equal(badToken.data.error,"TURNSTILE_REQUIRED");
  const history=(await call("/api/me/estimates",{cookie:"value_voter="+oldVoter})).data;
  assert.equal(history.items[0].myEstimate,80);assert.equal(history.items[0].median,100);assert.equal(history.summary.unread,1);
  const duplicateView=await call("/api/posts/legacy-visible/view",{method:"POST",cookie:"value_viewer="+oldViewer,body:{}});
  assert.equal(duplicateView.data.counted,false);
  assert.equal((await call("/api/me/estimates/read",{method:"POST",cookie:"value_voter="+oldVoter,body:{ids:["legacy-visible"]}})).data.updated,1);
  assert.equal((await call("/api/me/posts",{cookie:"value_owner="+randomUUID()})).data.count,0);
  pass("explicit config + host + full ledger gate enables compatible local business reads/writes while public challenge still enforced");
  // Existence of every table is not a substitute for a complete ledger.
  await db.prepare("DELETE FROM d1_migrations WHERE name=?").bind(manifest.migrations.at(-1)).run();
  const incompleteLedger=(await call("/api/readiness")).data;
  await call("/api/life/circles",{expect:503});assert.equal(incompleteLedger.lifeReading,undefined);
  assert.equal(incompleteLedger.ready,true);assert.equal(incompleteLedger.releaseMode,"catalog");
  await call("/api/posts",{method:"POST",body:{title:"missing ledger",ask:1},expect:503});
  await call("/api/posts/legacy-visible");
  pass("missing ledger entry closes the write gate despite complete schema; public detail remains readable");
  // Omit another dependent table from an otherwise populated disposable copy.
  await db.prepare("DROP TABLE post_comments").run();
  assert.equal((await call("/api/readiness")).data.checks.complete,false);
  await call("/api/me/estimates/read",{method:"POST",cookie:"value_voter="+oldVoter,body:{ids:["legacy-visible"]},expect:503});
  pass("complete schema manifest detects a missing dependency previously overlooked and fails closed");
  console.log("ALL "+count+" UPGRADE / RELEASE GATES PASSED");
} finally {
  try{if(mf)await mf.dispose()}finally{await rm(temp,{recursive:true,force:true})}
}
