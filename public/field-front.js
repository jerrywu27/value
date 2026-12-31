import {fieldFor,fieldUrl,sourceUrl} from './field-subjects.js';
// Reader-curated paths through existing originals, not a claim about popularity or availability.
const fronts=[
 {id:'one-painting',tab:['看展','A day out'],detail:['馆藏不等于今天在展。想看原作，先查这次的展单；想看虹桥下的船，先放大数字图。','In the collection is not the same as on display. For the original, check the show list. For the boat below the bridge, zoom in online.']},
 {id:'mystery',tab:['吃点','Food'],detail:['袋里有三款，偏偏你最怕肉桂。有一个细节，可能让你从“算了”变成“试试”。','Three mystery bakes. Cinnamon is the one you dislike. One detail could change “no thanks” into “why not?”']},
 {id:'tent-fit',tab:['露营','Camping'],detail:['两个人躺得下，不等于还能把包打开。先把两张垫子和两只包摆进同一张图。','Two people can lie down. Can they still open both packs? Try fitting the pads and bags on the same plan.']}
];
const node=(tag,cls,txt)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e};
export function fieldFront(loc){
 const i=Number(loc==='en'),t=(z,en)=>i?en:z;
 const box=node('section','field-front'),cap=node('div','field-front-top'),mark=node('small','',t('W / 一件值得想的事','W / ONE THING TO WEIGH')),tabs=node('div','field-picks');tabs.setAttribute('aria-label',t('换个话题','Choose a subject'));
 cap.append(mark,tabs);const deck=node('div','field-front-body'),body=node('div','field-front-copy'),art=node('img','field-front-art'),kind=node('small'),headline=node('h2'),context=node('p'),links=node('div','field-links'),read=node('a','field-cta'),real=node('a','field-side-link');art.alt='';art.width=170;art.height=132;
 links.append(read,real);body.append(kind,headline,context,links);deck.append(body,art);box.append(cap,deck);
 let empty=false,idx=0;const buttons=[];
 function select(n){idx=n;const f=fronts[idx],s=fieldFor(f.id);box.dataset.fieldFront=s.id;kind.textContent=s.id==='one-painting'?t('编辑整理 · 据故宫公开资料','From the editors · Palace Museum sources'):s.type==='guide'?t('编辑整理 · 据 REI 帐篷选购说明','From the editors · REI tent guide'):t('编辑情境 · 非店铺报价','Editorial scenario · not a store offer');
  art.src=s.id==='one-painting'?'/field-art/painting-route.svg':s.art;headline.textContent=s.title[i];context.textContent=f.detail[i];read.textContent=s.type==='guide'?t('按我的情况查一查 →','Check my situation →'):t('换个条件，我还会选吗？ →','Would one detail change my mind? →');
  read.href=sourceUrl(s,loc);real.textContent=empty?t('我遇到过，留一笔','I’ve tried this'):t('同题亲历 ↗','Field notes ↗');real.href=empty?'/life/?lang='+loc+'&guide='+s.id+'#write':fieldUrl(s.id,loc);
  buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===idx)));
 }
 fronts.forEach((f,k)=>{const b=node('button','',f.tab[i]);b.type='button';b.onclick=()=>select(k);tabs.append(b);buttons.push(b)});select(0);box.updateKnownEmpty=v=>{if(empty!==v&&document.activeElement!==real){empty=v;select(idx)}};return box;
}
