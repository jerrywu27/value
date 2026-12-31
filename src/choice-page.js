import {fieldUrl} from '../public/field-subjects.js';
import {choicePath,readInvitation} from '../public/everyday-choices.js';
import {mast} from './worth-chrome.js';
import {iconHead} from '../public/worth-signature.js';

// Only the first situation is public preview copy. No API, cookies, or visitor data.
export function choicePage(url,loc,escape,sandbox){
 const p=readInvitation(url)?.prompt;
 if(!p)return null;
 const i=Number(loc==='en'),t=(zh,en)=>i?en:zh;
 const home='/?lang='+loc+'#home';
 const title=escape(p.title[i]),setup=escape(p.setup[i]);
 const art='/choice-art/'+p.id+'.svg';
 const nextLang=choicePath(p.id,i?'zh-CN':'en');
 return `<!doctype html>
<html lang="${loc}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Worther</title>
<meta name="description" content="${setup}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Worther">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${setup}">
<meta property="og:image" content="${escape(url.origin+art)}">
<meta property="og:url" content="${escape(url.origin+choicePath(p.id,loc))}">
${iconHead}<link rel="stylesheet" href="/worth-theme.css"><link rel="stylesheet" href="/worth-spine.css">
<script type="module" src="/choice-invitation.js"></script>
</head>
<body class="choice-letter">
${mast(loc,nextLang,{choice:true,sandbox})}
<main class="worth-room" data-worth-room data-invitation>
<div id="choice-letter">
<article class="wq-static">
<img alt="" class="wq-art" width="420" height="320" src="${art}">
<h1 class="wq-title">${title}</h1><p class="wq-copy">${setup}</p>
<p>${escape(p.options[0][i])} · ${escape(p.options[1][i])}</p>
<small>${t('想换个条件再选一次？请在支持 JavaScript 的浏览器打开。','Open in a browser with JavaScript for the second choice.')}</small></article></div>
<a class="field-side-link" data-field-book href="${fieldUrl(p.id,loc)}">${t('不做题，直接看同题亲历','Skip the scenario · read field notes')} ↗</a>
<a class="worth-return-home"  href="${home}">${t('回到 Worther 首页','Explore Worther')} →</a>
</main></body></html>`;
}
