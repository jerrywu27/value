import test from 'node:test';
import assert from 'node:assert/strict';
import {parseBlindNote} from '../src/blind-notes.js';
const parse=(x,c)=>{const s=String(x);if(!(c==='JPY'?/^[1-9]\d*$/:/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/).test(s))return null;const n=Math.round(+s*(c==='JPY'?1:100));return n>0?n:null};
test('blind reasoning accepts only bounded structured fields and a range bracketing the original estimate',()=>{
 const valid={version:0,basis:'condition',low:'9.01',high:'10.01'};
 assert.deepEqual(parseBlindNote(valid,1000,'CNY',parse),{version:0,basis:'condition',lo:901,hi:1001});
 for(const bad of [{low:'10.01'},{high:'9.99'},{version:-1},{version:1.1},{basis:'note!'},{low:['1']},{own:false},{high:null},{low:'0.001'},{low:'0'}]){
  assert.equal(parseBlindNote({...valid,...bad},1000,'CNY',parse),null);
 }
 assert.equal(parseBlindNote(valid,10,'JPY',parse),null);
 assert.equal(parseBlindNote({...valid,low:'10',high:'10'},10,'JPY',parse).lo,10);
});
