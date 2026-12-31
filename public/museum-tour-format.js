import {rooms,roomById,lang} from './museum-catalog.js';
const z=(zh,en)=>[zh,en];
export const themes=[
 {id:'second-look',title:z('原来还可以这样看','Give It a Second Look'),q:z('展品没有变。是哪条线索让你改了主意？','The exhibit stayed the same. Which clue changed your mind?')},
 {id:'hidden-work',title:z('把看不见的摆上台','Put the Invisible on Display'),q:z('如果拿走那些看不见的准备，还剩下什么？','Remove the invisible preparation. What is left?')},
 {id:'one-question',title:z('如果只能追问一句','One More Question'),q:z('如果只能再问一句，你舍不得删掉哪句？','If you could ask one more thing, which question would you keep?')}
];
export const themeById=x=>themes.find(t=>t.id===x)||null;
export const editorial=r=>'guide-'+r.id;
export const tourToken=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
export function stopType(x){if(typeof x!=='string')return null;const r=rooms.find(r=>editorial(r)===x);if(r)return {kind:'guide',room:r};if(x.startsWith('piece-')&&tourToken(x.slice(6)))return {kind:'piece',key:x.slice(6)};return null}
export function goodStops(s,min=2){return Array.isArray(s)&&s.length>=min&&s.length<=3&&new Set(s).size===s.length&&s.every(x=>!!stopType(x))}
export function parseStops(hash){if(typeof hash!=='string'||hash.length>145||!hash.startsWith('#stops='))return null;const s=hash.slice(7).split('~');return goodStops(s)?s:null}
export const tourUrl=(theme,stops,locale)=>themeById(theme)&&goodStops(stops)?'/museum/tour/'+theme+'?lang='+lang(locale)+'#stops='+stops.join('~'):null;
export const builderUrl=locale=>'/museum/studio?lang='+lang(locale);
export const DRAFT='worther_museum_mini_draft_v1';
export function draftValue(v){return v&&Object.keys(v).sort().join(',')==='stops,theme'&&themeById(v.theme)&&goodStops(v.stops,0)?{theme:v.theme,stops:[...v.stops]}:null}
export function validExhibit(r,k){return r&&r.tourKey===k&&tourToken(k)&&roomById(r.room)&&tourToken(r.ticket)&&typeof r.title==='string'&&typeof r.facts==='string'&&typeof r.limits==='string'&&Number.isInteger(r.lens)&&[0,1,2].includes(r.lens)}
