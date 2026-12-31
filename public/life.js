import {fieldFor,fieldUrl} from './field-subjects.js';
import {prompts} from './everyday-choices.js';
import {checkDraftFields} from './life-field-errors.js';
import {signatureNode} from './worth-signature.js';
import {facets} from './choice-tags.js';
import {picker,entryTags} from './choice-tags-ui.js';
import {publicationHeaders} from './publication-control.js';
import {allowMutation,boundaryError,denial,localTextDraft,publicationLookup,writeGate} from './life-participation.js';
import {coverFigure,coverPicker} from './cover-picker.js';
import {validCover} from './cover-library.js';
import {currentEditions,editionState} from './life-editions.js';
import {circlesUI} from './life-circles-ui.js';
import {plainWebp} from './life-photo.js';
import {topics,openTopics,lanes,moods,flagReasons,topicBy,urlFor,uuid,safeText} from './life-catalog.js';
const loc=document.documentElement.lang,i=loc==='en'?1:0,t=(z,en)=>i?en:z,$=s=>document.querySelector(s),ctx=document.body.dataset,topic=topicBy(ctx.topic),detail=ctx.note;
const mounted=performance.now(),serverNow=()=>Number(ctx.serverNow)+(performance.now()-mounted);
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
const button=(label,fn,cls='soft')=>{const b=el('button',label,cls);b.type='button';b.onclick=fn;return b};
const anchor=(label,id)=>{const a=el('a',label);a.href=urlFor(id,loc);return a};
const status=s=>{$('[data-status]').textContent=s};const api=async(path,init={})=>{const write=!['GET','HEAD','OPTIONS'].includes((init.method||'GET').toUpperCase());if(write)await allowMutation();
 // A body must never create an owner whose only copy arrives in the publication response.
 // Only a deliberate submit reaches this branch; no draft or browsing action can bootstrap.
 const publishing=init.method==='POST'&&['/api/life/notes','/api/life/circles'].includes(path);
 if(publishing){let confirmed;try{confirmed=await publicationHeaders()}catch(e){throw Object.assign(denial('unknown'),{code:'CREATOR_SESSION_UNCONFIRMED',message:e?.message==='CREATOR_IDENTITY_INVALID'?'CREATOR_IDENTITY_INVALID':'CREATOR_SESSION_UNCONFIRMED'})}
  await allowMutation();const headers=new Headers(init.headers);for(const [key,value] of Object.entries(confirmed||{}))headers.set(key,value);
  if(headers.get('X-Worther-Existing-Owner')!=='1'||!headers.get('X-Worther-Publish-Attempt')||!headers.get('X-Worther-Publish-Check'))throw Object.assign(denial('unknown'),{code:'CREATOR_SESSION_UNCONFIRMED',message:'CREATOR_SESSION_UNCONFIRMED'});
  init={...init,headers};
 }let r;
 try{r=await fetch(path,{credentials:'same-origin',cache:'no-store',...init})}catch(e){if(write)throw denial('unknown',true);throw e}
 if(!write&&r.headers.get('X-Worther-Life-Reader')==='catalog'&&!$('[data-life-read-only]')){
  const notice=el('p',t('现在只读：可以看公开问题和接力，也能把链接发给朋友。发布、举报和撤回暂未开放。','Read-only for now: browse and share public questions and takes. Posting, reporting and withdrawal are paused.'),'tag');
  notice.dataset.lifeReadOnly='';const inbox=r.headers.get('X-Worther-Public-Takedown');
  if(inbox){const contact=el('a',t('联系运营方申请下架','Request removal'));contact.href='mailto:'+encodeURI(inbox);notice.append(' ',contact)}
  document.querySelector('main')?.prepend(notice);
 }
 if(!r.ok){const x=await r.json().catch(()=>({}));const error=Object.assign(Error(x.error||'UNAVAILABLE'),{status:r.status});if(publishing&&r.status===401)throw Object.assign(denial('unknown'),{code:'CREATOR_SESSION_UNCONFIRMED',message:'CREATOR_SESSION_UNCONFIRMED'});if(write&&x.error==='RELEASE_READ_ONLY')boundaryError(error);else if(write&&r.status>=500)throw denial('unknown',true);throw error}
 try{return await r.json()}catch(e){if(write)throw denial('unknown',true);throw e}};
