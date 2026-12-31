import {tagList,isFacet} from '../public/choice-tags.js';
// Static identifiers; check visibility even if index membership was stale.
const defs={
 post:{tbl:'posts',key:'id',visible:"x.status='active'",title:'title',extra:"(SELECT count(*) FROM (SELECT 1 FROM bids b WHERE b.post_id=x.id LIMIT 5)) n"},
 creator:{tbl:'creator_profiles',key:'public_id',visible:"x.is_public=1",title:'display_name',extra:"'creator' type"},
 life:{tbl:'life_notes',key:'id',visible:"x.state='visible' AND (x.root_id IS NULL OR EXISTS (SELECT 1 FROM life_notes q WHERE q.id=x.root_id AND q.kind='question' AND q.state='visible'))",title:'title',extra:"x.kind type"}};
export function attachTags(db,kind,id,tags){
 const d=defs[kind];return db.prepare("INSERT INTO choice_tag_sets(kind,target,revision,codes) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM "+d.tbl+" x WHERE x."+d.key+"=? AND "+d.visible+")").bind(kind,id,crypto.randomUUID(),JSON.stringify(tags),id)
}
export async function choicesApi(req,env,u,{json,resolveOwnerHash,readJson,enforceRateLimit,rateLimited}){
 const err=(s,n)=>json({error:s},n),missing=()=>err('NOT_FOUND',404),m=req.method,db=env.DB;
 if(u.pathname==='/api/choice-tags'&&m==='GET'){
  const tag=u.searchParams.get('tag');if(u.searchParams.size!==1||!isFacet(tag))return err('INVALID_TAG',400);
  const rows=await Promise.all(Object.entries(defs).map(async ([kind,d])=>{
   const r=await db.prepare("SELECT x."+d.key+" id,x."+d.title+" title,"+d.extra+" FROM choice_tag_members t INDEXED BY choice_tag_browse JOIN "+d.tbl+" x ON x."+d.key+"=t.target WHERE t.tag=? AND t.kind=? AND "+d.visible+" ORDER BY t.marked_at DESC,t.target DESC LIMIT 9").bind(tag,kind).all();
   return [kind,{items:r.results.slice(0,8).map(x=>({id:x.id,title:kind==='post'&&x.n<5?null:x.title,type:kind==='post'?(x.n<5?'blind':'reference'):x.type})),more:r.results.length>8}];
  }));return json({tag,groups:Object.fromEntries(rows),perGroup:8});
 }
 const match=/^\/api\/choice-tags\/(post|life|creator)\/([a-zA-Z0-9_-]{1,100})$/.exec(u.pathname);if(!match||u.search||!['GET','PUT'].includes(m))return missing();
 const [,kind,id]=match,d=defs[kind],base=" FROM "+d.tbl+" x WHERE x."+d.key+"=? AND "+d.visible;
 if(m==='GET'){
  const r=await db.prepare("SELECT s.codes,s.revision FROM "+d.tbl+" x LEFT JOIN choice_tag_sets s ON s.kind=? AND s.target=x."+d.key+" WHERE x."+d.key+"=? AND "+d.visible).bind(kind,id).first();
  return r?json({tags:r.codes?JSON.parse(r.codes):[],revision:r.revision||''}):missing()
 }
 if(req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return err('INVALID_ORIGIN',403);
 const o=await resolveOwnerHash(req,db);if(!o)return err('CREATOR_IDENTITY_REQUIRED',401);
 const l=await enforceRateLimit(env,req,'choice-tag-edit',30,3600);if(!l.allowed)return rateLimited(l.retryAfter);
 const b=await readJson(req),tags=tagList(b?.tags);if(!b||Object.keys(b).some(k=>!['tags','revision','publicConsent'].includes(k))||!tags||b.publicConsent!==true||typeof b.revision!=='string'||!/^([0-9a-f-]{36})?$/.test(b.revision))return err('INVALID_TAGS',400);
 const owns="EXISTS(SELECT 1"+base+" AND x.owner_hash=?)";
 if(!await db.prepare("SELECT 1"+base+" AND x.owner_hash=?").bind(id,o).first())return missing();
 const rev=crypto.randomUUID(),codes=JSON.stringify(tags);
 const r=b.revision?await db.prepare("UPDATE choice_tag_sets SET codes=?,revision=? WHERE kind=? AND target=? AND revision=? AND "+owns).bind(codes,rev,kind,id,b.revision,id,o).run():
 await db.prepare("INSERT OR IGNORE INTO choice_tag_sets(kind,target,revision,codes) SELECT ?,?,?,? WHERE "+owns).bind(kind,id,rev,codes,id,o).run();
 return r.meta.changes?json({tags,revision:rev}):err('TAG_STATE_CHANGED',409);
}
