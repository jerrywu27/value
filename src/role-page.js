import {mast} from './worth-chrome.js';
import {iconHead} from '../public/worth-signature.js';
import {parseRole,rolePath} from '../public/role-index.js';

export function rolePage(url,lang,escape,sandbox){
 const choice=parseRole(url);
 if(!choice)return null;
 const {q}=choice,i=Number(lang==='en'),title=escape(q.title[i]),hook=escape(q.hook[i]);
 const alt=rolePath(q.id,i?'zh-CN':'en');
 return `<!doctype html><html lang="${lang}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Worther</title><meta name="description" content="${hook}">
<meta property="og:title" content="${title}"><meta property="og:description" content="${hook}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Worther">
<meta property="og:url" content="${escape(url.origin+rolePath(q.id,lang))}">
<meta property="og:image" content="${escape(url.origin+'/role-art/'+q.roles[0]+'.svg')}">
${iconHead}<link rel="stylesheet" href="/worth-theme.css"><link rel="stylesheet" href="/worth-spine.css">
<link rel="stylesheet" href="/role.css"><script type="module" src="/role-play.js"></script></head>
<body class="choice-letter role-page">
${mast(lang,alt,{choice:true,sandbox})}
<template id="role-alt-mast">${mast(i?'zh-CN':'en',rolePath(q.id,lang),{choice:true,sandbox})}</template>
<main id="role"><article><h1>${title}</h1><p>${hook}</p>
<noscript>${i?'Turn on JavaScript to take this quiz.':'请开启 JavaScript 完成测评。'}</noscript></article></main>
<a class="role-home" href="/?lang=${lang}#home">← ${i?'Back to Worther':'回到 Worther 首页'}</a>
</body></html>`;
}
