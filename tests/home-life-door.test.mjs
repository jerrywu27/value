import test from 'node:test';
import assert from 'node:assert/strict';
import {lifeDoor} from '../public/worth-feed.js';
const note={kind:'note',title:'走到河边才看到日出',id:'10000000-0000-4000-8000-000000000001'};
const question={kind:'question',title:'要绕路看海吗？',id:'10000000-0000-4000-8000-000000000002'};
test('front door distinguishes checked emptiness, failed lookup, current firsthand and actual question',()=>{
 for(const loc of ['zh-CN','en']){
  const get=(g,f=[],r=true)=>lifeDoor(g,new Set(f),r,loc);
  assert.equal(get({}).kind,'index');
  assert.match(get({},[],false).label,loc==='en'?/Checking/:/核对中/);
  assert.match(get({note:[],question:[]},['question']).label,loc==='en'?/Not verified/:/未核实/);
  assert.equal(get({question:[question]}).kind,'index'); // live sources can complete out of order
  assert.equal(get({note:[note],question:[question]}).href,'/life/n/'+note.id+'?lang='+loc);
  assert.equal(get({note:[note],question:[question]},['note']).href,'/life/n/'+question.id+'?lang='+loc);
  assert.equal(get({note:[],question:[question]}).kind,'question');
  assert.equal(get({note:[],question:[]},['price']).kind,'ask');
  assert.equal(get({note:[],question:[]},['question']).kind,'index');
  assert.equal(get({note:[{...note,title:'【示例】仅示例'}],question:[],price:[question]}).kind,'ask');
  assert.equal(get({note:[{...note,id:'x'}],question:[]}).kind,'ask');
  assert.equal(get({note:[],question:[]}).href,'/life/circles?lang='+loc+'#ask');
 }
});
