import {roomByCat} from '../public/museum-catalog.js';
// This is a private work queue, not an application, vote, leaderboard or public record.
const cursorRe=/^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})~([A-Za-z0-9_-]{1,100})$/;
export function stageOf(row,slots) {
 if(!roomByCat(row.category))return 'unsupported';
 const count=Number(row.n),traceable=row.first===row.v;
 if(row.facts&&count===5&&!row.changed&&traceable&&row.active===1&&row.ev===row.v)return 'exhibiting';
 if(row.changed||(row.first!=null&&!traceable)||(count>0&&!traceable))return 'changed';
 if(!row.facts)return count||row.first!=null?'missing-baseline':'needs-evidence';
 if(count<5)return 'waiting';
 return slots>=3?'full':'ready';
}
export async function museumDesk(request,db,url,send,resolveOwnerHash){
 if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405);
 const cursor=url.searchParams.get('before'),parts=cursorRe.exec(cursor||'');
 if(url.search&&(url.searchParams.size!==1||!parts))return send({error:'INVALID_CURSOR'},400);
 const owner=await resolveOwnerHash(request,db);if(!owner)return send({error:'CREATOR_IDENTITY_REQUIRED'},401);
 const q=db.prepare(`WITH mine AS MATERIALIZED (
 SELECT id,title,category,created_at,(length(trim(evidence_description))>0) facts,note_context_version v,evidence_prior_estimates changed,practice_first_context first
 FROM posts INDEXED BY idx_posts_owner_status_created_id WHERE owner_hash=? AND status='active' AND created_at<=CURRENT_TIMESTAMP ${parts?' AND (created_at,id)<(?,?)':''} ORDER BY created_at DESC,id DESC LIMIT 9)
 SELECT m.*,e.active,e.version ev,e.ticket,
 (SELECT COUNT(*) FROM (SELECT 1 FROM bids b WHERE b.post_id=m.id AND b.amount_minor>0 AND b.created_at<=CURRENT_TIMESTAMP LIMIT 5)) n
 FROM mine m LEFT JOIN museum_entries e ON e.post_id=m.id ORDER BY m.created_at DESC,m.id DESC`).bind(owner,...(parts?[parts[1],parts[2]]:[]));
 // Same quota used by the write guard; never infer capacity from this page alone.
 const num=db.prepare(`SELECT COUNT(*) slots FROM (SELECT 1 FROM museum_entries e JOIN posts p ON p.id=e.post_id WHERE p.owner_hash=? AND e.active=1 LIMIT 3)`).bind(owner);
 const [res,quota]=await db.batch([q,num]),slots=Number(quota.results[0].slots),page=res.results.slice(0,8),last=page.at(-1);
 return send({items:page.map(r=>{const room=roomByCat(r.category)?.id||null;const stage=stageOf(r,slots);return {id:r.id,title:r.title,room,stage,count:r.n,...(stage==='exhibiting'?{ticket:r.ticket}:{})}}),slots,next:res.results.length>8?last.created_at+'~'+last.id:null});
}
