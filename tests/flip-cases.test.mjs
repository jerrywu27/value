import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {CASES,SCOPE,findCase,cleanShelf,shareCase,caseFromHash,dayIndex} from "../public/flip-cases.js";
test("six original editorial cases, two different factual lenses for each, exact bilingual category coverage",()=>{
 assert.equal(CASES.length,6);assert.equal(new Set(CASES.map(x=>x.id)).size,6);
 for(const [lens] of Object.entries(SCOPE))assert.equal(CASES.filter(x=>x.lens===lens).length,2);
 for(const c of CASES){assert.ok(/^[a-z-]{1,40}$/.test(c.id));assert.equal(c.angles.length,2);assert.notDeepEqual(c.angles[0].lesson,c.angles[1].lesson);
 for(const a of [c.title,c.brief,...c.angles.flatMap(a=>[a.q,a.detail,a.lesson])]){assert.equal(a.length,2);assert.ok(a.every(v=>typeof v==="string"&&v.trim().length>2));}}
});
test("same-case link removes search/hash/private context and invalid choices never select a case",()=>{
 const id=CASES[2].id,u=shareCase("https://example.org/?x=private#item=hidden","en",id);assert.equal(u,"https://example.org/play/case/"+id+"?lang=en");assert.equal(caseFromHash("#case="+id),CASES[2]);
 for(const s of ["__proto__","constructor","","small-poster&choice=1","small-poster/..","%73mall-poster",null,{}]){assert.equal(findCase(s),null);assert.equal(shareCase("https://example.org","en",s),null);assert.equal(caseFromHash("#case="+String(s)),null);}
});
test("pocket notebook contains only whitelisted case IDs; no individual answers or amounts",()=>{const ids=CASES.map(c=>c.id);for(const bad of ["{","{}","null","1",'"secret"'])assert.deepEqual(cleanShelf(bad),[]);assert.deepEqual(cleanShelf(JSON.stringify([null,ids[0],{angle:1},"private text",...ids,999,...ids])),ids);});
test("local calendar rotates all cases without locking prior ones; UTC+8 boundary",()=>{const base=Date.parse("2026-12-26T15:59:59.999Z");assert.equal(dayIndex(base+1),(dayIndex(base)+1)%6);assert.equal(new Set(Array.from({length:6},(_,i)=>dayIndex(base+i*86400000))).size,6);});
test("editorial module has no network, payment, content submission or analytics path",async()=>{const js=await readFile(new URL("../public/flip-desk.js",import.meta.url),"utf8");assert.doesNotMatch(js,/fetch\s*\(|XMLHttpRequest|sendBeacon|\/api\/|innerHTML|insertAdjacentHTML/);});
