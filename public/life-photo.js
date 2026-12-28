// Canvas encoders may ship an ICC profile even after a local raster pass.
// Keep exactly one opaque VP8 frame and rebuild its container; never forward metadata.
export function plainWebp(uri){
 if(typeof uri!=='string'||!uri.startsWith('data:image/webp;base64,'))return null;
 const str=atob(uri.slice(23)),src=Uint8Array.from(str,c=>c.charCodeAt(0));if(src.length<30||src.length>200000)return null;
 const d=new DataView(src.buffer);if(str.slice(0,4)!=='RIFF'||str.slice(8,12)!=='WEBP'||d.getUint32(4,true)!==src.length-8)return null;
 let frame=null;for(let off=12;off<src.length;){if(off+8>src.length)return null;const name=str.slice(off,off+4),n=d.getUint32(off+4,true),end=off+8+n+(n%2);if(end>src.length)return null;
 if(name==='VP8 '){if(frame||n<10)return null;frame=src.slice(off,off+8+n)}else if(!['VP8X','ICCP'].includes(name))return null;off=end}
 if(!frame||frame.length+12>102400)return null;const b=new Uint8Array(12+frame.length+(frame.length%2));b.set([82,73,70,70],0);new DataView(b.buffer).setUint32(4,b.length-8,true);b.set([87,69,66,80],8);b.set(frame,12);let raw='';for(let i=0;i<b.length;i+=8192)raw+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(raw)
}
