import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import vm from "node:vm";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const raw=read("src/ui/index.source.html"),html=read("public/index.html");
test("the actual served HTML and current route chunks parse; names fingerprint their bytes",()=>{
  const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];assert.ok(scripts.length>=3);
  for(const [,attrs,body] of scripts)if(!attrs.includes("src="))new vm.Script(body);
  for(const name of ["community","space","admin"]){
    const href=html.match(new RegExp("/(delivery/"+name+"\\.([a-f0-9]{14})\\.js)"));assert.ok(href,name);
    const actual=read("public/"+href[1]);assert.equal(createHash("sha256").update(actual).digest("hex").slice(0,14),href[2]);new vm.Script(actual);
    assert.equal(html.includes('<script src="/'+href[1]+'">'),name==="community");
  }
});
test("public entry does not include private charts, recovery UI or moderation bodies and stays under the measured size budget",()=>{
  assert.ok(Buffer.byteLength(html)<399000);
  assert.ok(Buffer.byteLength(html)<Buffer.byteLength(raw)*.75);
  for(const token of ["data-creator-analytics-refresh","creator-audit-action"])assert.ok(!html.includes('id="'+token+'"'));
  assert.ok(!html.includes("内容规模、内容触达"));assert.ok(raw.includes("内容规模、内容触达"));
  assert.ok(!html.includes('src="/identity.js"')&&!html.includes('src="/estimates.js"'));
  assert.ok(!/<link[^>]+rel="(?:modulepreload|preload)"[^>]+(?:space|admin)\.[a-f0-9]+\.js/.test(html));
});
