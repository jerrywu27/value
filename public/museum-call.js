import {rooms,roomById,museumUrl} from './museum-catalog.js';
import {calls} from './museum-call-brief.js';
import {publicChecks} from './creator-brief.js';
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n};
const link=(txt,href)=>{const a=el('a',txt,'secondary');a.href=href;return a};
const btn=(txt,action)=>{const b=el('button',txt,'secondary');b.type='button';if(action)b.onclick=action;return b};
const label=(text,field)=>{const l=el('label');l.append(el('span',text),field);return l};
const pick=(loc,zh,en)=>loc==='en'?en:zh;
export function mount(host,roomId,locale,apply) {
 const room=roomById(roomId),copy=calls[roomId];if(!room||!copy)return;
 let sealed=false,notice='';
 const scratch=['input','textarea','textarea'].map((tag,k)=>{const a=el(tag);a.id='call-'+['question','observed','limit'][k];a.maxLength=[60,600,250][k];a.autocomplete='off';a.required=k<2;if(k===0)a.type='text';else a.rows=k===1?3:2;return a});
 const msgs={invalid:['请先写自己的问题和观察事实。','Write your own question and an observed fact first.'],sensitive:['文字里像是有联系方式或心理价。请检查后再带入公开字段。','This looks like a contact detail or target price. Review it before transferring to public fields.'],busy:['正式草稿已有内容，未覆盖。可选择、复制上面的文字，再自行补充原稿。','Your existing draft was not overwritten. Select and copy what you want, then edit it yourself.'],ok:['已带入下方待确认的草稿。还没发布，也没有参展。','Transferred to the draft below. Nothing has been posted or entered.']};
 function draw(loc){const en=loc==='en',i=en?1:0,t=(a,b)=>pick(loc,a,b);host.replaceChildren();host.className='panel museum-call-card';host.dataset.museumCall='';const cap=el('small','W / OPEN CALL · '+room.title[i],'pill'),h=el('h1',copy[0][i]),desc=el('p',copy[1][i]),f=el('form',null,'form');f.noValidate=true;const status=el('p',notice?msgs[notice][i]:'','muted');status.setAttribute('role','status');f.append(label(t('我的原创问题（用作标题）','My original question (listing title)'),scratch[0]),label(t('我亲自观察到的事实','What I observed firsthand'),scratch[1]),label(t('没测过或做不到的事（可选）','Untested or unavailable (optional)'),scratch[2]));scratch[0].placeholder=copy[2][i];
 const submit=el('button',t('带入下方正式草稿','Transfer into the listing draft'));submit.type='submit';submit.disabled=sealed;const inspect=btn(t('去正式草稿核对并填写心理价','Review the listing and enter my target price'),()=>document.querySelector('#ask')?.focus());inspect.hidden=!sealed;if(sealed)status.classList.add('call-stamped');f.append(submit,status,inspect);f.onsubmit=e=>{e.preventDefault();if(sealed)return;const [title,description,limits]=scratch.map(a=>a.value.trim());notice=!title||!description?'invalid':publicChecks({title,description,limits}).length?'sensitive':apply({title,description,limits,category:room.cat})?'ok':'busy';if(notice==='ok'){sealed=true;submit.disabled=true;inspect.hidden=false;status.classList.add('call-stamped');}status.textContent=msgs[notice][i];if(notice==='busy'){scratch[0].focus();scratch[0].select();}};
 const help=el('p',t('这是编辑出的征集题，不是投稿示例。上面只写自己的观察；没带入的文字只在此页。正式发布时，问题、事实与限制会公开。不要写身份、联系地址或心理价。','An editorial brief, not a sample submission. Write your own observations. Untransferred text stays on this page. When you publish, the question, facts and limits become public. Leave out identities, addresses and target prices.'),'muted');
 host.append(cap,h,desc,help,f,link(t('回到本馆','Back to this room'),museumUrl(room,loc)),document.createTextNode(' · '),link(t('已发过帖子？看我的候场台 →','Already published? Open my staging desk →'),'#museum-desk'));}draw(locale);host.callLocale=draw;
}
const stages={
 waiting:['等待独立估价','Waiting for independent estimates','邀请别人根据同一份事实作判断，不要暗示价格。','Invite others to judge the same evidence without suggesting a price.'],
 'needs-evidence':['先补一条亲眼看到的事实','Add a firsthand observation first','第一份估价前补全事实说明，再邀请别人。','Complete the evidence before you invite the first estimate.'],
 'missing-baseline':['开始估价时缺少事实说明','Facts missing from the original round','这轮估价没有同时期的事实说明，补写不会把旧判断变成可追溯证据。无需重发原帖。','Adding facts now cannot verify the basis of older estimates. There is no need to repost.'],
 changed:['这轮证据不可追溯','This round has no stable baseline','不能将修改前后的判断混作同一件展品。原帖仍可使用，不必重发或再拉估价。','Estimates made under different or unknown evidence cannot form an exhibit. Keep the original post; more votes are not the fix.'],
 ready:['可以挑展签','Ready to choose a label','已具备条件，仍未参展。点开核对并决定是否公开展出。','Eligible, but not exhibited. Review the label and decide whether to enter.'],
 full:['符合条件，展位已满','Eligible; your wall is full','最多同时参展三件。可自愿撤下一件后再决定，不会自动替换。','Up to three active exhibits. You may withdraw one before entering another; nothing is replaced automatically.'],
 exhibiting:['已自愿参展','Entered by you','你可随时撤展；允许访客策展是另一项独立选择。','Withdraw at any time. Allowing visitor tours is a separate choice.'],
 unsupported:['暂无对应展厅','No matching exhibition room','当前分类未开放参展。','This category has no open exhibition room.']
};
export function desk(app,locale,api) {
 const i=locale==='en'?1:0,t=(a,b)=>pick(locale,a,b),host=el('section',null,'panel museum-call-card');host.dataset.museumDesk='';const h=el('h1',t('我的展品候场台','My exhibit staging desk')),body=el('div'),status=el('p',null,'muted');status.setAttribute('role','status');let run=0,last=null;
 const refresh=btn(t('重新核对','Check again'),()=>load(null));host.append(el('small','W / BACKSTAGE','pill'),h,el('p',t('只给当前创作者看。只列本人当前公开的帖子，按发布时间排列；进入候场台不会发布、邀请或送展。','Only for the current creator. Lists your currently public posts, newest first. Opening this desk does not publish, invite or enter anything.')),refresh,status,body);
 const nav=el('nav',null,'actions');nav.setAttribute('aria-label',t('三馆征集','Exhibition open calls'));rooms.forEach(r=>nav.append(link(r.title[i]+' ↗','#open-call='+r.id)));host.append(nav);app.replaceChildren(host);
 async function load(cursor){const seq=++run;last=cursor;body.replaceChildren();if(document.hidden)return;status.textContent=t('正在核对当前证据…','Checking current evidence…');try{
 const data=await api('/api/me/museum/desk'+(cursor?'?before='+encodeURIComponent(cursor):''));if(!host.isConnected||seq!==run||document.hidden)return;status.textContent=t('本人当前展位：','Your occupied spaces: ')+data.slots+' / 3';
 if(!data.items.length)body.append(el('p',t('这里还没有可列出的公开帖子。选择下面的一馆，写一条自己的观察；只有你确认发布后才会出现。','No public listings to show here. Choose a room below to write an observation. It appears only if you actually publish.')));
 for(const item of data.items){const r=roomById(item.room),s=stages[item.stage]||stages.unsupported,a=el('article',null,'card'),actions=el('div',null,'actions');a.dataset.callStage=item.stage;a.append(el('small',r?r.title[i]:t('其他分类','Other category'),'pill'),el('h2',item.title),el('strong',s[i]),el('p',s[2+i]));if(item.stage==='waiting')a.append(el('p',t('距离五份有效估价还差 ','Independent estimates still needed: ')+(5-item.count)+(i?'':' 份。')));
 const action=(attr,text)=>{const b=btn(text);b.setAttribute(attr,item.id);actions.append(b)};
 if(item.stage==='needs-evidence')action('data-evidence-edit',t('补事实说明','Add evidence'));if(item.stage==='waiting')action('data-invite-post',t('发独立盲估邀请','Make a blind invitation'));
 if(item.stage==='ready'||item.stage==='exhibiting')action('data-museum-edit',item.stage==='ready'?t('核对并选择展签','Review and choose a label'):t('管理授权或撤展','Manage consent or withdraw'));
 if(item.stage==='exhibiting'&&r)actions.append(link(t('打开公开展签','Open public exhibit'),museumUrl(r,locale)+'#piece='+item.ticket));
 actions.append(link(t('查看原帖','Open listing'),'#item='+encodeURIComponent(item.id)));a.append(actions);body.append(a);}
 if(data.next)body.append(btn(t('看下一页','Next page'),()=>load(data.next)));if(cursor)body.append(btn(t('回到最新','Back to newest'),()=>load(null)));
 }catch(e){if(!host.isConnected||seq!==run)return;body.replaceChildren();status.textContent=e.status===401?t('这台设备没有可用的创作者身份。可在我的空间恢复已有身份，或先写新草稿。','No creator session available on this device. Recover your identity in My space or start a draft.'):t('暂时无法核对。没有展示过时的候场结果，请重试。','Current eligibility is unavailable. No old results are displayed; try again.');body.append(link(t('去我的空间','My space'),'#space'));}}
 const visibility=()=>{if(!host.isConnected)return;if(document.hidden){++run;body.replaceChildren();status.textContent='';}else load(last);};document.addEventListener('visibilitychange',visibility);
 const close=e=>{if(host.isConnected&&['museum-editor','evidence-dialog'].includes(e.target?.id))load(last)};document.addEventListener('close',close,true);
 const obs=new MutationObserver(()=>{if(host.isConnected)return;obs.disconnect();document.removeEventListener('visibilitychange',visibility);document.removeEventListener('close',close,true)});obs.observe(app,{childList:true});load(null);
}
window.ValueMuseumCall={mount,desk};
