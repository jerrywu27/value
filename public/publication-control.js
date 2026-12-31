// Called only by an explicit publish gesture; nothing here sends a title, photo, draft, or consent.
const error=(code)=>Object.assign(new Error(code),{code,status:code==='CREATOR_IDENTITY_INVALID'?401:503});
export async function publicationHeaders(){
 const attempt=crypto.randomUUID(),abort=new AbortController(),timer=setTimeout(()=>abort.abort(),9500);
 async function read(path,headers={}){
  const r=await fetch(path,{credentials:'same-origin',cache:'no-store',referrerPolicy:'no-referrer',headers,signal:abort.signal});
  if(!r.ok)throw error(r.status===401?'CREATOR_IDENTITY_INVALID':'CREATOR_SESSION_UNCONFIRMED');return r.json()
 }
 try{
  const status=()=>read('/api/me/identity',{'X-Worther-Publish-Attempt':attempt});let s=await status();
  if(s?.state==='missing'){const init=await read('/api/me/saved');if(!Array.isArray(init?.savedIds))throw error('CREATOR_SESSION_UNCONFIRMED');s=await status()}
  if(s?.state==='invalid')throw error('CREATOR_IDENTITY_INVALID');
  if(!['legacy','protected'].includes(s?.state)||!/^v1\.[0-9]{10,12}\.[a-f0-9]{64}$/.test(s.publicationCheck||''))throw error('CREATOR_SESSION_UNCONFIRMED');
  return {'X-Worther-Existing-Owner':'1','X-Worther-Publish-Attempt':attempt,'X-Worther-Publish-Check':s.publicationCheck};
 }catch(e){if(e?.code==='CREATOR_IDENTITY_INVALID')throw e;throw error('CREATOR_SESSION_UNCONFIRMED')}finally{clearTimeout(timer)}
}
