// Minimal GeoTIFF reader for single-band uncompressed / deflate / LZW-free rasters (strips or tiles).
import fs from 'node:fs';
import zlib from 'node:zlib';
export function readTiff(path){
  const buf=fs.readFileSync(path); const le=buf[0]===0x49;
  const u16=o=>le?buf.readUInt16LE(o):buf.readUInt16BE(o); const u32=o=>le?buf.readUInt32LE(o):buf.readUInt32BE(o);
  let ifd=u32(4); const n=u16(ifd); const tags={};
  const sizes={1:1,2:1,3:2,4:4,5:8,6:1,7:1,8:2,9:4,10:8,11:4,12:8,16:8};
  for(let i=0;i<n;i++){const e=ifd+2+i*12;const tag=u16(e),type=u16(e+2),cnt=u32(e+4);const sz=sizes[type]*cnt;const off=sz<=4?e+8:u32(e+8);
    const vals=[];for(let k=0;k<Math.min(cnt,100000);k++){const o=off+k*sizes[type];
      vals.push(type===3?u16(o):type===4?u32(o):type===12?(le?buf.readDoubleLE(o):buf.readDoubleBE(o)):type===11?(le?buf.readFloatLE(o):buf.readFloatBE(o)):type===2?buf[o]:type===16?Number(le?buf.readBigUInt64LE(o):buf.readBigUInt64BE(o)):buf[o]);}
    tags[tag]=type===2?Buffer.from(vals).toString():vals;}
  const W=tags[256][0],H=tags[257][0],bps=tags[258][0],comp=(tags[259]||[1])[0],fmt=(tags[339]||[1])[0],pred=(tags[317]||[1])[0];
  const out=new Float32Array(W*H);
  const rd=(b,o)=>{if(fmt===3)return bps===32?(le?b.readFloatLE(o):b.readFloatBE(o)):(le?b.readDoubleLE(o):b.readDoubleBE(o));
    if(bps===16)return fmt===2?(le?b.readInt16LE(o):b.readInt16BE(o)):(le?b.readUInt16LE(o):b.readUInt16BE(o));
    if(bps===32)return fmt===2?(le?b.readInt32LE(o):b.readInt32BE(o)):(le?b.readUInt32LE(o):b.readUInt32BE(o)); throw new Error('bps '+bps)};
  const dec=b=>{if(comp===1)return b; if(comp===8||comp===32946)return zlib.inflateSync(b); throw new Error('compression '+comp)};
  const bpp=bps/8;
  if(tags[322]){const tw=tags[322][0],th=tags[323][0],offs=tags[324],cnts=tags[325];const tx=Math.ceil(W/tw);
    offs.forEach((o,i)=>{const b=dec(buf.subarray(o,o+cnts[i]));const X0=(i%tx)*tw,Y0=Math.floor(i/tx)*th;
      for(let y=0;y<th;y++)for(let x=0;x<tw;x++){const X=X0+x,Y=Y0+y;if(X<W&&Y<H)out[Y*W+X]=rd(b,(y*tw+x)*bpp);}});
  } else {const rps=(tags[278]||[H])[0],offs=tags[273],cnts=tags[279];let row=0;
    offs.forEach((o,i)=>{const b=dec(buf.subarray(o,o+cnts[i]));const rows=Math.min(rps,H-row);for(let k=0;k<rows*W;k++)out[row*W+k]=rd(b,k*bpp);row+=rows;});}
  if(pred!==1)throw new Error('predictor '+pred);
  return {W,H,data:out,tie:tags[33922],scale:tags[33550],nodata:tags[42113],tags:{bps,comp,fmt}};
}
