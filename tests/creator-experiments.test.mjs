import {experimentStartInput} from '../src/creator-experiments.js';
import test from 'node:test';import assert from 'node:assert/strict';
test('experiment uses fixed actions and equal supported windows only',()=>{
 const good={postId:'valid',days:7,action:'title'},id=x=>x==='valid';
 assert.deepEqual(experimentStartInput(good,id),good);
 for(const bad of [{days:1},{days:'7'},{action:'other'},{owner:'victim'},{postId:'fake'},{action:['title']},{startedAt:123}])assert.equal(experimentStartInput({...good,...bad},id),null);
});
