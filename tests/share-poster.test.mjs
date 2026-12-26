import test from "node:test";import assert from "node:assert/strict";
import {posterURL,posterModel,qrMatrix} from "../public/share-poster.js";
import {comparisonBand} from "../public/poster-trigger.js";
const base="https://example.test",tok="xxxx-yyyy~12";
test("poster links only public playground, round and estimate invitation; strip any private input",()=>{
 const make=option=>posterURL(base,"zh-CN",option);
 assert.equal(new URL(make({kind:"playground",q:"private"})).hash,"#playground");
 for(const kind of ["practice","duel","solo-result","duel-result"]){
  const u=new URL(make({kind,round:tok,demo:true,duelId:"x-secret",guess:9999,control:"private"}));
  assert.equal(u.pathname,"/");assert.equal(u.searchParams.get("lang"),"zh-CN");
  const [route,params]=u.hash.split("?");assert.equal(route,kind.startsWith("duel")?"#duel":"#practice");
  assert.deepEqual(Object.fromEntries(new URLSearchParams(params)),{round:tok,demo:"1"});
  assert.ok(!u.href.includes("private")&&!u.href.includes("9999")&&!u.href.includes("x-secret"));
 }
 const inv=new URL(make({kind:"estimate",id:"post_X"}));assert.equal(inv.pathname,"/share/post_X");assert.equal(inv.searchParams.get("invite"),"1");
 for(const option of [{kind:"unrecognized"},{kind:"practice",round:"token&guess=1"},{kind:"duel",round:"a~01"},{kind:"practice",round:"a~0",demo:"yes"},{kind:"playground",demo:true},{kind:"estimate",id:"../../private"}])assert.throws(()=>make(option));
 assert.throws(()=>posterURL("https://name:password@example.test","en",{kind:"playground"}));
});
test("poster only projects safe static copy, local time, broad opt-in own band and exact public URL",()=>{
 const now=Date.parse("2027-01-01T00:00:00Z"),option={kind:"duel-result",round:tok,band:"wide",demo:true,title:"PRIVATE_TITLE",median:887766,guess:223344,role:"host",outcome:"winner",secret:"SECRET",duelId:"HIDDENROOM",verify:()=>true};
 const m=posterModel({origin:base,locale:"zh-CN",option,sandbox:true,now});const json=JSON.stringify(m);
 assert.equal(m.timestamp,"2027-01-01 08:00 UTC+8");assert.match(m.scope,/隔离模拟/);assert.match(m.band,/36%/);assert.match(m.expiry,/无法撤回/);
 for(const prohibited of ["PRIVATE_TITLE","887766","223344","SECRET","HIDDENROOM","winner","verify","role"])assert.ok(!json.includes(prohibited),prohibited);
 assert.throws(()=>posterModel({origin:base,option,sandbox:false,now}));assert.throws(()=>posterModel({origin:base,option:{...option,band:"winner"},sandbox:true,now}));
 assert.equal(posterModel({origin:base,option:{kind:"practice",round:tok,band:"wide"},now}).band,null);
 assert.match(posterModel({origin:base,locale:"en",option:{kind:"estimate",id:"post_X"},sandbox:true,now}).scope,/SANDBOX/);
});
test("local relative difference bands match duel rounding at exact edges and extreme values",()=>{
 assert.equal(comparisonBand(1000,1000),"near");assert.equal(comparisonBand(1054,1000),"near");assert.equal(comparisonBand(1055,1000),"close");
 assert.equal(comparisonBand(1155,1000),"apart");assert.equal(comparisonBand(1355,1000),"wide");
 assert.equal(comparisonBand(1e9,1),"wide");assert.throws(()=>comparisonBand(10,0));
});
test("QR encodes bounded same-origin ASCII URL entirely offline with deterministic square modules",()=>{
 const url=posterURL(base,"en",{kind:"duel-result",round:"somewhere-abcdefghijklmnopqrstuvwxyz~99",band:"near"});
 const matrix=qrMatrix(url);assert.deepEqual(matrix,qrMatrix(url));assert.ok(matrix.length>=21&&matrix.length<=177);
 assert.equal((matrix.length-17)%4,0);assert.ok(matrix.every(row=>row.length===matrix.length&&row.every(v=>typeof v==="boolean")));
 assert.notDeepEqual(matrix,qrMatrix(url.replace("99","98")));assert.equal(matrix[0][0],true);
});