const post=(path,body)=>api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const say=e=>e.code==='CREATOR_SESSION_UNCONFIRMED'?t('没有确认可管理此投稿的创作者身份，尚未发布。保留文字，请重新核对参与状态与「我的」里的身份后再试。','A creator session for managing this post could not be verified. Nothing was published. Your words are kept; recheck participation and your identity in My space before trying again.'):e.after?t('没有收到可核实的结果；请先查看「我的实测与撤回」或原帖，再决定是否重试。','No confirmed result was received. Check My notes or the original first before retrying.'):boundaryError(e)==='limited'?t('目前是只读模式，操作没有执行。','The site is read-only; the action did not take effect.'):boundaryError(e)==='unknown'?t('暂不能确认参与状态，未向服务器提交。','Participation could not be verified. No submission was sent.'):e.message==='EDITION_CLOSED'?t('这期已停止收稿。可以改选自由随手记。','This edition is closed. Try an open notebook.'):e.status===429?t('操作太快，请稍后再试。','Too many requests. Try again later.'):e.status===503?t('当前暂不能参与，请稍后重试。','Participation is currently unavailable.'):e.message==='INVALID_LIFE_NOTE'?t('请核对字数、图片和隐私信息。','Check the lengths, image and private information.'):e.status===409?t('重复操作或已达到上限。请先查看「我的实测」。','Duplicate, unavailable or quota reached. Check My notes first.'):t('操作没有完成，请重试。','That action did not finish. Please retry.');
let lane='all',seq=0,detailSeq=0,pulseSeq=0,mineSeq=0,composer=0,draftFocus=null,lastRoll=-1;
const link=id=>new URL(urlFor(id,loc),location.origin).href;
async function share(id,title,art=''){
 let url=link(id);if(id.startsWith('n/')){title=t('来 Worther 看这个选择','A choice on Worther');if(validCover(art)){const u=new URL(url);u.searchParams.set('art','1');url=u.href}}
 if(navigator.share){try{await navigator.share({title,text:title,url});return}catch(e){if(e.name==='AbortError')return}}
 try{await navigator.clipboard.writeText(title+'\n'+url);status(t('链接已复制。','Link copied.'))}catch{const field=el('textarea');field.readOnly=true;field.value=title+'\n'+url;const box=$('[data-status]');box.replaceChildren(el('span',t('手动复制：','Copy manually:')),field);field.focus();field.select()}
}
function noteCard(r,full=false){
 const n=el('article',null,'note '+r.lane),visual=el('div',null,'field-visual');n.dataset.noteId=r.id;if(r.photo){const im=el('img');im.src=r.photo;im.alt=r.alt;im.loading='lazy';visual.append(im)}else if(validCover(r.cover))visual.append(coverFigure(r.cover,r.motion,loc));
 const small=el('small',t('社区自述','Community account')+' · '+(r.root?(circles.angles[r.angle]?.[i]||''):(moods[r.mood]?.[i]||'')));if(!full){if(visual.childElementCount)n.append(visual);n.append(small)}
 const h=el(full?'h1':'h3');if(full)h.textContent=r.title;else h.append(anchor(r.title,'n/'+r.id));n.append(h,el('p',r.story));if(full){if(visual.childElementCount)n.append(visual);const mood=r.root?circles.angles[r.angle]?.[i]:moods[r.mood]?.[i];if(mood)n.append(el('small',mood))}if(r.tip)n.append(el('p',t('顺手留一招：','One tip: ')+r.tip));
 const meta=el('div',null,'tag');meta.append(r.root?anchor(t('回到大家讨论的原题','See the original question'),'n/'+r.root):anchor('# '+(topicBy(r.topic)?.title[i]||''),r.topic));n.append(meta);
 if(full&&fieldFor(r.fieldSubject)&&r.root==null){const a=el('a',t('同题亲历 · ','Other field notes · ')+fieldFor(r.fieldSubject).short[i]);a.href=fieldUrl(r.fieldSubject,loc);a.dataset.fieldBook='';n.append(a)}
 if(full){const bar=el('div',null,'actions');bar.append(button(t('接力：发我的版本','Add my take'),ev=>topicBy(r.topic)?.editorial&&editionState(topicBy(r.topic),serverNow())!=='current'?location.assign(urlFor(r.topic,loc)):r.root?location.assign(urlFor('n/'+r.root,loc)):openForm(r.topic,ev.currentTarget),''),button(t('分享这一条','Share this note'),()=>share('n/'+r.id,r.title,!r.photo?r.cover:'')),button(t('举报','Report'),ev=>report(n,r.id,ev.currentTarget)));n.append(bar)}
 return n;
}
const list=$('[data-feed]');async function feed(cursor=null){
 if(!list)return;const ticket=++seq,p=new URLSearchParams({scope:'standalone'});if(topic)p.set('topic',topic.id);else if(lane!=='all')p.set('lane',lane);if(cursor)p.set('before',cursor);if(!cursor)list.replaceChildren(el('p',t('正在取最新实测…','Checking the latest notes…')));
 try{const data=await api('/api/life/feed?'+p);if(ticket!==seq)return;const more=list.querySelector('[data-more]');more?.remove();let grid=list.querySelector('.notes');if(!cursor||!grid){grid=el('div',null,'notes');list.replaceChildren(grid)}
  if(!data.items.length&&!cursor){const em=el('div',null,'empty');em.append(el('b',t('这格还没人写，空位是真的。','No published notes here yet.')),el('p',topic?topic.pitch[i]:t('可以先逛下方编辑发起的点子，或直接写你刚吃到、玩到的东西。','Browse the editorial ideas below, or write about what you just ate or tried.')),button(t('写自己的，不用估价','Write a note, no pricing'),ev=>openForm(topic?.editorial&&ctx.editionState!=='current'?'open-'+topic.lane:topic?.id||('open-'+(lane==='all'?'eat':lane)),ev.currentTarget)));list.replaceChildren(em)}
  else data.items.forEach(r=>grid.append(noteCard(r)));
  if(data.next){const b=button(t('再看十二条','More notes'),()=>{b.disabled=true;void feed(data.next)});b.dataset.more='';list.append(b)}
 }catch{if(ticket===seq)list.replaceChildren(el('p',t('暂时取不到实时内容，没有展示旧缓存。','Could not check live notes. No cached notes shown.')),button(t('再试一次','Retry'),()=>feed()))}
}
async function pulse(){const box=$('[data-pulse]');if(!box||box.closest('details:not([open])'))return;const ticket=++pulseSeq;box.replaceChildren();try{const v=await api('/api/life/pulse');if(ticket!==pulseSeq)return;box.append(el('p',v.topics.length?t('近 7 天最新 200 条公开实测中，同题作品数（不是人数或全网热搜）。','Counts of visible notes in the latest 200 from seven days, not people or external trends.'):t('这周还没有公开实测，不生成热榜。','No public notes this week, so no chart.')));v.topics.forEach(r=>{const line=el('p');line.append(anchor(topicBy(r.topic).title[i]+' · '+r.notes+t(' 条',' notes'),r.topic));box.append(line)})}catch{if(ticket===pulseSeq)box.textContent=t('暂时不能核对。','Could not verify current counts.')}}
async function readDetail(){const box=$('[data-detail]');if(!box)return;const ticket=++detailSeq;const opening=ticket===1&&box.hasAttribute('data-initial-opening');if(!opening)box.replaceChildren();box.removeAttribute('data-initial-opening');try{const r=await api('/api/life/notes/'+detail);if(ticket===detailSeq){const back=$('[data-worth-return]');if(back)back.href='/?lang='+loc+'#home?view='+(r.kind==='question'?'question':'note');box.replaceChildren();const article=r.kind==='question'?circles.question(r):noteCard(r,true),slot=el('div');article.prepend(signatureNode(r.kind==='question'?'question':r.root?'reply':'note',loc));box.append(article);article.append(slot);void entryTags(slot,'life',r.id,loc);
 if(r.id===detail&&r.kind==='note'&&r.root==null&&uuid(r.id)){
  void import('./choice-notes-ui.js').then(({mountNote})=>{
   if(article.isConnected&&ticket===detailSeq)mountNote(article,{kind:'note',id:r.id},loc);
  }).catch(()=>{ /* Reading and posting remain available. */ });
 }}}catch(e){if(ticket===detailSeq)box.replaceChildren(el('h1',e.status===404?t('这条实测已不可见','This note is unavailable'):t('暂时不能核对这条实测','Could not verify this note')),anchor(t('回去逛逛','Back to the feed'),''))}}
