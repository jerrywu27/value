import test from 'node:test';import assert from 'node:assert/strict';
import {duelScore,duelBand,duelView,duelHash,duelId,DUEL_TTL} from '../src/price-duel.js';
test('symmetric integer relative error and transparent bands; no stakes or exact peer score',()=>{
 assert.equal(duelScore(10400,10000),4);assert.equal(duelScore(9600,10000),4);
 assert.equal(duelScore(10049,10000),0);assert.equal(duelScore(10050,10000),1);
 assert.deepEqual([0,5,6,15,16,35,36].map(duelBand),['near','near','close','close','apart','apart','wide']);
 assert.equal(DUEL_TTL,86400);
 const row={host_hash:'a'.repeat(64),guest_hash:'b'.repeat(64),host_score:4,guest_score:11,reference_minor:10000,reference_count:5,post_id:'p',context_version:0,expires_at:1800000000,title:'sample',category:'闲置好物',currency:'CNY'};
 assert.deepEqual(duelView(row,null),{state:'complete',role:'visitor'});
 assert.deepEqual(duelView(row,'a'.repeat(64)).result,{outcome:'closer',band:'near',medianMinor:10000,count:5});
 assert.equal(duelView(row,'b'.repeat(64)).result.outcome,'other');
 const pending=duelView({...row,guest_hash:null,guest_score:null},'a'.repeat(64));assert.equal(pending.result,undefined);assert.equal(pending.state,'waiting');
 assert.deepEqual(Object.keys(duelView(row,'a'.repeat(64)).result).sort(),['band','count','medianMinor','outcome']);
});
test('challenge ids and per-round bearer controls have different high-entropy lengths',async()=>{
 assert.ok(duelId('0'.repeat(32)));assert.equal(duelId('abc'),false);assert.equal(duelId(null),false);
 const secret='a'.repeat(64);const digest=await duelHash(secret);assert.match(digest,/^[0-9a-f]{64}$/);assert.notEqual(digest,secret);assert.equal(await duelHash('abc'),null);
});
