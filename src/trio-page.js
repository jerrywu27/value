import {readTrio,trioPath} from '../public/trios.js';
import {promptFor} from '../public/everyday-choices.js';
import {mast} from './worth-chrome.js';
import {iconHead} from '../public/worth-signature.js';

// The server sees the public set only. A forwarded message has the same
// preview and the same no-script question as a clean invitation.
export function trioPage(url,loc,escape,sandbox){
 const input=readTrio(url);
 if(!input)return null;
 const {deck}=input,i=Number(loc==='en'),t=(z,en)=>i?en:z;
 const first=promptFor(deck.ids[0]);
 const head=escape(deck.name[i]+t(' · 一起选三题',' · Three together'));
 const title=escape(first.title[i]),setup=escape(first.setup[i]);
 const art='/choice-art/'+first.id+'.svg';
 return `<!doctype html><html lang="${loc}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${head} · Worther</title>
<meta name="description" content="${title} ${setup}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Worther">
<meta property="og:title" content="${head}"><meta property="og:description" content="${title} ${setup}">
<meta property="og:url" content="${escape(url.origin+trioPath(deck.id,loc))}">
<meta property="og:image" content="${escape(url.origin+art)}">
${iconHead}<link rel="stylesheet" href="/worth-theme.css"><link rel="stylesheet" href="/worth-spine.css">
<link rel="stylesheet" href="/trio.css"><script type="module" src="/trio-play.js"></script></head>
<body class="choice-letter trio-page">
${mast(loc,trioPath(deck.id,i?'zh-CN':'en'),{choice:true,sandbox})}
<main id="trio">
<article class="tr-play"><div class="tr-bar">${head}</div>
<img class="tr-art" width="420" height="320" src="${art}" alt="">
<div class="tr-body"><h1>${title}</h1><p>${setup}</p>
<p>${escape(first.options[0][i])} · ${escape(first.options[1][i])}</p>
<small>${t('在支持 JavaScript 的浏览器里完成三题，看看彼此的选择。','Open in a browser with JavaScript to play and compare.')}</small></div>
</article></main>
<a class="worth-return-home" href="/?lang=${loc}#home">${t('回到 Worther 首页','Explore Worther')} →</a>
</body></html>`;
}
