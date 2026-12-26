import test from "node:test";
import assert from "node:assert/strict";
import {researchFilter} from "../src/research.js";
import {researchSummary} from "../public/research-math.js";
const good=()=>new URLSearchParams({category:"闲置好物",currency:"CNY",q:"轴体 T2",context:"used",days:"90"});
test("research filters are literal, category-bound and unambiguous",()=>{
  assert.deepEqual(researchFilter(good()).terms,["轴体","T2"]);
  const p=good();p.set("q","  50%  _2  50% ");assert.deepEqual(researchFilter(p).terms,["50%","_2"]);
  for(const [key,value] of [["q"," "],["q","a b c d e"],["q","x\u0000z"],["q","x".repeat(49)],["context","remote"],["category","constructor"],["currency","XXX"],["days","2"],["omit","../x"],["ask","1"]]){
    const x=good();x.set(key,value);assert.equal(researchFilter(x),null,key);
  }
  const x=good();x.append("currency","EUR");assert.equal(researchFilter(x),null);
});
test("cohort is post-weighted with deterministic integer minor-unit quantiles",()=>{
  const s=ns=>researchSummary(ns.map((n,i)=>({medianMinor:n,votes:i===0?5000:5})));
  assert.equal(s([]),null);assert.equal(s([2,3]),null);
  assert.deepEqual(s([900,100,200,300]),{posts:4,lowerMinor:175,medianMinor:250,upperMinor:450});
  assert.deepEqual(s([11,12,17]),{posts:3,lowerMinor:12,medianMinor:12,upperMinor:15});
  assert.throws(()=>s([NaN,2,3]));assert.throws(()=>s([0,2,3]));
});
