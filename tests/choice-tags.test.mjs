import test from 'node:test';import assert from 'node:assert/strict';
import {facets,isFacet,tagList,tagUrl} from '../public/choice-tags.js';
import {questionInput} from '../src/life-circles.js';
test('explicit bounded bilingual controlled tag IDs; no inferred facets or coerced input',()=>{
 const keys=Object.keys(facets);assert.equal(keys.length,12);assert.deepEqual(new Set(Object.values(facets).map(x=>x[2])),new Set(['interest','lens']));
 for(const k of keys){assert(isFacet(k));assert(facets[k][0]&&facets[k][1]);assert.equal(new URL(tagUrl(k,'en'),'https://example.com').searchParams.get('tag'),k)}
 assert.deepEqual(tagList(['food','budget']),['food','budget']);for(const v of ['food',null,['food','food'],['toString'],[null],['unknown'],keys])assert.equal(tagList(v),null);
 const p={title:'这个选择怎么样？',lane:'eat',attempt:'00000000-0000-4000-8000-000000000001',consent:true};
 assert(!Object.hasOwn(questionInput(p),'tags'));assert.deepEqual(questionInput({...p,tags:['food']}).tags,['food']);assert.equal(questionInput({...p,tags:['unknown']}),null)
});
