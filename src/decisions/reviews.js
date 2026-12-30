// Explicit manual checks, never extended from page views, build times or API response dates.
// through is inclusive in Shanghai; after midnight the copy is historical, not new advice.
export const reviews=Object.freeze({
 'secondhand-phone':{mode:'guide',checked:'2026-12-29',through:'2027-01-28'},
 'one-painting':{mode:'guide',checked:'2026-12-29',through:'2027-01-05'},
 'tent-fit':{mode:'guide',checked:'2026-12-29',through:'2027-02-27'},
 'whale-half-hour':{mode:'issue',checked:'2026-12-30',through:'2027-01-07'},
 'new-year-library':{mode:'issue',checked:'2026-12-29',through:'2027-01-01',endsAt:'2027-01-01T16:00:00+08:00'}
});
export const begin=day=>Date.parse(day+'T00:00:00+08:00');
export const cutoff=r=>r.endsAt?Date.parse(r.endsAt):begin(r.through)+86400000;
export function status(id,now){
 const r=Object.hasOwn(reviews,id)&&reviews[id];
 if(!r||!Number.isFinite(now))return 'unknown';
 if(now<begin(r.checked))return 'unpublished';
 if(now>=cutoff(r))return r.mode==='issue'?'archive':'due';
 return 'checked';
}
export function stampText(state,r,i){
 const tag={checked:r.mode==='issue'?['当期公告','Dated notice']:['来源已复核','Sources reviewed'],due:['等待复核 · 请重查原文','Review due · recheck the source'],archive:['过刊 · 不作当前安排','Archive · not a current schedule'],unpublished:['尚未到核对日期','Not yet reviewed'],unknown:['未核对','Not reviewed']}[state];
 return tag[i]+' · '+(i?'Checked ':'核对 ')+r.checked+' · '+(r.mode==='issue'?(i?'Notice applies through ':'本期最晚适用至 '):(i?'Review window through ':'本次复核有效至 '))+(r.endsAt?r.endsAt.slice(0,16).replace('T',' '):r.through)+' (UTC+8)';
}
