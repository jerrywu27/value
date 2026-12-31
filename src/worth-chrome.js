// Navigation only; never accepts a user-provided title, URL or free text.
import {mark} from '../public/worth-signature.js';
export function mast(loc,languageHref,{choice=false,sandbox=false}={}){
 const en=loc==='en',t=(a,b)=>en?b:a,home='/?lang='+loc+'#home';
 const language=languageHref?'<a class="worth-language" data-switch-lang '+(choice?'data-choice-lang ':'')+'lang="'+(en?'zh-CN':'en')+'" aria-label="'+t('Switch to English','切换至中文')+'" href="'+languageHref+'">'+(en?'中文':'English')+'</a>':'';
 return '<header class="worth-global"><a class="worth-word" '+(choice?'id="brand-home" ':'')+'aria-label="'+t('Worther 值不值首页','Worther home')+'" href="'+home+'">'+mark+'Worther</a>'+(sandbox?'<small class="worth-mode">'+t('体验区','Preview')+'</small>':'')+language+
 '<nav aria-label="'+t('主导航','Primary navigation')+'"><a class="worth-here" aria-current="location" href="'+home+'">'+t('看选择','Explore')+'</a><a href="/?lang='+loc+'#contribute">'+t('我来贡献','Contribute')+'</a><a href="/?lang='+loc+'#space">'+t('我的','My space')+'</a></nav></header>';
}
export function chrome(loc,section,back,languageHref){
 const en=loc==='en',t=(a,b)=>en?b:a,home='/?lang='+loc+'#home',view=section==='question'?'?view=question':section==='life'?'?view=note':'';
 const paths={decision:t('看其他选择','Other choices'),question:t('更多生活提问','More questions'),life:t('更多生活实测','More field notes'),museum:t('回到生活选择','Back to choices'),play:t('回到生活选择','Back to choices')};
 return mast(loc,languageHref)+'<div class="worth-context"><a data-worth-return href="'+home+view+'">← '+paths[section]+'</a>'+(back||'')+'</div>';
}
