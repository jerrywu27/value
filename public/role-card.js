import {artPath,editionFor,rolePath} from './role-index.js';
import {stories} from './role-scenes.js';
import {draw} from './choice-postcard.js';
import {qrMatrix} from './share-poster.js';
import {palette} from './visual-palette.js';

// Fixed public text and one role. No answers, paired role or incoming URL.
export async function roleCard(id,loc,me){
 const path=rolePath(id,loc,me),q=editionFor(id),i=Number(loc==='en');
 const role=stories[id].roles[q.roles.indexOf(me)];
 const canvas=document.createElement('canvas');
 canvas.width=1080;canvas.height=1440;
 const c=canvas.getContext('2d'),img=new Image();
 img.src=artPath(me);await img.decode();
 c.textBaseline='top';
 c.fillStyle=id==='pals'?palette.tint:'#faedda';
 c.fillRect(0,0,1080,1440);
 c.fillStyle=palette.accent;
 draw(c,'Worther',62,50,380,57,850,1);
 c.textAlign='right';
 draw(c,q.label[i],1010,63,535,35,630,1);
 c.fillStyle=palette.surface;
 c.beginPath();c.arc(540,426,255,0,Math.PI*2);c.fill();
 c.drawImage(img,224,151,632,539);
 c.textAlign='center';c.fillStyle=palette.ink;
 draw(c,role.name[i],540,721,950,96,860,1);
 draw(c,role.line[i],540,876,925,52,660,2);
 c.fillStyle=palette.muted;
 draw(c,i?'Worther · Just for fun':'Worther 趣味测评',540,1040,840,30,560,1);
 c.textAlign='left';c.fillStyle=palette.surface;
 c.fillRect(0,1110,1080,330);
 c.fillStyle=palette.ink;
 draw(c,q.title[i],62,1172,628,52,775,2);
 c.fillStyle=palette.accent;
 draw(c,i?'Scan to find our pairing':'扫码测一测，看看咱俩是哪种组合',64,1338,641,35,670,1);
 const bits=qrMatrix(new URL(path,location.origin).href);
 const n=bits.length,unit=Math.floor(312/(n+8)),off=Math.floor(n*unit/2);
 if(unit<3)throw Error('QR too dense');
 c.fillStyle='#101a14';
 bits.forEach((row,y)=>row.forEach((bit,x)=>{if(bit)c.fillRect(889-off+x*unit,1274-off+y*unit,unit,unit)}));
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG failed')),'image/png'));
}
