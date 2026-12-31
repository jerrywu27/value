(() => {
  const CHANGE_SIGNAL="value_identity_changed_v1";
  const localCreatorKeys=["value_saved_posts_v1","value_publish_draft_v1","value_creator_reply_templates_v1","value_creator_comment_drafts_v1","value_creator_follow_sync_v1","value_creator_mute_sync_v1"];
  const en=()=>uiLocale==="en";
  const t=(zh,english)=>en()?english:zh;
  let knownState=null,checking=false;
  function clearCreatorLocal(){
    try{for(const key of localCreatorKeys)localStorage.removeItem(key)}catch{}
    window.ValueWatchlist?.invalidate();
    window.ValueIntents?.invalidate();
    window.ValueSearches?.invalidate();
  }
  function changed(clear){
    if(clear)clearCreatorLocal();
    // Never put a key, session, owner hash or user content in storage/events.
    try{localStorage.setItem(CHANGE_SIGNAL,String(Date.now()))}catch{}
    // Keep the active help and status visible after this tab changes identity.
    if(document.querySelector('[data-space-group="access"][open]')){
      try{history.replaceState({...history.state,resume:"access"},"")}catch{}
    }
    location.reload();
  }
  window.addEventListener("storage",event=>{
    if(event.key===CHANGE_SIGNAL)location.reload();
  });
  async function checkRevoked(){
    if(checking||!["legacy","protected"].includes(knownState))return;
    checking=true;
    try{
      const status=await api("/api/me/identity");
      if(status.state==="invalid"||status.state==="missing"){
        // Do not render old server-backed personal data after another browser
        // recovered the identity. Preserve unsynced local drafts until an
        // explicit switch/end confirmation.
        try{localStorage.removeItem("value_saved_posts_v1")}catch{}
        window.ValueWatchlist?.invalidate();
        window.ValueIntents?.invalidate();
        window.ValueSearches?.invalidate();
        location.reload();
      }
    }catch{}finally{checking=false}
  }
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void checkRevoked()});
  window.addEventListener("pageshow",e=>{if(e.persisted)void checkRevoked()});
  async function mount(root){
    if(!root)return;
    let status,mode=null,replacement="",expires=0,busy=false,timer=null;
    const current=()=>root.isConnected;
    function scrub(){
      replacement="";expires=0;mode=null;
      clearTimeout(timer);
      const code=root.querySelector("[data-identity-code]");
      if(code)code.textContent="";
      const old=root.querySelector("[data-identity-old]");
      if(old)old.value="";
      const box=root.querySelector("[data-identity-prepared]");
      if(box)box.hidden=true;
      const saved=root.querySelector("[data-identity-saved]");
      if(saved)saved.checked=false;
    }
    const setMessage=message=>{const el=root.querySelector("[data-identity-status]");if(el)el.textContent=message};
    root.innerHTML=`<div class="section-title"><h2>${t("匿名身份与安全备份","Anonymous identity & recovery")}</h2></div>
      <p class="muted">${t("内容、收藏、关注、通知、交易意向和图片资产属于同一匿名创作者身份。恢复在新浏览器生效后，旧会话和已用恢复码都会失效。估价记录使用独立设备身份，不随创作者恢复。","Posts, saves, follows, notifications, expressions of interest and media belong to one anonymous creator identity. Recovery replaces the old session and used key. Estimates have a separate device identity and do not transfer.")}</p>
      <p role="status" aria-live="polite" class="muted" data-identity-status>${t("正在检查身份…","Checking identity…")}</p>`;
    try{status=await api("/api/me/identity")}catch{
      if(current())setMessage(t("身份状态暂时无法读取，请刷新重试。","Identity unavailable. Refresh to retry."));
      return;
    }
    if(!current())return;
    knownState=status.state;
    const valid=["legacy","protected"].includes(status.state);
    const protectedIdentity=status.state==="protected";
    const copy=status.state==="protected"?t("已启用恢复保护。恢复码不再显示，丢失时可在当前有效会话生成新的备份。","Recovery is enabled. The stored key cannot be shown again; replace it from this active session if lost."):
      status.state==="legacy"?t("当前仅有浏览器凭据，建议立即建立可吊销恢复码，否则清除 Cookie 可能无法找回。","Browser-only identity. Set up a revocable recovery key before clearing cookies."):
      status.state==="invalid"?t("当前会话无效、已过期或已在别处恢复。请使用保存的恢复码，或明确结束本地会话。","This session is invalid, expired or replaced elsewhere. Recover with your saved key or explicitly end this local session."):
      t("当前没有匿名创作者身份。可恢复已有身份，或开始新身份。","No creator identity in this browser. Recover an existing identity or start a new one.");
    setMessage(copy);
    root.insertAdjacentHTML("beforeend",`
      <div class="actions">
        ${valid?`<button type="button" data-identity-prepare="activate">${protectedIdentity?t("更换恢复码","Replace recovery key"):t("启用安全恢复码","Set up recovery key")}</button>`:""}
        ${status.state==="missing"?`<button type="button" class="secondary" data-identity-start>${t("开始新身份","Start new identity")}</button>`:""}
        ${protectedIdentity||status.state==="invalid"?`<button type="button" class="secondary" data-identity-end>${t("结束本浏览器会话","End this browser session")}</button>`:""}
      </div>
      <details style="margin-top:12px" data-identity-restore-panel>
        <summary>${t("使用已有恢复码找回身份","Recover an existing identity")}</summary>
        <p class="muted">${t("支持已保存的旧版 UUID 恢复码（有既存创作者记录且未升级时）或新版 wr1_ 恢复码。恢复会替换本浏览器的创作者身份，不合并数据；先保存当前身份的恢复码及本地草稿。","Use a saved legacy UUID (only for an existing, not-yet-upgraded identity) or a wr1_ key. Recovery replaces this browser's creator identity, never merges data. Back up any existing identity and local drafts first.")}</p>
        <label class="muted">${t("原恢复码","Existing recovery key")}<input type="password" data-identity-old maxlength="68" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${t("原恢复码","Existing recovery key")}" style="width:100%"></label>
        <button type="button" class="secondary" data-identity-prepare="recover" style="margin-top:8px">${t("准备一次性替换恢复码","Prepare a replacement key")}</button>
      </details>
      <div data-identity-prepared hidden style="margin:12px 0;padding:12px;border:1px solid var(--line);border-radius:12px">
        <p class="muted">${t("先保存下方新恢复码到独立密码管理器或离线位置，再确认。须在 15 分钟内激活；成功后不再显示。不要截图分享、发送给客服或放到公开内容中。","Save this new key in a password manager or offline before confirming. Activate it within 15 minutes; it cannot be shown again after activation. Never share it with support or in public posts.")}</p>
        <code data-identity-code style="display:block;overflow-wrap:anywhere;font-size:15px;user-select:all"></code>
        <div class="actions"><button type="button" class="secondary" data-identity-copy>${t("复制新恢复码","Copy new key")}</button><button type="button" class="secondary" data-identity-cancel>${t("取消并隐藏","Cancel & hide")}</button></div>
        <label style="display:flex;gap:8px;align-items:center;margin:10px 0"><input type="checkbox" data-identity-saved>${t("我已离线保存新恢复码","I saved the new key offline")}</label>
        <button type="button" data-identity-commit disabled>${t("确认并生效","Confirm & activate")}</button>
      </div>
      <p class="muted">${t("没有实名账号、找回邮件或短信。若有效会话和恢复码都丢失，平台无法恢复创作者身份。","No real-name account, recovery email or SMS. If both the active session and recovery key are lost, this identity cannot be restored.")}</p>`);
    // A restoration form remains accessible even without active ownership.
    if(!valid)root.querySelector("[data-identity-restore-panel]").open=true;
    const commit=root.querySelector("[data-identity-commit]");
    root.querySelector("[data-identity-saved]").addEventListener("change",e=>{commit.disabled=!e.target.checked||busy});
    root.addEventListener("click",async event=>{
      const button=event.target.closest("button");
      if(!button||busy)return;
      if(button.hasAttribute("data-identity-cancel")){
        scrub();setMessage(t("已取消，旧凭据不变。","Cancelled. Existing credentials are unchanged."));return;
      }
      if(button.hasAttribute("data-identity-copy")){
        if(!replacement||Date.now()>=expires)return;
        try{await navigator.clipboard.writeText(replacement);setMessage(t("已复制，请离线保存。","Copied. Save it offline."))}
        catch{setMessage(t("复制失败，请手动选择并复制。","Copy failed. Select and copy the key manually."))}
        return;
      }
      const prepare=button.getAttribute("data-identity-prepare");
      if(prepare==="recover"){
        if(!/^(wr1_[a-f0-9]{64}|[a-f0-9-]{36})$/i.test(root.querySelector("[data-identity-old]").value.trim())){
          setMessage(t("请输入之前保存的恢复码。","Enter the recovery key you saved."));return;
        }
      }
      busy=true;button.disabled=true;
      try{
        if(prepare){
          // Preserve the old password input only while preparing a replacement.
          const old=prepare==="recover"?root.querySelector("[data-identity-old]").value:"";
          scrub();
          if(prepare==="recover")root.querySelector("[data-identity-old]").value=old;
          const result=await api("/api/me/recovery-code/prepare",{method:"POST",body:{}});
          if(!current())return;
          replacement=result.code;mode=prepare;expires=Date.now()+result.expiresIn*1000;
          root.querySelector("[data-identity-prepared]").hidden=false;
          root.querySelector("[data-identity-code]").textContent=replacement;
          commit.disabled=true;
          timer=setTimeout(()=>{scrub();setMessage(t("新恢复码已过期，请重新准备。","Replacement expired. Prepare a new key."))},result.expiresIn*1000);
          setMessage(t("新恢复码尚未生效，保存后再确认。","New key is not active yet. Save before confirming."));
        }else if(button.hasAttribute("data-identity-commit")){
          if(!replacement||Date.now()>=expires||!root.querySelector("[data-identity-saved]").checked)return;
          const recovering=mode==="recover";
          if(recovering&&!confirm(t("确定切换到已有身份？不会合并数据；当前浏览器的创作者草稿、回复模板和缓存收藏将清除。","Switch identity? Data will not merge; this browser's creator drafts, reply templates and cached saves will be cleared.")))return;
          const code=recovering?root.querySelector("[data-identity-old]").value.trim():undefined;
          await api(recovering?"/api/me/recover":"/api/me/recovery-code",{method:"POST",body:{saved:true,replacement,code,switchIdentity:recovering}});
          scrub();changed(recovering);
        }else if(button.hasAttribute("data-identity-end")){
          if(!confirm(t("确认结束当前会话？创作者草稿、回复模板和缓存收藏将从此浏览器清除；服务器内容不删除。以后恢复需已保存的恢复码。","End this session? Creator drafts, reply templates and cached saves in this browser will be cleared. Server data is not deleted; recovery requires your saved key.")))return;
          await api("/api/me/session/end",{method:"POST",body:{confirm:true}});
          scrub();changed(true);
        }else if(button.hasAttribute("data-identity-start")){
          await api("/api/me/saved");changed(false);
        }
      }catch(error){
        // Do not echo server errors, submitted credentials or key values.
        setMessage(error.status===429?t("操作频繁，请稍后再试。","Too many attempts. Try again later."):
          t("未能确认变更：原凭据可能无效、已被使用或新码过期。如果请求结果不确定，请刷新身份状态并使用已保存的新恢复码尝试恢复。","Change not confirmed: the old key may be invalid or spent, or the replacement expired. If the result is uncertain, refresh and try recovery with the saved replacement."));
      }finally{
        busy=false;if(current()){button.disabled=false;commit.disabled=!replacement||!root.querySelector("[data-identity-saved]").checked}
      }
    });
    const detached=new MutationObserver(()=>{
      if(!current()){scrub();detached.disconnect();window.removeEventListener("pagehide",scrub)}
    });
    detached.observe(document.querySelector("#app"),{childList:true});
    window.addEventListener("pagehide",scrub,{once:true});
  }
  window.ValueIdentity={mount,checkRevoked};
})();
