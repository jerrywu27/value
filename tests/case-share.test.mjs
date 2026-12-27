import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {CASES,caseInvitation,shareCase} from "../public/flip-cases.js";
import {renderCaseShare,isCaseShare} from "../src/case-share.js";
const base="https://example.test";
const req=(path,method="GET")=>new Request(base+path,{method,headers:{cookie:"value_owner=never-serialize-owner",referer:"https://other.test/never-serialize-referer","x-forwarded-host":"never-serialize-forwarded-host"}});
test("all six editorial first faces and their images have matching English/Chinese metadata and no revealed decisions",async()=>{
 const images=new Set();
 for(const c of CASES)for(const lang of ["zh-CN","en"]){
  const url=shareCase(base,lang,c.id),packet=caseInvitation(c.id,lang),response=renderCaseShare(req(new URL(url).pathname+"?lang="+lang+"&angle=never-serialize-angle&from=chat"));
  const html=await response.text(),head=html.split("</head>")[0];assert.equal(response.headers.get("Content-Language"),lang);assert.equal(response.status,200);
  assert.equal(response.headers.get("Referrer-Policy"),"no-referrer");assert.equal(response.headers.get("Set-Cookie"),null);
  assert.ok(head.includes('property="og:url" content="'+url+'"'));assert.ok(head.includes('rel="canonical" href="'+url+'"'));
  assert.ok(head.includes('property="og:description" content="'+packet.teaser+'"'));assert.ok(head.includes('name="twitter:card" content="summary_large_image"'));
  assert.ok(html.includes('href="/?lang='+lang+'#case='+c.id+'"'));assert.doesNotMatch(html,/<script|never-serialize|from=chat/i);
  for(const a of c.angles)for(const t of [...a.detail,...a.lesson])assert.ok(!html.includes(t),c.id+" leaked its reverse side");
  const path=html.match(/property="og:image" content="https:\/\/example.test([^"]+)"/)[1];images.add(path);
  const png=await readFile(new URL("../public"+path,import.meta.url));assert.equal(png.subarray(1,4).toString(),"PNG");assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[1200,630]);assert.ok(png.length<32768);
 }
 assert.equal(images.size,CASES.length);
});
test("strict IDs and methods; all HEADs bodyless, unknown URLs do not reflect input or fall back to a different case",async()=>{
 for(const path of ["/play/case","/play/case/missing","/play/case/small-poster/","/play/case/%3Ctag%3E","/play/case/constructor","/play/case/small-poster/extra"]){assert.ok(isCaseShare(path));
  for(const method of ["GET","HEAD"]){const r=renderCaseShare(req(path+"?lang=en",method),true);assert.equal(r.status,404);assert.equal(r.headers.get("Cache-Control"),"no-store");assert.equal(r.headers.get("X-Community-Mode"),"sandbox");assert.equal(r.headers.get("Set-Cookie"),null);if(method==="HEAD")assert.equal(await r.text(),"");}}
 assert.equal(isCaseShare("/play/case-study"),false);const path="/play/case/quiet-keyboard";
 for(const method of ["POST","PUT","DELETE","OPTIONS"]){const r=renderCaseShare(req(path,method));assert.equal(r.status,405);assert.equal(r.headers.get("Allow"),"GET, HEAD");}
 for(const s of ["","?lang=de","?lang=en&lang=en","?lang=fr&from=chat"]){const r=renderCaseShare(req(path+s,"HEAD"));assert.equal(r.status,200);assert.equal(r.headers.get("Content-Language"),"zh-CN");assert.equal(await r.text(),"");}
});
