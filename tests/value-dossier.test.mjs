import test from 'node:test';import assert from 'node:assert/strict';
import {parseDossier,dossierFingerprint} from '../src/value-dossier.js';
import {dossierHash} from '../public/value-dossier.js';
test('dossier uses a strictly bounded canonical public token scope, no arbitrary fields or duplicate posts',()=>{
 const params=new URLSearchParams('source=abc~7&peer=z~2&peer=b~0&q=USB++desk+usb');
 assert.deepEqual(parseDossier(params),{source:{id:'abc',version:7},peers:[{id:'b',version:0},{id:'z',version:2}],q:'desk usb',terms:['desk','usb'],check:''});
 for(const bad of ['source=a~0&source=b~0','source=a~01','source=a~0&peer=a~1&q=abc','source=a~0&peer=b~0&peer=b~1&q=abc','source=a~0&q=abc','source=a~0&ask=10','source=a~0&check=x','source=a~0&peer=b~0&q=x','source=a~0&peer=b~0&q=a+b+c+d+e'])assert.equal(parseDossier(new URLSearchParams(bad)),null,bad);
 assert.equal(dossierHash('abc~7',['z~2','b~0'],'desk usb').includes('peer=b%7E0&peer=z%7E2'),true);
});
test('content checksum is deterministic and reacts to actual aggregate or evidence changes',async()=>{
 const input={schema:1,source:{id:'p',version:2,count:5,medianMinor:15500},peers:[]};
 const check=await dossierFingerprint(input);assert.match(check,/^[0-9a-f]{64}$/);assert.equal(check,await dossierFingerprint(input));
 assert.notEqual(check,await dossierFingerprint({...input,source:{...input.source,count:6}}));
 assert.notEqual(check,await dossierFingerprint({...input,source:{...input.source,version:3}}));
});
