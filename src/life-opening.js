import {uuid,safeText} from '../public/life-catalog.js';
import {validCover} from '../public/cover-library.js';
import {lifePage} from './life-page.js';
export function entryId(path){const m=/^\/life\/n\/([^/]+)\/?$/.exec(path);return m&&uuid(m[1])?m[1]:null}
export const visibleEntry="n.state='visible' AND (n.root_id IS NULL OR EXISTS(SELECT 1 FROM life_notes r WHERE r.id=n.root_id AND r.kind='question' AND r.state='visible'))";
// This path does not accept identities or mutable DB capabilities. Do not query
// the original question's answers, bidder data, owner fields, tracking or photos.
export async function entryOpening(req,sandbox,db){
 const id=entryId(new URL(req.url).pathname);
 if(!id||!['GET','HEAD'].includes(req.method))return lifePage(req,sandbox);
 let initial={status:503};
 if(db){try{
  const row=await db.prepare("SELECT n.kind,n.root_id IS NOT NULL is_take,n.title,substr(n.story,1,104) excerpt,n.share_title,n.cover_key,n.photo_key IS NOT NULL has_photo FROM life_notes n WHERE n.id=? AND "+visibleEntry).bind(id).first();
  if(!row)initial={status:404};
  else if(['note','question'].includes(row.kind)&&safeText(row.title,54,2)!==null){initial={status:200,kind:row.kind,take:!!row.is_take,title:row.title,excerpt:safeText(row.excerpt,110)||'',social:row.share_title===1,art:!row.has_photo&&validCover(row.cover_key)}}
 }catch{/* Schema transition or read failure: never reuse a prior entry. */}}
 return lifePage(req,sandbox,Date.now(),initial)
}
