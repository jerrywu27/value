import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import vm from "node:vm";
import worker from "../src/index.js";

const base = "https://example.test/api/me/discussions";
const token = "11d2007c-3229-4178-9899-9baffe9e9c60";
const empty = {replies:0, unread:0, creator:0, guest:0, mine:0};

test("private discussion history ignores query identities and never issues a visitor cookie",async()=>{
  for(const cookie of ["","value_owner="+token,"value_voter=%zz","value_voter=legacy"]){
    for(const suffix of ["","/summary"]){
      const r = await worker.fetch(new Request(base+suffix+"?author_hash="+token,{headers:{cookie}}),{});
      assert.equal(r.status,200);
      assert.equal(r.headers.get("cache-control"),"no-store");
      assert.equal(r.headers.get("set-cookie"),null);
      assert.deepEqual(await r.json(),suffix?empty:{summary:empty,items:[],nextCursor:null});
    }
  }
});

test("discussion pagination and read validation reject malformed input before a database round trip",async()=>{
  const cookie="value_voter="+token;
  for (const q of ["state=toString","state=__proto__","before=2026-01-01+01:01:01|x|y","before=bad","state=read"]){
    const r=await worker.fetch(new Request(base+"?"+q,{headers:{cookie}}),{});
    assert.equal(r.status,400);
  }
  const item={id:"valid-id",kind:"creator",version:1};
  for (const data of [null,{},[],[null],[{...item,id:42}],[{...item,kind:"mine"}],[{...item,version:1.5}],
    [{...item,version:0}],[{...item,version:2,kind:"guest"}],Array(25).fill(item)]) {
    const r=await worker.fetch(new Request(base+"/read",{method:"POST",headers:{cookie,"Content-Type":"application/json"},body:JSON.stringify({items:data})}),{});
    assert.equal(r.status,400);
    assert.equal((await r.json()).error,"INVALID_RECEIPTS");
  }
});

test("a slower unread badge fetch cannot replace a more recent result",async()=>{
  const source=await readFile(new URL("../public/discussions.js",import.meta.url),"utf8");
  const waits=[],events=[];
  const badge={setAttribute(){}};
  const window={dispatchEvent:e=>events.push(e.detail)};
  vm.runInNewContext(source,{window,uiLocale:"zh-CN",URLSearchParams,
    CustomEvent:class {constructor(_,options){this.detail=options.detail}},
    document:{getElementById:()=>badge},api:()=>new Promise(resolve=>waits.push(resolve))});
  const old=window.ValueDiscussions.refresh(true);
  const fresh=window.ValueDiscussions.refresh(true);
  waits[1]({unread:0});
  await fresh;
  waits[0]({unread:4});
  await old;
  assert.equal(badge.hidden,true);
  assert.deepEqual(events,[0]);
});
