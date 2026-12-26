import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
export async function verifyPlayground({db,call,mf,pass}){
 const snapshot=async()=>await db.prepare(`SELECT
   (SELECT COUNT(*) FROM bids) bids,(SELECT TOTAL(views) FROM posts) views,
   (SELECT COUNT(*) FROM post_views) seen,(SELECT COUNT(*) FROM discovery_events) events,
   (SELECT COUNT(*) FROM api_rate_limits) rates,(SELECT COUNT(*) FROM practice_duels) duels`).first();
 const before=await snapshot();
 const deck=await call('/api/practice/deck'),lineup=await call('/api/practice/lineup');
 assert.equal(deck.day,lineup.day);assert.deepEqual(lineup.cards.map(c=>c.round),deck.rounds);assert.ok(lineup.cards.length>0 && lineup.cards.length<=3);
 for(const c of lineup.cards){
   assert.deepEqual(Object.keys(c).sort(),['category','context','currency','round','title']);
   const card=await call('/api/practice/card?round='+encodeURIComponent(c.round));
   for(const prop of Object.keys(c))assert.equal(c[prop],card[prop]);
 }
 const response=await mf.dispatchFetch('http://localhost/api/practice/lineup');
 assert.equal(response.headers.get('set-cookie'),null);assert.equal(response.headers.get('cache-control'),'no-store');
 await call('/api/practice/lineup?round='+lineup.cards[0].round,{expect:400});
 await call('/api/practice/lineup',{method:'POST',body:{guess:420},expect:405});
 assert.deepEqual(await snapshot(),before);
 pass('single-snapshot UTC+8 clue lineup matches the current practice deck, no answers, cookies, rate rows, views, votes or analytics');
 if(process.env.RUN_BROWSER==='1'){
  const child=spawn('python3',['scripts/playground-browser.py',String(await mf.ready)],{stdio:'inherit'});
  assert.equal(await new Promise((resolve,reject)=>{child.once('close',resolve);child.once('error',reject)}),0);
  pass('actual 320px Chinese / desktop English playground, home/discovery entrances, daily same-round practice/duel, returning shortcut, local clear and independent network states');
 }
 // Invalidate a previously selected clue using the genuine status transition.
 const old=lineup.cards[0],post=old.round.split('~')[0];
 await db.prepare("UPDATE posts SET status='hidden' WHERE id=?").bind(post).run();
 assert.ok(!(await call('/api/practice/lineup')).cards.some(c=>c.round===old.round));
 await call('/api/practice/card?round='+old.round,{expect:404});
 // No restore: hidden evidence never sneaks back into this fixture's lineup.
 pass('hidden/revoked practice evidence omitted from the fresh lineup and stale links fail closed');
}
