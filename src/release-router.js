import {fieldPage,isField} from './field-page.js';
import {entryId,entryOpening} from './life-opening.js';
import {readableLifePath,publicLifeRead} from './life-reader.js';
import app,{json,readinessState,releasePolicy,publicTakedown,lifeReaderHost,migrationLedgerComplete,isAdminRequest} from "./index.js";

// A production candidate starts in a deliberately limited catalog mode. Only
// audited, side-effect-free reads run before the operator enables public writes.
const basicReads=new Set(["/api/health","/api/catalog","/api/config","/robots.txt"]);
function publicRead(url) {
  return url.pathname==="/api/posts"||/^\/api\/posts\/[^/]+$/.test(url.pathname)||
    (url.pathname==="/api/discover"&&url.searchParams.get("sort")!=="for-you"&&!["eligible","accepting"].includes(url.searchParams.get("reveal")))||
    (url.pathname==="/api/community"&&!["suggested","waiting","first"].includes(url.searchParams.get("mode")))||
    /^\/(?:share|creator|media)\//.test(url.pathname)||/^\/sitemap(?:-[a-z]+(?:-\d+)?)?\.xml$/.test(url.pathname);
}
// Expose only reads: no request identity, mutations, transactions or R2 put/delete.
// SQL is fixed in life-reader/publicQuestions; bind() accepts values only.
function readFacade(db) {
  function statement(s){return {bind:(...args)=>statement(s.bind(...args)),first:()=>s.first(),all:()=>s.all()}}
  return {prepare:sql=>statement(db.prepare(sql))};
}
export async function productionFetch(request,env) {
  const url=new URL(request.url),get=request.method==="GET",path=url.pathname;
  if(path.startsWith("/api/practice-demo/")||path.startsWith("/api/practice-duel-demo/"))return json({error:"NOT_FOUND"},404);
  if(get&&path==="/api/readiness") {
    const r=await readinessState(env,true,url.hostname);
    return json(r,r.error?503:200);
  }
  if(get&&path==="/api/admin/release-preflight"){
    const auth=await isAdminRequest(request,env);
    if(!auth.configured)return json({error:"ADMIN_NOT_CONFIGURED"},503);
    if(!auth.authorized)return json({error:"UNAUTHORIZED"},401);
    const schema=await readinessState(env,true,url.hostname),config=releasePolicy(env,url.hostname);
    const ledger=await migrationLedgerComplete(env.DB);
    return json({schemaReady:schema.ready,checks:schema.checks||{},ledgerComplete:ledger,
      configuration:config.checks,mediaConfigured:config.mediaConfigured,releaseMode:schema.releaseMode,
      note:"Configuration presence and schema metadata only; verify actual isolated resources, challenge execution and backup/restore separately."});
  }
  // Static files still work while SQL is unavailable. Do not accidentally route
  // a dynamic share, sitemap, media or API write to the asset fallback.
  if(entryId(path)||isField(path)){
    // Same operator, host, ledger and catalog policy as the existing public life reader.
    const canCheck=lifeReaderHost(env,url.hostname)||releasePolicy(env,url.hostname).enabled;
    const state=canCheck?await readinessState(env,true,url.hostname):null;
    const db=state?.lifeReading||state?.releaseMode==='public'?readFacade(env.DB):null;
    if(isField(path))return fieldPage(request,false,db,{readOnly:state?.releaseMode!=='public',takedown:state?.lifeReading?publicTakedown(env):null});
    return entryOpening(request,false,db);
  }
  const dynamic=path.startsWith("/api/")||/^\/(?:share|creator|media)\//.test(path)||path.startsWith("/sitemap");
  if(!dynamic||(get&&basicReads.has(path)))return app.fetch(request,env);
  // If not explicitly open, never call an endpoint that might write even a
  // rate-limit row; a GET method by itself is not proof of a read-only operation.
  const policy=releasePolicy(env,url.hostname);
  const life=lifeReaderHost(env,url.hostname)&&readableLifePath(url,request.method);
  if(!policy.enabled&&!life&&!(get&&publicRead(url)))return json({error:"RELEASE_READ_ONLY"},503);
  const status=await readinessState(env,true,url.hostname);
  if(life&&status.lifeReading===true){
    try{
      const res=await publicLifeRead(request.url,request.method,readFacade(env.DB),env.MEDIA&&{get:key=>env.MEDIA.get(key)},json);
      const out=new Response(res.body,res);out.headers.set("Cache-Control","no-store");out.headers.set("X-Worther-Life-Reader","catalog");out.headers.set("X-Worther-Public-Takedown",publicTakedown(env));return out;
    }catch{return json({error:"READ_UNAVAILABLE"},503)}
  }
  if(status.releaseMode==="public"||(status.ready&&get&&publicRead(url)))return app.fetch(request,env);
  return json({error:"RELEASE_READ_ONLY"},503);
}
