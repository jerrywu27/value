import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {GUIDES,publicChecks} from "../public/creator-brief.js";
test("three bilingual, category-specific briefs point to existing factual fields without default answers",()=>{
  assert.equal(Object.keys(GUIDES).length,3);const prompts=new Set();
  for(const g of Object.values(GUIDES)){
    assert.deepEqual(g.questions.map(q=>q[0]),["title","description","limits"]);
    for(const q of g.questions){assert.ok(q.slice(1).every(s=>s.length>3));prompts.add(q[1]);}
  }assert.equal(prompts.size,9);
});
test("flag possible public contact information without returning the content",()=>{
  const r=publicChecks({title:"合成 unit@sample.invalid",description:"微信号：safe_mock",limits:"电话 +86 13800000000"});
  assert.deepEqual(r,[{field:"title",type:"contact"},{field:"description",type:"contact"},{field:"limits",type:"contact"}]);
});
test("detect explicitly labelled asking prices in both scripts, never inspect the private price field",()=>{
  for(const s of ["我的期望价：￥８００","心理价是100","my asking price is USD 90","My target price: $12"])
    assert.deepEqual(publicChecks({description:s}),[{field:"description",type:"anchor"}],s);
  assert.deepEqual(publicChecks({title:"键盘 K100，80 键",description:"2 份稿件、5 天交付",limits:"No accessories, 32 GB.",ask:"心理价是500 联系 a@b.invalid"}),[]);
});
test("interview cannot publish, write storage, fetch, or insert untrusted markup",()=>{
  const src=readFileSync(new URL("../public/creator-studio.js",import.meta.url),"utf-8");
  assert.doesNotMatch(src,/fetch\(|XMLHttpRequest|localStorage|innerHTML|\.ask\b/);
  assert.match(src,/if\(!review.open\)return/);
});
