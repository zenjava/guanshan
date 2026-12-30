const {gzipSync,gunzipSync}=require('node:zlib');
const {restoreLight}=require('../src/world/graphics/light-packet.js');

// Adjacent irradiance probes have similar brightness and colour. Difference
// G, R-G, B-G and coverage independently, with wraparound in each byte.
function packLight(raw){
  const n=raw.length/4,out=Buffer.alloc(raw.length);
  let g=0,r=0,b=0,alpha=0;
  for(let i=0;i<n;i++){
    const green=raw[4*i+1],red=raw[4*i]-green,blue=raw[4*i+2]-green,a=raw[4*i+3];
    out[i]=green-g;out[i+n]=red-r;out[i+n*2]=blue-b;out[i+n*3]=a-alpha;
    g=green;r=red;b=blue;alpha=a;
  }
  return out;
}
module.exports=function encodeLight(source){
  const raw=gunzipSync(source),packet=packLight(raw);
  if(!raw.equals(Buffer.from(restoreLight(packet.buffer))))throw Error('Light probes changed');
  return gzipSync(packet,{level:9});
};
