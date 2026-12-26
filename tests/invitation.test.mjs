import {test} from 'node:test';import assert from 'node:assert/strict';
import {invitationLink} from '../public/invitation.js';
test('invitation link carries only the public post id and explicit presentation locale',()=>{
 const u=new URL(invitationLink('https://value.example/p','abc-123','en'));
 assert.equal(u.pathname,'/share/abc-123');assert.equal(u.hash,'');assert.deepEqual([...u.searchParams],[['invite','1'],['lang','en']]);
 assert.equal(new URL(invitationLink('https://value.example','p','x')).searchParams.get('lang'),'zh-CN');
 for(const id of ['../x','a?price=5','a#mine',null])assert.throws(()=>invitationLink('https://value.example',id,'en'));
});
