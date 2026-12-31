// A local draft is an explicit snapshot, never a participation signal, retry queue or public post.
import {checkParticipation,invalidateParticipation} from './participation-state.js';
const prefix='worther:life:tab-draft:v1:',ttl=86400000;
const label=(z,e)=>document.documentElement.lang==='en'?e:z;
const node=(type,txt)=>{const x=document.createElement(type);if(txt)x.textContent=txt;return x};
const ctl=(txt,name,fn)=>{const b=node('button',txt);b.type='button';b.className='soft';b.setAttribute(name,'');b.onclick=fn;return b};
const safeScope=s=>typeof s==='string'&&/^(question|note:[a-z0-9-]{1,80}|reply:[a-f0-9-]{36}:(same|different|alternative))$/.test(s);
const fieldBounds={title:54,story:440,tip:120};
export function localTextDraft(form,scope,fields,consent){
 if(!safeScope(scope))return {published(){}};
 const key=prefix+scope,details=node('details'),sum=node('summary',label('保留一份本页文字','Keep a copy of my text')),info=node('p',label('手动保存到这个浏览器标签页，不上传。只留标题、正文和文字提示；不存照片、配图、选项或公开同意。关闭标签页可能丢失，24 小时后不再恢复。共用电脑时请主动清除。','Save only when you choose, in this browser tab. Includes only your headline, writing and tip, never photos, artwork, choices or consent. Closing the tab can lose it. Expires after 24 hours. Clear it on a shared computer.')),row=node('div'),out=node('span');out.setAttribute('role','status');out.setAttribute('data-draft-status','');
 details.className='local-text-draft';row.className='actions';const entries=Object.entries(fields).filter(([k])=>Object.hasOwn(fieldBounds,k));let askedOverwrite=false;
 function get(){const raw=sessionStorage.getItem(key);if(!raw)return null;let d;try{d=JSON.parse(raw)}catch{}
  if(!d||!Number.isSafeInteger(d.until)||d.until<=Date.now()||d.until>Date.now()+ttl||!d.values||Object.getPrototypeOf(d.values)!==Object.prototype||Object.keys(d.values).length!==entries.length||entries.some(([k,x])=>typeof d.values[k]!=='string'||d.values[k].length>Math.min(x.maxLength,fieldBounds[k]))){sessionStorage.removeItem(key);return null}return d}
 function failed(){out.textContent=label('浏览器没有确认保存或清除。页面上的文字仍在；离开前请自行复制。','The browser did not confirm storage. Your form is unchanged; copy the text before leaving.')}
 const save=ctl(label('仅保存本标签页草稿','Save in this tab only'),'data-draft-save',()=>{
  try{const data=Object.fromEntries(entries.map(([k,x])=>[k,x.value.slice(0,Math.min(x.maxLength,fieldBounds[k]))]));if(!Object.values(data).some(x=>x.trim())){out.textContent=label('还没有可保存的文字。','There are no words to save yet.');return}
   // Retain bounded data; expired snapshots are removed on the next explicit save.
   const keys=Object.keys(sessionStorage).filter(x=>x.startsWith(prefix));let count=0;
   for(const k of keys){let d;try{d=JSON.parse(sessionStorage.getItem(k))}catch{}if(!Number.isSafeInteger(d?.until)||d.until<=Date.now()||d.until>Date.now()+ttl)sessionStorage.removeItem(k);else count++}
   if(count>=12&&!get()){out.textContent=label('本标签页已有 12 份草稿。请先在之前的题目清除一份，或复制本页文字。','This tab holds 12 drafts. Clear one at its original question, or copy your text.');return}
   const raw=JSON.stringify({until:Date.now()+ttl,values:data});sessionStorage.setItem(key,raw);if(sessionStorage.getItem(key)!==raw)throw Error('NOT_SAVED');
   askedOverwrite=false;out.textContent=label('这份文字已保存在当前标签页，没有发布。后续修改需再次保存。','Text saved in this tab, not published. Save again after further edits.');
  }catch{failed()}
 });
 const restore=ctl(label('恢复本标签页草稿','Restore tab draft'),'data-draft-restore',()=>{
  try{const d=get();if(!d){out.textContent=label('这里没有可恢复的文字草稿。','There is no restorable text draft here.');return}
   const conflict=entries.some(([k,x])=>x.value&&x.value!==d.values[k]);if(conflict&&!askedOverwrite){askedOverwrite=true;out.textContent=label('恢复会替换正在编辑的文字。确认替换，请再按一次恢复。','Restoring replaces the text you are editing. Press Restore again to confirm.');return}
   for(const [k,x] of entries){x.value=d.values[k];x.dispatchEvent(new Event('input',{bubbles:true}))}askedOverwrite=false;if(consent)consent.checked=false;
   out.textContent=label('只恢复了文字。请重新检查配图、选项和公开同意；没有发布。','Only your text was restored. Review the artwork, settings and consent again. Nothing was posted.');
  }catch{failed()}
 });
 const discard=ctl(label('清除已存草稿','Delete saved draft'),'data-draft-discard',()=>{try{sessionStorage.removeItem(key);if(sessionStorage.getItem(key)!==null)throw Error('NOT_REMOVED');askedOverwrite=false;out.textContent=label('已清除本地副本，不影响当前编辑框。','Saved copy removed. The current form was not changed.')}catch{failed()}});
 form.addEventListener('input',()=>{askedOverwrite=false});row.append(save,restore,discard);details.append(sum,info,row,out);form.append(details);
 try{if(get()){details.open=true;out.textContent=label('本标签页有一份文字草稿。恢复不会发布。','A text draft is available in this tab. Restoring never publishes it.')}}catch{/* Storage may be unavailable. No claim made. */}
 return {published(sent){try{const old=get();if(old&&sent&&entries.every(([k])=>old.values[k]===sent[k]))sessionStorage.removeItem(key)}catch{/* Successful server receipt need not depend on storage. */}}}
}
export const denial=(state,after=false)=>Object.assign(Error(state==='limited'?'RELEASE_READ_ONLY':'PARTICIPATION_UNKNOWN'),{status:503,participation:state,after});
export async function allowMutation(){let state;try{state=await checkParticipation({force:true})}catch{state='unknown'}if(state!=='open')throw denial(state==='limited'?'limited':'unknown')}
export function boundaryError(err){
 if(err.participation)return err.participation;
 if(err.message==='RELEASE_READ_ONLY'){invalidateParticipation('limited');return 'limited'}
 return null;
}
// Uncertain publication receipts are never replayed. Bring the existing owner
// desk within reach without dropping the current composer or its local draft.
export function publicationLookup(output,error){
 const prior=output.nextElementSibling;if(prior?.matches('[data-publication-lookup]'))prior.remove();
 if(!error?.after)return;
 const b=ctl(label('查看我的发布与撤回','Check my published notes & withdrawal'),'data-publication-lookup',()=>{
  const mine=document.querySelector('[data-mine]');if(mine){mine.click();mine.scrollIntoView({block:'center'});mine.focus({preventScroll:true})}
 });output.after(b);
}
// One controller owns the state marker, its retry, and the lifetime of an active challenge.
export function writeGate({form,action,consent,challenge,dispose,closed=()=>{},draft=false}){
 const panel=node('div'),msg=node('p'),retry=ctl(label('重新检查参与状态','Check participation again'),'data-participation-retry',()=>check());
 panel.className='life-write-gate';panel.setAttribute('role','status');const back=node('a',label('先读编辑核对单','Read an editorial checklist'));back.href='/life/check/secondhand-phone?lang='+(document.documentElement.lang==='en'?'en':'zh-CN');panel.append(msg,retry,back);form.prepend(panel);
 let version=0,disposed=false,timer;const current=v=>!disposed&&form.isConnected&&v===version;
 function paint(state){panel.dataset.participationState=state;action.disabled=state!=='open';panel.hidden=state==='open';retry.hidden=state==='checking'||state==='open';back.hidden=state==='open'||state==='checking';
  msg.textContent=state==='checking'?label('正在检查是否可以参与…','Checking whether participation is open…'):state==='limited'?label('目前是只读模式，这里不能提交。','This site is read-only. Submissions are closed.'):state==='unknown'?label('暂时无法确认是否可以参与，提交已暂停。','Participation could not be verified. Submitting is paused.'):'';
  if(state!=='checking')document.dispatchEvent(new Event('worther-composer-settled'));
  if(draft&&state==='checking')msg.textContent=label('可以先写，正在核对是否开放；尚未提交。','You can start writing while we check availability. Nothing has been sent.');
  if(draft&&(state==='limited'||state==='unknown'))msg.textContent+=' '+label('文字仍可编辑；可在下方手动保存本标签页草稿，不会发布。','You can still edit. Save a text draft in this tab below; it will not be published.');
 }
 function blocked(state){clearTimeout(timer);++version;dispose?.();if(consent)consent.checked=false;closed();paint(state==='limited'?'limited':'unknown')}
 async function check(){const v=++version;if(consent&&['unknown','limited'].includes(panel.dataset.participationState))consent.checked=false;dispose?.();paint('checking');clearTimeout(timer);timer=setTimeout(()=>{if(current(v))blocked('unknown')},26000);try{
  const state=await checkParticipation({force:true});if(!current(v))return;if(state!=='open'){blocked(state);return}
  if(challenge)await challenge(()=>current(v));if(current(v)){clearTimeout(timer);paint('open')}
 }catch{if(current(v))blocked('unknown')}}
 function destroy(){clearTimeout(timer);disposed=true;++version;dispose?.();document.dispatchEvent(new Event('worther-composer-settled'))}
 paint('checking');void check();return {blocked,check,destroy};
}
