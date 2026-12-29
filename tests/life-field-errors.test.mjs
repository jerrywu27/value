import test from 'node:test';import assert from 'node:assert/strict';
import {safeText} from '../public/life-catalog.js';import {textIssue} from '../public/life-field-errors.js';
test('form hints use precisely the server text predicate in both languages; no input appears in feedback',()=>{
 for(const lang of ['zh-CN','en'])for(const [max,min] of [[54,4],[54,2],[240,0],[440,6],[120,0],[80,2]])
 for(const value of ['', '   ','去吗','周末去哪个馆？','A train trip?','e\u0301'.repeat(4),'📚'.repeat(27),'中文'.repeat(63),'https://example.invalid','读者：me@example.invalid','\u2067有个问题要问','x'.repeat(max)]){
 const msg=textIssue(value,max,min,lang);assert.equal(!msg,safeText(value,max,min)!==null);
 if(value.includes('example.invalid'))assert(!msg.includes('example.invalid'));
 }
});
