// No scraping, no auto-renewal and no posting. Validates the review ledger and prints the human queue.
import assert from 'node:assert/strict';
import {guides} from '../public/decision-index.js';
import {copy} from '../src/decisions/copy.js';
import {datedBy,datedIssues} from '../src/decisions/dated-issues.js';
import {reviews,begin,cutoff,status} from '../src/decisions/reviews.js';
const when=process.argv[2],now=when===undefined?Date.now():begin(when);
assert(Number.isFinite(now)&&(!when||/^\d{4}-\d{2}-\d{2}$/.test(when)),'Use npm run editorial:review -- YYYY-MM-DD');
const expected=[...guides,...datedIssues.map(r=>r.guide)],dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&new Date(begin(d)+28800000).toISOString().slice(0,10)===d;
assert.deepEqual(Object.keys(reviews).sort(),expected.map(g=>g.id).sort());
for(const g of expected){
 const r=reviews[g.id],d=datedBy(g.id)?.copy||copy[g.id];
 assert(['guide','issue'].includes(r.mode)&&dateOK(r.checked)&&dateOK(r.through)&&cutoff(r)>begin(r.checked)&&cutoff(r)-begin(r.checked)<=90*86400000,'Bad or unbounded review window: '+g.id);
 if(r.endsAt)assert(r.endsAt.startsWith(r.through+'T')&&r.endsAt.endsWith('+08:00')&&Number.isFinite(Date.parse(r.endsAt)));
 for(const pair of [g.title,g.hook,g.short,d.caveat,...d.branches.flatMap(row=>row.slice(0,3))])assert(Array.isArray(pair)&&pair.length===2&&pair.every(s=>typeof s==='string'&&s.trim()),'Missing bilingual copy: '+g.id);
 assert(d.sources.length&&d.branches.length>=2);
 for(const [name,...urls] of d.sources){assert(name.length===2&&name.every(Boolean));for(const s of urls){const u=new URL(s);assert(u.protocol==='https:'&&!u.username&&!u.password,'Unsafe citation: '+g.id)}}
 assert.equal(new Set(d.branches.map(r=>r[4])).size,d.branches.length,'Repeated public check: '+g.id);
 for(const row of d.branches)assert(/^[a-z]+(?:-[a-z]+)*$/.test(row[4])&&Number.isInteger(row[3])&&d.sources[row[3]],'Claim lacks a source: '+g.id);
 console.log([status(g.id,now).padEnd(12),g.id,'reviewed '+r.checked,'through '+(r.endsAt||r.through),d.sources.length+' source(s)'].join(' | '));
}
