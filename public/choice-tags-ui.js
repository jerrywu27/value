import {facets,isFacet,tagList,tagUrl} from './choice-tags.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const b=(text,fn)=>{const n=el('button',text);n.type='button';n.onclick=fn;return n};
const a=(text,href)=>{const n=el('a',text);n.href=href;return n};
const words=loc=>(z,e)=>loc==='en'?e:z,idx=loc=>+(loc==='en');
const ribbon=(key,loc)=>a('# '+facets[key][idx(loc)],tagUrl(key,loc));
function skin(){if(document.querySelector('link[data-choice-skin]'))return;const s=el('link');s.rel='stylesheet';s.href='/choice-tags.css';s.dataset.choiceSkin='';document.head.append(s)}
async function request(path,method='GET',body){const r=await fetch(path,{method,credentials:method==='GET'?'omit':'same-origin',cache:'no-store',referrerPolicy:'no-referrer',...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});if(!r.ok)throw Object.assign(Error('Unable to check tags'),{status:r.status});return r.json()}
export function picker(root,loc,initial=[],mode='content'){
 skin();const t=words(loc),d=el('details',null,'choice-picker'),title=el('summary'),hint=el('p',mode==='private'?t('只存在这台浏览器。保存不会搜索或公开；点某个标签时，网站才查询这一个标签。','Kept on this browser. Saving is not a search or publication. Only an opened tag is queried.'):mode==='creator'?t('由你自述，仅展示在已公开主页及其标签结果。不是认证，不关联生活帖或估价身份。','Your own description, for this public profile and its tag results only. Not a credential or a link to other identities.'):t('只描述这条内容，不代表作者身份、认证或价格；选中的标签会公开。','Describe this entry, not its author, certification or price. Chosen tags will be public.'));
 root.append(d);d.dataset.choicePicker=mode;d.append(title,hint);
 let selected=tagList(initial)||[];const buttons=new Map();
 const refresh=()=>{title.textContent=(mode==='private'?t('我的兴趣与取舍','My interests and priorities'):mode==='creator'?t('选择我的公开标签','Choose public profile tags'):t('内容标签（选填）','Content tags (optional)'))+' · '+selected.length+'/3';for(const [key,n]of buttons){n.setAttribute('aria-pressed',String(selected.includes(key)));n.disabled=!selected.includes(key)&&selected.length>=3}};
 for(const [g,title]of [['interest',t('关心什么','Interests')],['lens',t('选择时在意什么','Decision lenses')]]){
  const field=el('fieldset'),legend=el('legend',title),row=el('div',null,'choice-chips');field.append(legend,row);d.append(field);
  for(const [key,rowData]of Object.entries(facets).filter(([,v])=>v[2]===g)){const n=b(rowData[idx(loc)],()=>{selected=selected.includes(key)?selected.filter(k=>k!==key):selected.length<3?[...selected,key]:selected;refresh()});n.dataset.choiceCode=key;buttons.set(key,n);row.append(n)}
 }refresh();return {root:d,value:()=>[...selected],reset:(v=[])=>{selected=tagList(v)||[];refresh()}}
}
export function privatePanel(root,loc){
 const t=words(loc),key='worther-choice-lenses-v1';let saved=[];try{saved=tagList(JSON.parse(localStorage.getItem(key)))||[]}catch{}
 const box=el('section',null,'choice-private'),p=picker(box,loc,saved,'private'),fav=el('div',null,'choice-chips'),out=el('p');out.setAttribute('role','status');root.append(box);box.append(fav,out);
 const render=()=>{fav.replaceChildren();if(saved.length)fav.append(el('span',t('我的快捷筛选','My shortcuts')));for(const k of saved)fav.append(ribbon(k,loc))};render();
 function save(clear){const v=clear?[]:p.value();try{if(v.length)localStorage.setItem(key,JSON.stringify(v));else localStorage.removeItem(key);const actual=tagList(JSON.parse(localStorage.getItem(key)||'[]'));if(!actual||JSON.stringify(actual)!==JSON.stringify(v))throw Error();saved=v;p.reset(v);render();out.textContent=clear?t('已从此浏览器清除。','Cleared from this browser.'):t('已保存在这台浏览器；未公开。','Saved only on this browser.') }catch{out.textContent=t('浏览器未允许保存，未确认更改。','Browser storage is unavailable. Changes were not confirmed.')}}
 const controls=el('div',null,'choice-actions');controls.append(b(t('只保存在本机','Save on this browser'),()=>save(false)),b(t('清除本机选择','Clear on this browser'),()=>save(true)));p.root.append(controls)
}
export function tagShelf(wrap,thread,loc){
 skin();const t=words(loc),params=new URL(location.href).searchParams,keys=params.getAll('tag'),tag=keys.length===1&&isFacet(keys[0])?keys[0]:null,box=el('details',null,'choice-shelf'),sum=el('summary',t('按我在乎的事找：兴趣与标签','Find choices by interest or priority'));
 box.dataset.choiceShelf='';box.append(sum);wrap.insertBefore(box,thread);
 const body=el('div'),cloud=el('div',null,'choice-chips'),res=el('section',null,'choice-results');box.append(body);body.append(el('p',t('找标了同一个标签的问题、亲历、估价和公开创作者。标签由作者选，不按热度或你看过什么排序。','Find questions, firsthand accounts, price checks and public creators who chose the same tag. No popularity or behavioural ranking.')),cloud);
 for(const k of Object.keys(facets)){const link=ribbon(k,loc);link.dataset.choiceFilter=k;if(k===tag)link.setAttribute('aria-current','true');cloud.append(link)}
 privatePanel(body,loc);body.append(res);if(!keys.length)return;
 box.open=true;wrap.dataset.choiceLooking='';const back=a(t('清除筛选，回全部选择','Clear filter and return to all choices'),'/?lang='+loc+'#home');body.prepend(back,res);if(!tag){res.textContent=t('这个标签无效，没有用别的内容代替。','Unknown tag; no unrelated results are substituted.');return}
 let ticket=0;
 const refresh=async()=>{const v=++ticket;res.replaceChildren(el('p',t('正在核对仍公开的内容…','Checking current public entries…')));try{
 const r=await request('/api/choice-tags?tag='+encodeURIComponent(tag));if(!res.isConnected||v!==ticket)return;
 if(r.tag!==tag||!r.groups||r.perGroup!==8)throw Error();const nodes=[el('h2','# '+facets[tag][idx(loc)])];let count=0;
 const labels={question:t('问题','Question'),note:t('亲历','Firsthand'),blind:t('独立估价','Blind estimate'),reference:t('价格参考','Price reference'),creator:t('自述标签 · 公开主页','Self-described · public creator')};
 for(const kind of ['life','post','creator']){const g=r.groups[kind];if(!Array.isArray(g?.items)||g.items.length>8)throw Error();if(!g.items.length)continue;
 const list=el('ul');for(const x of g.items){if(typeof x?.id!=='string'||!(/^[a-zA-Z0-9_-]{1,100}$/).test(x.id)||!Object.hasOwn(labels,x.type))throw Error();
 const to=kind==='life'?'/life/n/'+x.id+'?lang='+loc:'/?lang='+loc+'#'+(kind==='creator'?'creator=':x.type==='blind'?'invite=':'item=')+x.id;
 const li=el('li');li.append(el('small',labels[x.type]),a(x.title||t('不剧透的物品估价','Spoiler-free price check'),to));list.append(li);count++}nodes.push(list);if(g.more)nodes.push(el('small',t('此类只显示最近标注的 8 项。','Showing the 8 most recently tagged in this group.')))}
 if(!count)nodes.push(el('p',t('还没有人把公开内容或主页标为这个标签。可以换个标签，或回全部选择。','No public entries or profiles currently have this tag. Try another tag or return to all choices.')));res.replaceChildren(...nodes);
 }catch{if(res.isConnected&&v===ticket)res.replaceChildren(el('p',t('现在无法核对标签，未展示缓存结果。','Tags cannot be verified now. No cached results are shown.')),b(t('再试一次','Retry'),refresh))}};
 res.setAttribute('aria-live','polite');const wake=()=>{if(!res.isConnected){window.removeEventListener('focus',wake);window.removeEventListener('pageshow',wake);return}void refresh()};window.addEventListener('focus',wake);window.addEventListener('pageshow',wake);void refresh()
}
export async function entryTags(root,kind,id,loc,edit=false){
 if(!root||!root.isConnected)return;skin();const t=words(loc),path='/api/choice-tags/'+kind+'/'+encodeURIComponent(id);
 let seq=0;const load=async()=>{if(!root.isConnected)return;const version=++seq;root.replaceChildren();try{
 const r=await request(path);if(!root.isConnected||version!==seq)return;const tags=tagList(r?.tags);if(!tags||typeof r.revision!=='string')throw Error();
 if(tags.length){const row=el('div',null,'choice-chips');row.append(el('small',kind==='creator'?t('创作者自选','Self-described'):t('这条内容的标签','Tagged by its author')));for(const k of tags)row.append(ribbon(k,loc));root.append(row)}
 if(!edit)return;
 const show=b(kind==='creator'?t('管理我的公开标签','Edit my public profile tags'):t('管理这条内容的标签','Edit tags for this entry'),()=>{show.remove();const pick=picker(root,loc,tags,kind==='creator'?'creator':'content');pick.root.open=true;const out=el('p');out.setAttribute('role','status');const save=b(t('确认公开所选标签','Confirm public tags'),async()=>{save.disabled=true;try{
  const v=pick.value(),s=await request(path,'PUT',{tags:v,revision:r.revision,publicConsent:true});if(!tagList(s.tags)||s.revision===r.revision)throw Error();document.dispatchEvent(new CustomEvent('choice-tags-saved',{detail:{path}}));if(root.isConnected)await load()
 }catch(e){out.textContent=e.status===409?t('标签已改变，请重新读取再修改。','Tags changed. Reload before editing.'):t('保存未确认，请重新核对。','Save not confirmed. Verify the current tags.');save.disabled=false}});const cancel=b(t('重新读取','Reload tags'),()=>load());pick.root.append(save,cancel,out)});root.append(show)
 }catch{if(edit&&root.isConnected&&version===seq)root.replaceChildren(el('p',t('当前无法管理此项标签。','Tags for this entry cannot be managed now.')),b(t('重新检查','Retry'),load))}};
 // A restored document must not revive tags for a withdrawn or hidden source.
 const listeners=new AbortController(),options={signal:listeners.signal};
 const recheck=()=>{if(!root.isConnected){listeners.abort();return}void load()};
 window.addEventListener('pageshow',e=>{if(e.persisted)recheck()},options);
 if(!edit){document.addEventListener('visibilitychange',()=>{if(!document.hidden)recheck()},options);document.addEventListener('choice-tags-saved',e=>{if(e.detail?.path===path)recheck()},options)}
 await load()
}
