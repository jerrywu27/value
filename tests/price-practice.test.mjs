import test from 'node:test';import assert from 'node:assert/strict';
import {practiceDay,practiceToken,pickPractice,priceHint} from '../src/price-practice.js';
import {parseGuess} from '../public/price-practice.js';
test('practice day uses UTC+8 including year changes; token is exact',()=>{
 for(const s of ['bad','a~01','a~1&price=4','a~1000000000000000','a/b~2'])assert.equal(practiceToken(s),null);
 assert.equal(practiceToken('A-_123~987')[2],'987');
 assert.equal(practiceDay(Date.parse('2026-12-31T15:59:59Z')),'2026-12-31');assert.equal(practiceDay(Date.parse('2026-12-31T16:00:00Z')),'2027-01-01');
});
test('daily lineup is deterministic, spans categories, and never invents filler',()=>{
 const rows=Array.from({length:12},(_,i)=>({id:'p'+i,note_context_version:2,category:'c'+i%3}));
 const result=pickPractice(rows,'2026-12-30');assert.equal(result.length,3);
 assert.deepEqual(result,pickPractice([...rows].reverse(),'2026-12-30'));
 assert.equal(new Set(result.map(r=>rows.find(x=>r.startsWith(x.id+'~')).category)).size,3);
 assert.deepEqual(pickPractice([],'x'),[]);assert.equal(pickPractice(rows.slice(0,1),'x').length,1);
 assert.notDeepEqual(result,pickPractice(rows,'2026-12-31'));
});
test('explicit currency clues excluded; model names and measurement are not costs',()=>{
 for(const s of ['标价：320','９０ 元','USD 29.50','23 dollars','￥500'])assert.equal(priceHint({title:s}),true,s);
 assert.equal(priceHint({title:'iPhone 15',evidence_description:'128GB / 90%'}),false);
});
test('practice accepts positive exact decimals or whole yen, not exponents or rounding',()=>{
 assert.equal(parseGuess(' 10.02 ','CNY'),1002);assert.equal(parseGuess('99','JPY'),99);
 for(const s of ['01.0','-3','2.001','1e3','10000000.01','0','Infinity'])assert.equal(parseGuess(s,'CNY'),null,s);
 assert.equal(parseGuess('2.00','JPY'),null);assert.equal(parseGuess('10000000','JPY'),10000000);
});
