import {palette} from './visual-palette.js';
// Only a vetted editorial prompt can enter this renderer. Nothing is uploaded.
import {promptFor,choicePath} from './everyday-choices.js';
import {qrMatrix} from './share-poster.js';

function lines(ctx,text,width){
 const out=[];let line='';
 for(const part of text.split(/(\s+|[\u3000-\u9fff\uff00-\uffef])/u).filter(Boolean)){
  if(line&&ctx.measureText(line+part).width>width&&!/^[，。？、！,.?!]/.test(part)){
   out.push(line.trim());line='';
  }
  line+=(line?part:part.trimStart());
 }
 if(line.trim())out.push(line.trim());
 return out;
}
// Keep units and short phrases together on small chat thumbnails.
function splitClause(text){
 const cuts=Array.from(text.matchAll(/[，。]/g),m=>m.index+1).filter(n=>n<text.length);
 if(!cuts.length)return text;
 const distance=n=>Math.abs(text.length/2-n);
 const split=cuts.reduce((a,b)=>distance(a)<=distance(b)?a:b);
 return text.slice(0,split)+'\n'+text.slice(split);
}
export function draw(ctx,text,x,y,width,size,weight,maxLines){
 let rows;
 do{
  ctx.font=weight+' '+size+'px system-ui, sans-serif';
  rows=text.split('\n').flatMap(part=>lines(ctx,part,width));
  if(rows.length<=maxLines&&rows.every(r=>ctx.measureText(r).width<=width+10))break;
  size-=2;
 }while(size>=22);
 if(rows.length>maxLines)throw Error('Too many lines');
 for(const row of rows){ctx.fillText(row,x,y);y+=Math.ceil(size*1.26)}
}
export async function postcard(id,loc,origin){
 const p=promptFor(id),u=new URL(origin);
 if(!p||!['https:','http:'].includes(u.protocol)||u.origin!==location.origin)throw Error('Unknown card');
 const i=Number(loc==='en'),url=new URL(choicePath(id,loc),u.origin).href;
 const c=document.createElement('canvas');c.width=1080;c.height=1440;
 const ctx=c.getContext('2d'),image=new Image();
 image.src='/choice-art/'+p.id+'.svg';
 await image.decode();
 ctx.fillStyle=palette.canvas;ctx.fillRect(0,0,c.width,c.height);
 ctx.drawImage(image,120,90,840,640);
 ctx.textBaseline='top';ctx.fillStyle=palette.ink;
 draw(ctx,'Worther',72,56,440,57,900,1);
 ctx.fillStyle=palette.muted;draw(ctx,p.theme[i],620,74,395,36,750,1);
 ctx.fillStyle=palette.ink;
 draw(ctx,i?p.title[i]:splitClause(p.title[i]),70,745,935,78,850,2);
 draw(ctx,i?p.setup[i]:splitClause(p.setup[i]),73,961,918,42,500,3);
 ctx.fillStyle=palette.surface;ctx.fillRect(0,1142,1080,298);
 ctx.fillStyle=palette.ink;
 draw(ctx,i?'Would you change your mind?':'换个条件，你还这样选吗？',70,1200,657,50,850,2);
 draw(ctx,i?'Scan to try both choices':'扫码选两次，看看哪里不一样',72,1340,650,34,550,1);
 const bits=qrMatrix(url),n=bits.length,unit=Math.floor(278/(n+8));
 if(unit<3)throw Error('QR too dense');
 const size=unit*(n+8),x0=900-Math.floor(size/2),y0=1291-Math.floor(size/2);
 ctx.fillStyle=palette.surface;ctx.fillRect(x0,y0,size,size);
 ctx.fillStyle='#101a14';
 bits.forEach((r,y)=>r.forEach((on,x)=>{if(on)ctx.fillRect(x0+(x+4)*unit,y0+(y+4)*unit,unit,unit)}));
 return new Promise((resolve,reject)=>c.toBlob(blob=>blob?resolve(blob):reject(Error('No PNG')),'image/png'));
}
