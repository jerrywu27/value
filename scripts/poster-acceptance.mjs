import assert from "node:assert/strict";
import {spawn} from "node:child_process";
export async function verifyPosters({db,mf,call,pass}){
 if(process.env.RUN_BROWSER!=="1")return;
 const deck=await call("/api/practice/deck"),waiting=await call("/api/community?mode=waiting&category=");
 assert.ok(deck.rounds.length&&waiting.items.length);
 const p=spawn("python3",["scripts/poster-browser.py",String(await mf.ready),deck.rounds[0],waiting.items[0].id],{stdio:"inherit"});
 assert.equal(await new Promise((ok,no)=>{p.once("exit",ok);p.once("error",no)}),0);
 pass("real local mobile/desktop poster PNG, public QR challenge and invite, voluntary own band, no raw prices/room id, changed/withdrawn source blocks export");
}
