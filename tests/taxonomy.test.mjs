import assert from "node:assert/strict";
import test from "node:test";
import {TAXONOMY,validSubcategory,subcategoryLabel} from "../public/taxonomy.js";
import {researchFilter} from "../src/research.js";
test("stable unique controlled leaves, paired labels, explicit unknown and unclassified handling",()=>{
 const leaves=Object.values(TAXONOMY).flat();
 assert.equal(new Set(leaves.map(r=>r[0])).size,leaves.length);
 for(const [category,rows] of Object.entries(TAXONOMY))for(const [id,zh,en] of rows){
  assert.ok(/^[a-z]+-[a-z]+$/.test(id));assert.ok(validSubcategory(category,id));
  assert.equal(subcategoryLabel(category,id,"zh-CN"),zh);assert.equal(subcategoryLabel(category,id,"en"),en);
  for(const other of Object.keys(TAXONOMY))if(other!==category)assert.equal(validSubcategory(other,id),false);
 }
 assert.equal(validSubcategory("","goods-home",true),false);assert.equal(validSubcategory("闲置好物","",true),true);
 assert.equal(validSubcategory("闲置好物","unclassified"),false);assert.equal(validSubcategory("闲置好物","unclassified",true),true);
 assert.equal(validSubcategory("constructor","goods-home",true),false);assert.equal(validSubcategory("闲置好物",["goods-home"]),false);
});
test("research keeps currency/category rules and only narrows to an explicit legal leaf",()=>{
 const base={category:"闲置好物",currency:"CNY",q:"键盘"};
 assert.ok(!("subcategory"in researchFilter(new URLSearchParams(base))));
 for(const subcategory of ["goods-digital","unclassified"])assert.equal(researchFilter(new URLSearchParams({...base,subcategory})).subcategory,subcategory);
 assert.equal(researchFilter(new URLSearchParams({...base,subcategory:"service-tech"})),null);
 const d=new URLSearchParams({...base,subcategory:"goods-digital"});d.append("subcategory","goods-home");assert.equal(researchFilter(d),null);
});
