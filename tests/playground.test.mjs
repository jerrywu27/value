import test from 'node:test';import assert from 'node:assert/strict';
import {practiceHistory,rememberPractice,clearPractice,duelHistory,rememberDuel,forgetDuel,clearDuels} from '../public/play-records.js';
import {validLineup} from '../public/playground.js';
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const NOW=Date.parse('2027-01-01T00:00:00.000Z');
const id=i=>String(i).padStart(32,'0');
test('solo recall uses existing key, no amounts, bounded and separate from sandbox',()=>{
  const s=mem();for(let i=0;i<64;i++)rememberPractice('p'+i+'~0',false,s);
  rememberPractice('p70~3',true,s);rememberPractice('p63~0',false,s);rememberPractice('price=99',false,s);
  assert.equal(practiceHistory(false,s).length,60);assert.equal(practiceHistory(false,s)[0],'p4~0');
  assert.deepEqual(practiceHistory(true,s),['p70~3']);clearPractice(false,s);
  assert.deepEqual(practiceHistory(false,s),[]);assert.deepEqual(practiceHistory(true,s),['p70~3']);
});
test('duel shortcuts only for proven participants, strictly two fields, max six, expiry and separate simulation',()=>{
  const s=mem(),expiresAt=new Date(NOW+50000).toISOString(),data=i=>({id:id(i),role:'host',state:'waiting',expiresAt,result:'ignored',cookie:'ignored',title:'ignored',guess:456});
  rememberDuel({...data(0),role:'visitor'},false,s,NOW);assert.deepEqual(duelHistory(false,s,NOW),[]);
  for(let i=0;i<8;i++)rememberDuel(data(i),false,s,NOW);
  rememberDuel({...data(7),role:'guest',state:'complete'},true,s,NOW);
  assert.deepEqual(duelHistory(false,s,NOW),[7,6,5,4,3,2].map(x=>({id:id(x),expires:NOW+50000})));
  assert.deepEqual(duelHistory(true,s,NOW),[{id:id(7),expires:NOW+50000}]);
  assert.ok(!s.getItem('value_practice_duel_links_v1').includes('ignored'));
  forgetDuel(id(7),false,s,NOW);assert.equal(duelHistory(false,s,NOW).length,5);
  clearDuels(false,s);assert.equal(duelHistory(false,s,NOW).length,0);assert.equal(duelHistory(true,s,NOW).length,1);
  assert.deepEqual(duelHistory(true,s,NOW+50000),[]);
  s.setItem('value_practice_duel_links_v1',JSON.stringify([{id:id(1),expires:NOW+1,title:'never show'}, {id:'../secret',expires:NOW+1},{id:id(2),expires:NOW-1},{id:id(3),expires:NOW+86400001}]));
  assert.deepEqual(duelHistory(false,s,NOW),[{id:id(1),expires:NOW+1}]);
  assert.deepEqual(JSON.parse(s.getItem('value_practice_duel_links_v1')),[{id:id(1),expires:NOW+1}]);
});
test('daily cards require bounded unique valid ids, known categories and exact date shape',()=>{
  const c={round:'a~0',title:'A',category:'闲置好物',currency:'CNY',context:'used'};
  const deck=cards=>({day:'2027-01-01',cards});
  assert.equal(validLineup(deck([c])),true);assert.equal(validLineup(deck([])),true);
  for(const bad of [deck([c,c]),deck([null]),deck([{...c,round:'a~01'}]),deck([{...c,category:'toString'}]),deck([{...c,context:'__proto__'}]),deck([{...c,currency:'???'}]),{day:'now',cards:[c]}])assert.equal(validLineup(bad),false);
});
