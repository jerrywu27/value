// Anonymous creator identity is independent from the device's voter cookie.
// Legacy UUIDs are accepted only until that owner_hash upgrades. Managed
// sessions and recovery codes are independent, random 256-bit bearer tokens.
const LEGACY=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SESSION=/^ws1_[0-9a-f]{64}$/;
const RECOVERY=/^wr1_[0-9a-f]{64}$/;
const YEAR=365*24*3600;
const now=()=>Math.floor(Date.now()/1000);
const randomToken=prefix=>prefix+Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
export async function hashCredential(value){
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
}
export function ownerCookie(request){
  for(const part of (request.headers.get("Cookie")||"").split(";")){
    const item=part.trim();
    if(item.startsWith("value_owner=")){
      try{return decodeURIComponent(item.slice(12))||""}catch{return ""}
    }
  }
  return null;
}
const resolutions=new WeakMap();
export async function resolveOwner(request,db){
  if(resolutions.has(request))return resolutions.get(request);
  const promise=(async()=>{
    const raw=ownerCookie(request);
    if(raw===null)return {state:"missing"};
    if(SESSION.test(raw)){
      const sessionHash=await hashCredential(raw);
      const row=await db.prepare("SELECT owner_hash FROM owner_credentials WHERE session_hash=? AND session_expires_at>?").bind(sessionHash,now()).first();
      return row?{state:"protected",hash:row.owner_hash,sessionHash}:{state:"invalid"};
    }
    if(LEGACY.test(raw)){
      const hash=await hashCredential(raw);
      const row=await db.prepare("SELECT 1 AS upgraded FROM owner_credentials WHERE owner_hash=?").bind(hash).first();
      if(!row)return {state:"legacy",hash};
    }
    return {state:"invalid"};
  })();
  resolutions.set(request,promise);
  return promise;
}
export async function resolveOwnerHash(request,db){return (await resolveOwner(request,db)).hash||null}
export async function ownerForCreation(request,db){
  const resolved=await resolveOwner(request,db);
  if(resolved.state!=="missing")return resolved;
  // No server-side identity row for anonymous browsing; opt-in activation
  // permanently replaces this compatibility credential with a managed session.
  const newCookie=crypto.randomUUID();
  return {state:"legacy",hash:await hashCredential(newCookie),newCookie};
}
export function applyNewOwnerCookie(response,identity,setOwnerCookie){
  return identity.newCookie?setOwnerCookie(response,identity.newCookie):response;
}
export function clearOwnerCookie(response){
  response.headers.append("Set-Cookie","value_owner=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax");
  return response;
}
const pendingCondition="EXISTS(SELECT 1 FROM recovery_candidates WHERE key_hash=? AND expires_at>?)";
async function hasLegacyData(env,hash){
  const db=env.DB;
  // An old format code may recover only a previously used identity. No
  // identity claim from a public id, post id, voter id, or guessed UUID.
  const r=await db.prepare(`SELECT
    EXISTS(SELECT 1 FROM posts WHERE owner_hash=?) OR
    EXISTS(SELECT 1 FROM creator_profiles WHERE owner_hash=?) OR
    EXISTS(SELECT 1 FROM saved_posts WHERE owner_hash=?) OR
    EXISTS(SELECT 1 FROM saved_searches WHERE owner_hash=?) OR
    EXISTS(SELECT 1 FROM creator_follows WHERE follower_hash=?) OR
    EXISTS(SELECT 1 FROM creator_notifications WHERE owner_hash=?) OR
    EXISTS(SELECT 1 FROM post_intents WHERE visitor_hash=?) OR
    EXISTS(SELECT 1 FROM media_deletions WHERE owner_hash=?) OR
    EXISTS(SELECT 1 FROM life_notes WHERE owner_hash=?) AS present`).bind(...Array(9).fill(hash)).first();
  if(r?.present)return true;
  if(!env.MEDIA)return false;
  // An old creator with only unposted uploaded assets still has recoverable
  // data. Match full metadata, never just the public prefix.
  const list=await env.MEDIA.list({prefix:hash.slice(0,12)+"/",limit:20,include:["customMetadata"]});
  return (list.objects||[]).some(obj=>obj.customMetadata?.ownerHash===hash);
}
export async function ownerIdentityApi(request,env,path,{json,readJson,enforceRateLimit,rateLimited,setOwnerCookie}){
  const db=env.DB,method=request.method;
  if(path==="/api/me/identity"&&method==="GET"){
    const identity=await resolveOwner(request,db);
    return json({state:identity.state,recoveryEnabled:identity.state==="protected",voterRecovery:false});
  }
  if(path==="/api/me/recovery-code"&&method==="GET"){
    // Old clients must never receive the original HttpOnly credential.
    return json({error:"RECOVERY_FLOW_UPDATED"},410);
  }
  if(method!=="POST")return json({error:"METHOD_NOT_ALLOWED"},405);
  const origin=request.headers.get("Origin");
  if(origin&&origin!==new URL(request.url).origin)return json({error:"INVALID_IDENTITY_ORIGIN"},403);
  const body=await readJson(request);
  if(!body||typeof body!=="object")return json({error:"INVALID_IDENTITY_REQUEST"},400);
  const rate=await enforceRateLimit(env,request,
    path==="/api/me/recovery-code/prepare"?"identity-prepare":"identity-change",
    8,15*60);
  if(!rate.allowed)return rateLimited(rate.retryAfter);
  if(path==="/api/me/recovery-code/prepare"){
    const key=randomToken("wr1_"),keyHash=await hashCredential(key);
    // The replacement is shown once; its hash expires after 15 minutes.
    // Prune expired candidates, including if no enrollment was completed.
    const t=now();
    await db.batch([
      db.prepare("DELETE FROM recovery_candidates WHERE expires_at<=?").bind(t),
      db.prepare("INSERT INTO recovery_candidates(key_hash,expires_at) VALUES(?,?)").bind(keyHash,t+900)
    ]);
    return json({code:key,expiresIn:900});
  }
  const identity=await resolveOwner(request,db);
  if(path==="/api/me/session/end"){
    if(body.confirm!==true)return json({error:"CONFIRM_IDENTITY_ACTION"},400);
    if(identity.state==="legacy")return json({error:"ENABLE_RECOVERY_FIRST"},409);
    if(identity.state==="protected"){
      // CAS: do not end a newer session recovered elsewhere.
      await db.prepare("UPDATE owner_credentials SET session_expires_at=0,updated_at=CURRENT_TIMESTAMP WHERE owner_hash=? AND session_hash=?")
        .bind(identity.hash,identity.sessionHash).run();
    }
    return clearOwnerCookie(json({ended:true}));
  }
  const replacement=body.replacement;
  if(body.saved!==true||typeof replacement!=="string"||!RECOVERY.test(replacement))return json({error:"SAVE_REPLACEMENT_REQUIRED"},400);
  const nextHash=await hashCredential(replacement),session=randomToken("ws1_"),sessionHash=await hashCredential(session),t=now();
  let row;
  if(path==="/api/me/recovery-code"){
    if(!identity.hash)return json({error:"CREATOR_IDENTITY_REQUIRED"},401);
    if(identity.state==="legacy"){
      row=await db.prepare(`INSERT INTO owner_credentials(owner_hash,session_hash,recovery_hash,session_expires_at)
        SELECT ?,?,?,? WHERE ${pendingCondition}
        ON CONFLICT(owner_hash) DO NOTHING RETURNING owner_hash`).bind(identity.hash,sessionHash,nextHash,t+YEAR,nextHash,t).first();
    }else{
      row=await db.prepare(`UPDATE owner_credentials SET session_hash=?,recovery_hash=?,session_expires_at=?,updated_at=CURRENT_TIMESTAMP
        WHERE owner_hash=? AND session_hash=? AND session_expires_at>? AND ${pendingCondition} RETURNING owner_hash`)
        .bind(sessionHash,nextHash,t+YEAR,identity.hash,identity.sessionHash,t,nextHash,t).first();
    }
  }else if(path==="/api/me/recover"){
    const code=typeof body.code==="string"?body.code.trim():"";
    if(!RECOVERY.test(code)&&!LEGACY.test(code))return json({error:"INVALID_RECOVERY_CODE"},400);
    if(body.switchIdentity!==true)return json({error:"CONFIRM_IDENTITY_ACTION"},400);
    if(code===replacement)return json({error:"SAVE_REPLACEMENT_REQUIRED"},400);
    const oldHash=await hashCredential(LEGACY.test(code)?code.toLowerCase():code);
    if(RECOVERY.test(code)){
      // Each key is single-use. Simultaneous attempts cannot both succeed.
      row=await db.prepare(`UPDATE owner_credentials SET session_hash=?,recovery_hash=?,session_expires_at=?,updated_at=CURRENT_TIMESTAMP
        WHERE recovery_hash=? AND ${pendingCondition} RETURNING owner_hash`)
        .bind(sessionHash,nextHash,t+YEAR,oldHash,nextHash,t).first();
    }else if(await hasLegacyData(env,oldHash)){
      // If the legacy code was already upgraded, its raw cookie can never
      // become valid again, even on a new device.
      row=await db.prepare(`INSERT INTO owner_credentials(owner_hash,session_hash,recovery_hash,session_expires_at)
        SELECT ?,?,?,? WHERE ${pendingCondition}
        ON CONFLICT(owner_hash) DO NOTHING RETURNING owner_hash`).bind(oldHash,sessionHash,nextHash,t+YEAR,nextHash,t).first();
    }
  }
  if(!row)return json({error:"IDENTITY_CHANGE_UNAVAILABLE"},409);
  // No credential or owner hash in response JSON; all existing ownership rows
  // retain their hash. Each change replaces the previous session immediately.
  return setOwnerCookie(json({protected:true,restored:path==="/api/me/recover"}),session);
}
