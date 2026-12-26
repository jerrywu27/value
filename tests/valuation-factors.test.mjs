import test from 'node:test';import assert from 'node:assert/strict';
import {parseFactors,FACTOR_COHORT} from '../src/valuation-factors.js';
import {factorLabel,factorChoices} from '../public/factor-taxonomy.js';
test('category controlled choices are opt-in only; reject free text, amounts, unknown and cross-category values',()=>{
 const valid={factor:'condition',gap:'proof',version:0};
 assert.deepEqual(parseFactors(valid,'闲置好物'),valid);
 for(const bad of [{...valid,amount:900},{...valid,factor:'I think 500'},{...valid,gap:'scope'},{...valid,version:'0'},{...valid,version:-1},{...valid,gap:'constructor'}])assert.equal(parseFactors(bad,'闲置好物'),null);
 assert.equal(parseFactors(valid,'技能服务'),null);assert.equal(parseFactors(valid,'constructor'),null);
 assert.equal(parseFactors({...valid,gap:'none'},'闲置好物').gap,'none');
 assert.equal(FACTOR_COHORT,12);
 for(const schema of Object.values(factorChoices))for(const code of [...schema.factor,...schema.gap])assert.ok(factorLabel(code,false)&&factorLabel(code,true));
});
