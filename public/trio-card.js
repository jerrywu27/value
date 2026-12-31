import {palette} from './visual-palette.js';
import {draw} from './choice-postcard.js';
import {trioFor,trioPath,validPicks} from './trios.js';
import {promptFor} from './everyday-choices.js';
import {qrMatrix} from './share-poster.js';

const hooks={
 meal:['咱俩能吃到一块吗？','Would we order alike?'],
 trip:['一起旅行，咱俩合拍吗？','Would we travel well together?'],
 weekend:['这周末，咱俩怎么过？','What would our weekend look like?'],
 home:['一起住，会选得一样吗？','If we shared a place, would we agree?']
};

// Draw only the three original situations. The QR is an explicitly shared
// comparison: include the sender's six picks but no referral or prior guest.
export async function trioCard(id,loc,picks){
 const deck=trioFor(id),i=Number(loc==='en');
 if(!deck||!validPicks(picks))throw Error('Invalid invitation');
 const url=new URL(trioPath(id,loc,picks),location.origin);
 const prompts=deck.ids.map(promptFor);
 const images=await Promise.all(prompts.map(async p=>{
  const img=new Image();
  img.src='/choice-art/'+p.id+'.svg';
  await img.decode();
  return img;
 }));
 const c=document.createElement('canvas');c.width=1080;c.height=1440;
 const ctx=c.getContext('2d');
 const rect=(x,y,w,h,r,fill)=>{
  ctx.fillStyle=fill;ctx.beginPath();
  if(ctx.roundRect)ctx.roundRect(x,y,w,h,r);
  else ctx.rect(x,y,w,h);
  ctx.fill();
 };
 ctx.textBaseline='top';
 rect(0,0,c.width,c.height,0,palette.tint);
 ctx.fillStyle=palette.accent;
 draw(ctx,'Worther',65,54,464,58,900,1);
 ctx.textAlign='right';
 draw(ctx,deck.name[i],1010,70,450,35,670,1);
 ctx.textAlign='left';ctx.fillStyle=palette.ink;
 const hook=hooks[id]?.[i]||(i?'Which pick will split us?':'这三题，咱俩会差在哪儿？');
 draw(ctx,hook,64,161,950,74,800,2);
 rect(56,365,968,675,35,palette.surface);
 for(const [n,p] of prompts.entries()){
  const y=365+225*n;
  if(n)rect(99,y,880,2,0,palette.line);
  ctx.drawImage(images[n],82,y+32,210,160);
  ctx.fillStyle=palette.accent;
  draw(ctx,'0'+(n+1)+'  /  '+p.theme[i],322,y+40,650,29,600,1);
  ctx.fillStyle=palette.ink;
  draw(ctx,p.title[i],320,y+87,658,44,730,2);
 }
 rect(0,1100,1080,340,0,palette.surface);
 ctx.fillStyle=palette.ink;
 draw(ctx,i?'Scan to compare picks':'扫码，和我一起选',64,1189,656,57,800,2);
 ctx.fillStyle=palette.muted;
 draw(ctx,i?'The QR includes my six picks.':'码里有我的六次选择。答完再看。',65,1334,682,33,540,2);
 const matrix=qrMatrix(url.href),n=matrix.length,unit=Math.floor(320/(n+8));
 if(unit<3)throw Error('QR too dense');
 const left=888-Math.floor(n*unit/2),top=1270-Math.floor(n*unit/2);
 ctx.fillStyle='#101a14';
 matrix.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect(left+x*unit,top+y*unit,unit,unit)}));
 return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('Cannot create image')),'image/png'));
}
