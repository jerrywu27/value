import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html = readFileSync(new URL('../src/ui/index.source.html',import.meta.url),'utf8');
const summarize = Function(html.slice(html.indexOf('function summarizeQuotes('),html.indexOf('function quoteTool('))+';return summarizeQuotes')();
test('numeric median, outliers, optional target and half-cent precision',()=>{
  assert.deepEqual(summarize('10000 80 100','90'),{count:3,low:8000,high:1000000,median:10000,difference:-10});
  assert.equal(summarize('1 2.01 2 4','').median,200.5);
  assert.equal(summarize('5，5、5','').difference,null);
});
test('reject invalid samples, excessive precision, thousands separators and invalid targets',()=>{
  for(const sample of ['1 2','1 2 -3','1 2 0','1 2 0.001','1 2 1,000','1 2 NaN','1 '.repeat(31)]) assert.equal(summarize(sample,''),null);
  assert.equal(summarize('1 2 3','-1'),null);
});