let scriptPromise;async function captcha(root,action,config){
 if(!config.turnstile.enabled)return {get:()=>'',reset:()=>{},remove:()=>{}};if(!config.turnstile.siteKey)throw Error('CAPTCHA');
 if(!window.turnstile){if(!scriptPromise)scriptPromise=new Promise((ok,no)=>{const s=el('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=ok;s.onerror=()=>{s.remove();scriptPromise=null;no(Error('CAPTCHA'))};document.head.append(s)});await scriptPromise}
 if(!root.isConnected)throw Error('CANCELLED');const id=window.turnstile.render(root,{sitekey:config.turnstile.siteKey,action});return{get:()=>window.turnstile.getResponse(id),reset:()=>window.turnstile.reset(id),remove:()=>window.turnstile.remove(id)};
}
let activeGate,formOpen=false,activeTopic=null,sending=false;const formBox=$('[data-compose]');
function closeForm(){if(sending)return;composer++;activeGate?.destroy();activeGate=null;formBox.hidden=true;formBox.replaceChildren();formOpen=false;draftFocus?.focus()}
function field(f,label,kind,max,required=true){const l=el('label',label),x=el(kind);if(max)x.maxLength=max;x.required=required;l.append(x);f.append(l);return x}
// A public checklist can suggest a topic, never a private decision or verdict.
const followups={
 ...Object.fromEntries(prompts.map(p=>[p.id,p])),
 'tent-fit':{tag:'outdoors',heading:['两个人用过这顶帐篷之后','After sharing a tent'],story:['两张垫子怎么放？包最后放在哪儿？下次你会换什么？','Where did both sleeping pads and bags fit? What would you change next time?']},
 'one-painting':{tag:'culture',heading:['为一幅画出门之后','After the trip for one painting'],story:['你原本想看什么？到了现场，哪一刻让你觉得这趟值或不值？','What did you hope to see? What moment made the trip worthwhile or disappointing?']}
};
async function openForm(which,trigger,thread=null,followup=null){
 if(formOpen){formBox.scrollIntoView({block:'start'});formBox.querySelector('input,select')?.focus();return}
 formOpen=true;draftFocus=trigger;activeTopic=topicBy(which)||topicBy('open-eat');const ticket=++composer;formBox.hidden=false;formBox.replaceChildren();const f=el('form',null,'draft');f.append(el('small','W / FIELD NOTE'),el('h2',t('刚吃了、刚玩了，你说。','Just tried it? Tell us.')),el('p',t('只发你亲自体验的事，不必照着编辑点子做。别写联系方式、住址，别拍可辨认的路人。','Write from firsthand experience, with or without a prompt. No contact details, private addresses or identifiable bystanders.')));formBox.append(f);if(thread){f.querySelector('h2').textContent=circles.angles[thread.angle][i]+' · '+thread.title;f.querySelector('p').textContent=t('说说你的想法或具体经验。原题撤回时，接力也会停止公开。','Share your take or firsthand experience. Closing the question also closes its public takes.')}
 const sel=field(f,t('发到哪个话题','Choose a topic'),'select'),options=[...openTopics,...topics.filter(x=>x.id!=='crunch'||activeTopic.id===x.id),...currentEditions(serverNow())];if(activeTopic.editorial&&!options.some(k=>k.id===activeTopic.id))options.push(activeTopic);options.forEach(r=>{const o=el('option',r.title[i]);o.value=r.id;sel.append(o)});sel.value=activeTopic.id;if(thread){sel.disabled=true;sel.parentElement.hidden=true}
 const title=field(f,t('一句话标题（2–54 字）','Headline (2–54 characters)'),'input',54),story=field(f,t('发生了什么？说一个具体瞬间（6–440 字）','What happened? One concrete moment (6–440 characters)'),'textarea',440),tip=field(f,t('可选：一个窍门，或一个坑','Optional: a tip or a pitfall'),'input',120,false),mood=field(f,t('你的结论','Your verdict'),'select');Object.entries(moods).forEach(([k,v])=>{const o=el('option',v[i]);o.value=k;mood.append(o)});
 if(activeTopic?.editorial&&chosenLens!=null)story.placeholder=activeTopic.lenses[chosenLens][i+2];
 if(thread){title.required=false;title.parentElement.firstChild.textContent=t('小标题（选填）','Short title (optional)');story.parentElement.firstChild.textContent=t('接一句：你的想法或做法（6–440 字）','Your take or approach (6–440 characters)');mood.parentElement.hidden=true}
 const pic=field(f,t('可选：加一张自己的照片','Optional: one photo you took'),'input',null,false);pic.type='file';pic.accept='image/png,image/jpeg,image/webp';pic.disabled=true;const pv=el('img');pv.hidden=true;pv.alt=t('尚未发布的本机预览','Unpublished local preview');const phinfo=el('small');f.append(pv,phinfo);const alt=field(f,t('有照片时请描述画面','Describe the photo if included'),'input',80,false);alt.parentElement.hidden=true;
 const tagPick=picker(f,loc);const art=coverPicker(f,{lang:loc,inputs:[title,story,sel],context:()=>({value:title.value+' '+story.value,lane:topicBy(sel.value)?.lane})});
 let subjectChoice=null,subject=null;
 if(followup){
  const ids=new URLSearchParams(location.search).getAll('guide');subject=ids.length===1?fieldFor(ids[0]):null;
  if(subject&&!thread){
   const label=el('label',null,'check field-consent'),yes=el('input');yes.type='checkbox';yes.dataset.fieldConsent='';
   label.append(yes,el('span',t('也把这条亲历放在「'+subject.short[i]+'」原题旁，供别人对照（选填）。','Also show my note alongside “'+subject.short[i]+'” for other readers (optional).')));
   tip.parentElement.after(label);subjectChoice=yes;
   sel.addEventListener('change',()=>{yes.disabled=sel.value!=='open-'+subject.lane;if(yes.disabled)yes.checked=false});
  }
  f.querySelector('h2').textContent=followup.heading[i];
  story.placeholder=followup.story[i];
  const hint=el('p',t('只写你亲身经历的事。之前的选择不会带入投稿。','Write from your own experience. Your private choices are not included.'));
  hint.dataset.noteStarter='';
  const name=facets[followup.tag][i];
  const add=button(t('加上公开标签「'+name+'」','Add public tag “'+name+'”'),()=>{
   const chosen=tagPick.value();
   tagPick.root.open=true;
   if(!chosen.includes(followup.tag)&&chosen.length<3)tagPick.reset([...chosen,followup.tag]);
   tagPick.root.querySelector('[data-choice-code="'+followup.tag+'"]')?.focus();
  });
  tagPick.root.before(hint,add);
 }
 let base64=null,version=0,busy=false;const attempt=crypto.randomUUID();
 const cl=el('label',null,'check'),allow=el('input');allow.type='checkbox';allow.required=true;cl.append(allow,el('span',thread?t('我同意公开自己的想法及所选照片，有权分享。','I agree to publish my own take and selected photo, and have the rights to share them.'):t('我愿意公开以上文字及所选照片，确认是自己的体验、有权分享。','Publish the text and selected photo. This is my experience and I have the rights to share it.')));f.append(cl);
 const cr=el('div'),out=el('output'),buttons=el('div',null,'actions'),submit=el('button',thread?t('公开我的接力','Publish my take'):t('确认发布实测','Publish my note'));submit.type='submit';submit.disabled=true;const cancel=button(t('取消，不发布','Cancel without publishing'),closeForm);buttons.append(submit,cancel);f.append(cr,buttons,out);out.setAttribute('role','status');
 const removePhoto=button(t('移除本机照片','Remove local photo'),()=>{version++;busy=false;base64=null;art.photo(false);pic.value='';pv.removeAttribute('src');pv.hidden=true;alt.value='';alt.required=false;alt.parentElement.hidden=true;removePhoto.hidden=true;phinfo.textContent=''});removePhoto.hidden=true;pv.after(removePhoto);
 pic.onchange=async()=>{const v=++version;base64=null;pv.hidden=true;pv.removeAttribute('src');alt.parentElement.hidden=true;alt.required=false;alt.value='';removePhoto.hidden=true;const file=pic.files?.[0];art.photo(!!file);if(!file){busy=false;return}busy=true;let img;try{if(file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('IMAGE');img=await createImageBitmap(file);if(!img.width||!img.height||img.width*img.height>24000000)throw Error('IMAGE');const sc=Math.min(1,720/Math.max(img.width,img.height)),c=el('canvas');c.width=Math.max(1,Math.round(img.width*sc));c.height=Math.max(1,Math.round(img.height*sc));const g=c.getContext('2d',{alpha:false});g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);let uri;for(const q of [.77,.60,.45,.32]){uri=c.toDataURL('image/webp',q);if(uri.length<136500)break}if(!uri.startsWith('data:image/webp;base64,')||uri.length>136500)throw Error('IMAGE');if(v!==version||ticket!==composer)return;base64=plainWebp(uri);if(!base64)throw Error('IMAGE');pv.src='data:image/webp;base64,'+base64;pv.hidden=false;removePhoto.hidden=false;alt.parentElement.hidden=false;alt.required=true;phinfo.textContent=t('仅在本机缩图；确认发布才上传。','Resized locally. Uploaded only on publish.')}catch{if(v===version){art.photo(false);pic.value='';phinfo.textContent=t('图片无法处理。可改选小一些的照片，或只发文字。','Could not process image. Try a smaller photo or publish text only.')}}finally{img?.close();if(v===version)busy=false}};
 let cfg,activeCap;const draft=localTextDraft(f,thread?'reply:'+thread.id+':'+thread.angle:'note:'+activeTopic.id,{title,story,tip},allow);
 const gate=writeGate({form:f,action:submit,consent:allow,draft:true,dispose:()=>{activeCap?.remove();activeCap=null},closed:()=>{pic.disabled=true},challenge:async live=>{const conf=await api('/api/config');if(!live())return;const challenge=await captcha(cr,'life_create',conf);if(!live()){challenge.remove();return}cfg=conf;activeCap=challenge;pic.disabled=!cfg.mediaEnabled;phinfo.textContent=base64?t('照片仅在本页；确认发布才上传。','Photo stays on this page until publication.'):cfg.mediaEnabled?t('照片先在本机预览。','Local preview first.'):t('此环境不能上传实拍，可发文字或使用插画。','Photo uploads are unavailable here; text and artwork are supported.')}});activeGate=gate;
 f.onsubmit=async ev=>{ev.preventDefault();if(sending||busy||submit.disabled)return;const selected=topicBy(sel.value);if(selected?.editorial&&editionState(selected,serverNow())!=='current'){out.textContent=t('这期已停止收稿。文字仍在，可以手动改选自由随手记。','This issue is closed. Your words are still here; select an open notebook if you wish.');return}const b={...(subject&&subjectChoice?.checked&&sel.value==='open-'+subject.lane?{fieldSubject:subject.id}:{}),tags:tagPick.value(),...(!base64?art.value():{}),topic:sel.value,...(thread?{root:thread.id,angle:thread.angle}:{}),title:title.value||(thread?Array.from(story.value.trim()).slice(0,20).join(''):''),story:story.value,tip:tip.value,mood:mood.value,photo:base64,alt:base64?alt.value:'',attempt,consent:allow.checked,turnstileToken:activeCap?.get()||''};if(!checkDraftFields(f,[[title,54,thread&&!title.value?0:2],[story,440,6],[tip,120,0],...(base64?[[alt,80,2]]:[])],loc,out))return;if(thread&&!title.value&&safeText(b.title,54,2)===null&&!checkDraftFields(f,[[title,54,2]],loc,out))return;if(cfg.turnstile.enabled&&!b.turnstileToken){out.textContent=t('请先完成人机验证。','Complete verification first.');return}sending=true;submit.disabled=cancel.disabled=true;try{if(base64&&!cfg.mediaEnabled){throw Object.assign(Error('MEDIA_UNAVAILABLE'),{status:400})}const r=await post('/api/life/notes',b);if(!uuid(r?.id))throw denial('unknown',true);draft.published(b);gate.destroy();location.assign(urlFor('n/'+r.id,loc))}catch(e){out.textContent=e.message==='MEDIA_UNAVAILABLE'?t('这里暂不能上传照片，可手动移除照片后发文字。','Photo uploads are unavailable. Remove the photo to publish text.'):say(e);publicationLookup(out,e);sending=false;cancel.disabled=false;const state=boundaryError(e);if(state)gate.blocked(state);else{activeCap?.reset();submit.disabled=false}}};
 formBox.scrollIntoView({block:'start'});if(ticket===composer)title.focus({preventScroll:true});
}
async function report(n,id,trigger){
 if(n.querySelector('.flag-form'))return;const f=el('form',null,'flag-form'),s=field(f,t('举报原因','Reason for reporting'),'select');
 Object.entries(flagReasons).forEach(([k,v])=>{const o=el('option',v[i]);o.value=k;s.append(o)});
 const cr=el('div'),out=el('output'),b=el('button',t('确认举报','Submit report'));b.type='submit';b.disabled=true;f.append(cr,b);let cap,working=false;
 const cancel=button(t('取消','Cancel'),()=>{if(working)return;gate.destroy();f.remove();trigger.focus()});f.append(cancel,out);n.append(f);s.focus();
 const gate=writeGate({form:f,action:b,dispose:()=>{cap?.remove();cap=null},challenge:async live=>{const cfg=await api('/api/config');if(!live())return;const c=await captcha(cr,'life_report',cfg);if(!live()){c.remove();return}cap=c}});
 f.onsubmit=async ev=>{ev.preventDefault();if(b.disabled||working)return;working=true;b.disabled=cancel.disabled=true;try{const r=await post('/api/life/notes/'+id+'/flag',{reason:s.value,turnstileToken:cap.get()});if(r?.reported!==true)throw denial('unknown',true);gate.destroy();f.replaceChildren(el('p',t('举报已提交审核。','Report sent for review.')))}catch(e){out.textContent=e.after?t('未收到确认，不能断定举报是否送达。','No confirmation was received. Delivery of this report is unverified.'):say(e);working=false;cancel.disabled=false;const state=boundaryError(e);if(state)gate.blocked(state);else{cap?.reset();b.disabled=false}}}
}
async function mine(){const box=$('[data-mine-list]'),ticket=++mineSeq;box.replaceChildren();try{const r=await api('/api/me/life');if(ticket!==mineSeq)return;if(!r.items.length)box.append(el('p',t('这个身份还没有实测。','No notes for this identity.')));r.items.forEach(v=>{const line=el('div',null,'mine');line.append(v.state==='visible'?anchor(v.title,'n/'+v.id):el('b',t('已隐藏','Hidden')),button(t('撤回','Withdraw'),()=>{let working=false;const cancel=button(t('取消','Cancel'),()=>{if(!working){gate.destroy();void mine()}}),ok=button(t('确认撤回，不能恢复','Confirm permanent withdrawal'),async()=>{if(working||ok.disabled)return;working=true;ok.disabled=cancel.disabled=true;try{const r=await api('/api/life/notes/'+v.id,{method:'DELETE'});if(r?.removed!==true)throw denial('unknown',true);gate.destroy();await mine();if(detail)await readDetail();else{await feed();await latestQuestion()}await pulse();await circles.browse()}catch(e){status(say(e));working=false;cancel.disabled=false;const state=boundaryError(e);if(state)gate.blocked(state);else ok.disabled=false}});
 line.replaceChildren(el('span',v.kind==='question'?v.title+t('：原题及此题下的所有接力将停止公开。',': the question and all its public takes will close.'):v.title),ok,cancel);const gate=writeGate({form:line,action:ok});cancel.focus()}));box.append(line);
 if(v.state==='visible'&&fieldFor(v.fieldSubject)){
  const remove=button(t('退出同题亲历，保留原帖','Remove from this subject; keep my note'),()=>{
   const cancel=button(t('取消','Cancel'),()=>{if(!busy){gate.destroy();void mine()}}),explain=el('span',t('不再出现在这道题旁，原帖和已有原帖链接保留。','Your note and its original link will stay public. Only its placement on this subject is removed.'));
   let busy=false;const ok=button(t('确认解除关联','Confirm removal from subject'),async()=>{
    if(busy||ok.disabled)return;busy=true;ok.disabled=cancel.disabled=true;
    try{const out=await api('/api/life/notes/'+v.id+'/field-subject',{method:'DELETE'});if(out?.unlinked!==true)throw denial('unknown',true);
     gate.destroy();await mine();if(detail)await readDetail();status(t('已解除同题展示，原帖仍保留。','Removed from the subject. The original note is still public.'))}
    catch(e){status(say(e));busy=false;cancel.disabled=false;const state=boundaryError(e);if(state)gate.blocked(state);else ok.disabled=false}
   });line.replaceChildren(explain,ok,cancel);const gate=writeGate({form:line,action:ok});cancel.focus();
  });line.append(remove);
 }
 if(v.state==='visible'){const slot=el('div'),manage=button(t('内容标签','Content tags'),()=>{manage.remove();void entryTags(slot,'life',v.id,loc,true)});line.append(manage,slot);const pref=el('details'),summary=el('summary',t('站外分享标题','Title on external preview cards')),copy=el('p',t('默认只显示这是问题或亲历，不给站外卡片你的标题。打开后，接收链接的平台可读取这条公开标题；关闭不会收回它们已经缓存的预览。正文和他人的回答不进入卡片文案。','Default cards describe the type without your title. If you allow it, the receiving platform can read this public title. Turning it off cannot recall previews it has already cached. The body and other people’s replies are excluded from card text.')),check=el('input'),label=el('label'),msg=el('p');pref.dataset.socialPref='';check.type='checkbox';check.checked=!!v.shareTitle;label.append(check,document.createTextNode(t('允许站外预览显示这条标题','Allow this title in external link previews')));msg.setAttribute('role','status');
 const save=button(t('保存分享选择','Save sharing choice'),async()=>{save.disabled=true;try{const r=await api('/api/life/notes/'+v.id+'/social-title',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({allow:check.checked,revision:v.shareTitleRevision})});if(r?.allowed!==check.checked||!Number.isSafeInteger(r.revision))throw Error();v.shareTitleRevision=r.revision;v.shareTitle=+r.allowed;msg.textContent=r.allowed?t('已允许这条标题出现在站外卡片。','This title is allowed on external cards.'):t('已关闭；新读取的卡片不带标题。','Off. Newly fetched cards omit the title.')}catch(e){msg.textContent=e.status===409?t('设置已改变，请重新打开“我的实测”核对。','This setting changed. Reopen My notes to check.'):t('更改未确认，请重新核对。','Change not confirmed. Please verify again.')}finally{save.disabled=false}});
 pref.append(summary,copy,label,save,msg);line.append(pref)}})}catch(e){if(ticket===mineSeq)box.append(el('p',e.status===401?t('没有创作者会话。浏览不用登录。','No creator session. Browsing needs no sign-in.'):say(e)))}}
// On a shared compose destination the visitor came to write, not to fetch the directory first.
const pathOnly=location.pathname.replace(/\/$/,'');
const directComposer=(pathOnly==='/life/circles'&&location.hash==='#ask')||(pathOnly==='/life'&&location.hash==='#write');
let readingQueue=[],released=!directComposer,releaseTimer;
function releaseReading(){if(released)return;released=true;clearTimeout(releaseTimer);document.removeEventListener('worther-composer-settled',releaseReading);const q=readingQueue;readingQueue=[];for(const run of q)run()}
function afterComposer(run){if(released)run();else readingQueue.push(run)}
if(directComposer){document.addEventListener('worther-composer-settled',releaseReading,{once:true});releaseTimer=setTimeout(releaseReading,27500)}
let chosenLens=null;document.querySelectorAll('[data-lens]').forEach(b=>{b.disabled=false;b.onclick=()=>{chosenLens=Number(b.dataset.lens);document.querySelectorAll('[data-lens]').forEach(s=>s.setAttribute('aria-pressed',String(s===b)));$('[data-lens-out]').textContent=topic.lenses[chosenLens][i+2]}});const circles=circlesUI({i,t,$,el,button,anchor,api,post,field,captcha,share,report,openForm,noteCard,status,say,urlFor,loc,lanes,afterComposer});circles.init();document.querySelectorAll('[data-filter],[data-create],[data-surprise],[data-share],[data-mine]').forEach(b=>b.disabled=false);
let questionRun=0;
async function latestQuestion(){const slot=$('[data-latest-question]');if(!slot)return;const ticket=++questionRun;slot.replaceChildren(el('p',t('正在核对公开问题…','Checking current questions…')));try{
 const params=lane==='all'?'':'?lane='+encodeURIComponent(lane),v=await api('/api/life/circles'+params);if(ticket!==questionRun||!slot.isConnected)return;if(!Array.isArray(v.items))throw Error();const q=v.items[0];if(q&&(!uuid(q.id)||q.kind&&q.kind!=='question'||typeof q.title!=='string'))throw Error();
 slot.replaceChildren(q?anchor(q.title,'n/'+q.id):el('p',t('这里还没有公开的问题。','No public question here yet.')));
 }catch{if(ticket===questionRun&&slot.isConnected)slot.replaceChildren(el('p',t('暂时不能核对问题，不展示旧内容。','Cannot verify questions now. No old result is shown.')),button(t('重试','Retry'),latestQuestion))}}
const pulseDesk=$('[data-life-pulse]');if(pulseDesk)pulseDesk.addEventListener('toggle',()=>{if(pulseDesk.open)void pulse()});
document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{lane=b.dataset.filter;document.querySelectorAll('[data-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));document.querySelectorAll('[data-editorial]').forEach(a=>a.hidden=lane!=='all'&&a.dataset.lane!==lane);void latestQuestion();void feed()});
document.querySelectorAll('[data-create]').forEach(b=>b.onclick=()=>openForm(topic?.id||('open-'+(lane==='all'?'eat':lane)),b));$('[data-mine]').onclick=mine;
const sh=$('[data-share]');if(sh)sh.onclick=()=>share(topic.id,topic.title[i]);const su=$('[data-surprise]');if(su)su.onclick=()=>{const pool=topics.filter(x=>x.id!=='crunch').filter(x=>lane==='all'||x.lane===lane);let j=Math.floor(Math.random()*pool.length);if(j===lastRoll&&pool.length>1)j=(j+1)%pool.length;lastRoll=j;location.assign(urlFor(pool[j].id,loc))};
if(detail)void readDetail();else afterComposer(()=>{void feed();void latestQuestion();void pulse()});window.addEventListener('pageshow',ev=>{if(ev.persisted){void circles.browse();mineSeq++;$('[data-mine-list]').replaceChildren();if(detail)void readDetail();else{void feed();void latestQuestion();void pulse()}}});

// Recheck on the Worker at the announced cutoff, without throwing away a draft.
if(ctx.nextCutover){const delay=Math.max(0,Number(ctx.nextCutover)-serverNow()+120);setTimeout(()=>{if(!formOpen&&!document.querySelector('[data-ask-box] form'))location.reload();else{status(t('这页的推荐期已变化。草稿保留；提交时会重新核对话题。','The editorial window changed. Your draft is preserved; the topic is checked again on submit.'));if(topic?.editorial&&editionState(topic,serverNow())!=='current')document.querySelectorAll('[data-create]').forEach(b=>b.disabled=true)}},Math.min(delay,2147483000))}

// Explicit navigation from the contribution desk opens the existing composer only; no submit or data in the URL.
if(location.hash==='#write'&&!ctx.topic&&!detail&&pathOnly==='/life'){
 const start=$('[data-create]'),keys=new URLSearchParams(location.search).getAll('guide');
 if(start&&keys.length===1&&Object.hasOwn(followups,keys[0]))void openForm('open-'+(followups[keys[0]].lane||'roam'),start,null,followups[keys[0]]);
 else start?.click();
}
if(location.hash==='#ask'&&location.pathname.replace(/\/$/,'')==='/life/circles')document.querySelector('[data-ask]')?.click();

// Revalidate the opened public comparison on a return to the tab, without publishing or touching the private composer.
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(detail)circles.recheckQuestion();else if($('[data-latest-question]')&&!formOpen)void latestQuestion()}});
