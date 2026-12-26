import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../src/ui/index.source.html",import.meta.url),"utf8");
const section=(start,end)=>{const i=html.indexOf(start),j=html.indexOf(end,i+1);assert.ok(i>=0&&j>i);return html.slice(i,j)};
const policy=section("function requiresOwnerBootstrap(","async function loadTurnstileConfig()");
const parse=new Function(section("function requiresOwnerBootstrap(","async function api(")+";return requiresOwnerBootstrap")();
test("first-action session bootstrapping is scoped to creator writes, never recovery or independent voters",()=>{
  for(const [path,method] of [["/api/posts","POST"],["/api/posts/x/intake","POST"],["/api/me/following","PUT"],["/api/me/saved","PUT"]])assert.equal(parse(path,method),true);
  for(const [path,method] of [["/api/market/research","GET"],["/api/posts/x/intake","GET"],["/api/me/saved","GET"],["/api/me/recovery-code/prepare","POST"],["/api/me/recover","POST"],["/api/me/session/end","POST"],["/api/me/estimates/read","POST"],["/api/me/discussions/read","POST"],["/api/posts/x/bids","POST"],["/api/posts/x/view","POST"]])assert.equal(parse(path,method),false,path);
});
test("pending and catalog states allow only the intended reads before any network or creator handshake",async()=>{
  for(const [pending,catalog,available,path,method,allowed] of [
    [true,true,false,"/api/readiness","GET",true],[true,true,false,"/api/readiness","POST",false],
    [true,true,true,"/api/catalog?q=x","GET",false],[false,true,true,"/api/catalog?q=x","GET",true],
    [false,true,true,"/api/catalog-extra","GET",false],[false,true,true,"/api/catalog","PUT",false],
    [false,true,false,"/api/catalog","GET",false],[false,true,true,"/api/me/saved","GET",false],
    [true,true,false,"/api/posts","POST",false]
  ]){
    let requests=0;const f=new Function("bootPending","catalogOnly","catalogAvailable","fetch","savedLoaded","ensureSavedState",policy+";return api")(pending,catalog,available,async()=>{requests++;return Response.json({ok:true})},false,()=>assert.fail("unexpected identity"));
    if(allowed)assert.deepEqual(await f(path,{method}),{ok:true});else await assert.rejects(()=>f(path,{method}),{code:"RELEASE_READ_ONLY"});
    assert.equal(requests,Number(allowed));
  }
});
test("asset and saved-state requests deduplicate in flight and both allow recovery from a transient failure",async()=>{
  const asset=section("function ensureRouteAsset(name)","const turnstileWidgets");
  let calls=0;const importer=async()=>{if(++calls===1)throw Error("temporarily unavailable")};
  const f=new Function("routeAssetsReady","routeAssetRequests","routeImports",asset+";return ensureRouteAsset")(new Set(),new Map(),{market:importer});
  let first=f("market");assert.equal(first,f("market"));await assert.rejects(first);await f("market");await f("market");assert.equal(calls,2);
  const hydrate=section("function ensureSavedState()","function recentPostIds()");
  const h=new Function('let savedLoaded=false,savedPending=null,calls=0; async function loadSavedState(){if(++calls===1)return false;savedLoaded=true;return true;}'+hydrate+';return {ensureSavedState,n:()=>calls};')();
  const a=h.ensureSavedState();assert.equal(a,h.ensureSavedState());assert.equal(await a,false);assert.equal(await h.ensureSavedState(),true);assert.equal(await h.ensureSavedState(),true);assert.equal(h.n(),2);
});
