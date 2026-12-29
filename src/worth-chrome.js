// The same destinations and mark on independent, shareable SSR pages.
// All paths and language choices are derived from known constants, never user copy.
import {mark} from '../public/worth-signature.js';
export function chrome(loc,section,back,languageHref){
 const en=loc==='en',t=(a,b)=>en?b:a,home='/?lang='+loc+'#home',view=section==='question'?'?view=question':section==='life'?'?view=note':'';
 const names={decision:t('编辑核对单','Editorial checklist'),question:t('生活提问与不同做法','Community questions & approaches'),life:t('生活实测与社区提问','Field notes & questions'),museum:t('留下值得再看的依据','Evidence worth keeping'),play:t('练习自己的判断','Practise your judgment')};
 const lang=languageHref?'<a data-switch-lang href="'+languageHref+'">'+(en?'中文':'EN')+'</a>':'';
 return '<header class="worth-global"><a class="worth-word" aria-label="'+t('Worther 值不值首页','Worther home')+'" href="'+home+'">'+mark+'Worther</a><nav aria-label="'+t('主导航','Primary navigation')+'"><a href="'+home+'">'+t('看选择','Explore')+'</a><a href="/?lang='+loc+'#contribute">'+t('我来贡献','Contribute')+'</a><a href="/?lang='+loc+'#space">'+t('我的','My space')+'</a>'+lang+'</nav></header><div class="worth-context"><a data-worth-return href="'+home+view+'">'+t('回判断现场','Back to choices')+'</a> / <strong>'+names[section]+'</strong>'+(back||'')+'</div>';
}
