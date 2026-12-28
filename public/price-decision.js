// Public, version-checked community reference; comparison fields never leave this DOM.
const ids=/^[a-zA-Z0-9_-]{1,100}$/, ccy=new Set(['CNY','USD','SGD','HKD','EUR','GBP','JPY']);
const el=(tag,value,cls)=>{const n=document.createElement(tag);if(value!=null)n.textContent=value;if(cls)n.className=cls;return n};
const a=(s,href)=>{const n=el('a',s,'worth-mainlink');n.href=href;return n};
export const referenceUrl=(id,lang)=>{if(!ids.test(id))throw Error('bad id');return '/?lang='+(lang==='en'?'en':'zh-CN')+'#home?view=price&ref='+id};
export function readAmount(raw,currency){
 if(!ccy.has(currency)||typeof raw!=='string'||!(currency==='JPY'?/^(?:0|[1-9]\d{0,7})$/:/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/).test(raw))return null;
 const [w,f='']=raw.split('.'),scale=currency==='JPY'?1:100,n=Number(w)*scale+(scale===1?0:Number(f.padEnd(2,'0')));
 return Number.isSafeInteger(n)&&n>0&&n<=10000000*scale?n:null;
}
export function referenceData(data,id,version){
 const s=data?.source;if(data?.schema!==1||s?.id!==id||s.version!==version||!ccy.has(s.currency)||!['闲置好物','技能服务','奇怪需求'].includes(s.category)||!Array.isArray(data.peers)||data.peers.length||!Number.isSafeInteger(s.count)||s.count<5||!['consistent','unknown','changed'].includes(s.evidenceStatus)||typeof s.title!=='string'||!s.title.trim()||s.title.length>110)throw Error('unverified');
 for(const k of ['lowerMinor','medianMinor','upperMinor'])if(!Number.isSafeInteger(s[k])||s[k]<=0||s[k]>10000000*(s.currency==='JPY'?1:100))throw Error('unverified');
 if(s.lowerMinor>s.medianMinor||s.medianMinor>s.upperMinor)throw Error('unverified');
 return {id,version,title:s.title,category:s.category,currency:s.currency,count:s.count,low:s.lowerMinor,median:s.medianMinor,high:s.upperMinor,status:s.evidenceStatus,desc:typeof s.description==='string'?s.description:'',limits:typeof s.limitations==='string'?s.limitations:''};
}
export async function loadReference(id,read){
 if(!ids.test(id))throw Error('invalid');const p=(await read('/api/topics/post?id='+encodeURIComponent(id)))?.post;
 if(p?.id!==id||!['pending','revealed'].includes(p.state))throw Error('unverified');
 if(p.state==='pending')return {pending:true,id};
 if(!Number.isSafeInteger(p.referenceVersion)||p.referenceVersion<0)throw Error('unverified');
 const s=referenceData(await read('/api/value-dossier?source='+encodeURIComponent(id+'~'+p.referenceVersion)),id,p.referenceVersion);
 if(s.currency!==p.currency||s.category!==p.category||s.title!==p.title)throw Error('changed');return s;
}
export function showDecision(box,{s,lang,read,onInvalid}){
 const en=lang==='en',t=(z,e)=>en?e:z,fmt=n=>new Intl.NumberFormat(en?'en':'zh-CN',{style:'currency',currency:s.currency,currencyDisplay:'code',minimumFractionDigits:0}).format(n/(s.currency==='JPY'?1:100));
 if(s.pending){box.append(el('p',t('这件东西还在收集独立估价。先看规格，不看卖家的心理价。','Independent estimates are still being collected. See the specifications, not the owner’s expected price.')),a(t('看规格，独立估一次 →','Read the specs and estimate →'),'/?lang='+lang+'#invite='+s.id));return}
 box.append(el('strong',t('中间一半的估价','Middle half of the estimates'),'value-band-label'),el('div',fmt(s.low)+' – '+fmt(s.high),'value-band'),el('p',t(s.count+' 份站内估价 · 中位数 '+fmt(s.median)+'。这是同一条帖子的判断，不是成交行情。',s.count+' estimates on this listing · median '+fmt(s.median)+'. These are opinions, not sale prices.')));
 if(s.desc||s.limits){const evidence=document.createElement('blockquote');evidence.textContent=[s.desc,s.limits].filter(Boolean).join(' · ');box.append(evidence)}
 if(s.status!=='consistent')box.append(el('p',s.status==='changed'?t('收集报价后资料有过修改，旧区间仅作历史记录，不能用于当前出价对照。','The details changed after estimates arrived. This is historical, not a current comparison.'):t('这条旧帖的规格历史无法核实。下方只能核对数字，不能确认是同款同成色。','The original specification history is unknown. Compare numbers only, not item equivalence.'),'value-caution'));
 if(s.status!=='changed'){
 const form=el('form',null,'value-check');form.dataset.valueCheck='';form.noValidate=true;
 const label=el('label',t('你实际看到的报价是多少？','What price were you actually offered?'));const field=el('input');field.type='text';field.inputMode=s.currency==='JPY'?'numeric':'decimal';field.maxLength=12;field.autocomplete='off';field.dataset.localQuote='';field.setAttribute('aria-label',t('只在本页对照的报价 ','Private quote in ')+s.currency);label.append(el('small',s.currency),field);
 const btn=el('button',t('对照一下','Compare quote'),'worth-turn');btn.type='submit';const out=el('p');out.dataset.quoteOutcome='';out.setAttribute('role','status');form.append(label,btn,out);
 form.onsubmit=async ev=>{ev.preventDefault();const n=readAmount(field.value.trim(),s.currency);if(n===null){out.textContent=t('请输入同币种有效报价。','Enter a valid quote in the same currency.');field.focus();return}
 btn.disabled=true;out.textContent=t('重新核对这条帖子的样本…','Checking this listing again…');
 try{const now=await loadReference(s.id,read);if(!box.isConnected)return;
 if(now.pending||now.version!==s.version||now.status!==s.status||now.low!==s.low||now.high!==s.high||now.median!==s.median||now.count!==s.count){onInvalid();return}
 const relation=n<s.low?t('低于','below'):n>s.high?t('高于','above'):t('落在','inside');out.textContent=t('你看到的 '+fmt(n)+' '+relation+'这组估价的中间区间。不是买或不买的结论。','Your '+fmt(n)+' quote is '+relation+' the middle range. That does not decide whether it is worth buying.');}
 catch(e){if(box.isConnected)onInvalid(e)}finally{if(btn.isConnected)btn.disabled=false}};
 box.append(form);}
 const label=el('label',t('价格之外：对你来说还要确认什么？','Beyond price: what would you check for yourself?'),'value-condition');const thought=el('textarea');thought.rows=2;thought.maxLength=160;thought.autocomplete='off';thought.spellcheck=false;thought.dataset.valueCondition='';thought.placeholder=s.category==='技能服务'?t('例如：交付范围里有没有我需要的修改？','For example: are the revisions I need included?'):t('例如：成色能否当面确认？我真的会经常用吗？','For example: can I inspect its condition? How often will I use it?');label.append(thought);box.append(label,el('small',t('你的报价和条件只留在本页，不会发布、保存或加进估价统计。','Your quote and conditions stay on this screen. They are never posted, saved or counted.')));
 const actions=el('div',null,'value-paths');actions.append(a(t('看完整证据和讨论 →','Read the full evidence and discussion →'),'/?lang='+lang+'#item='+s.id));
 const share=el('button',t('分享这件选择（不带我的输入）','Share this choice without my inputs'),'secondary');share.type='button';share.dataset.shareReference='';const msg=el('div');msg.setAttribute('role','status');
 share.onclick=async()=>{share.disabled=true;msg.replaceChildren();try{const now=await loadReference(s.id,read);if(!share.isConnected)return;if(now.pending||now.version!==s.version){onInvalid();return}
 const url=new URL(referenceUrl(s.id,lang),location.origin).href;
 try{await navigator.clipboard.writeText(url);msg.textContent=t('已复制公开选择链接。','Public choice link copied.');}catch{const manual=el('input');manual.readOnly=true;manual.value=url;manual.setAttribute('aria-label',t('手动复制公开链接','Copy public link manually'));msg.append(manual);manual.focus();manual.select();}}
 catch(e){if(share.isConnected)onInvalid(e)}finally{if(share.isConnected)share.disabled=false}};actions.append(share);box.append(actions,msg);
}
