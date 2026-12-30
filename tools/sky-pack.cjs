// Encode the exact half floats used by Three. The sorted table de-duplicates
// radiance levels, then horizontal differences remove repeated sky colours.
const {HDRLoader}=require('three/addons/loaders/HDRLoader.js');
module.exports=function packSky(bytes){
  const {width,height,data}=new HDRLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  const n=width*height;
  const table=Uint16Array.from(new Set(data)).sort();
  if(!table.length||table.length>65535||width>65535||height>65535)throw Error('Unsupported sky dimensions or palette');
  const inverse=new Uint16Array(65536);
  table.forEach((word,i)=>inverse[word]=i);
  const header=Uint16Array.of(0x4753,width,height,table.length,data[3]);
  const planes=new Uint8Array(n*6);
  for(let k=0;k<3;k++){
    let last=0;
    for(let i=0;i<n;i++){
      const index=inverse[data[4*i+k]];
      const value=index-(k===1?0:inverse[data[4*i+1]]);
      const delta=value-last;
      planes[2*k*n+i]=delta;
      planes[(2*k+1)*n+i]=delta>>8;
      last=value;
    }
  }
  const packet=Buffer.concat([header,table,planes].map(x=>Buffer.from(x.buffer)));
  // Reject a build if this loader version changes its half-float convention.
  const {decodeSky}=require('../src/world/graphics/sky-pack.js');
  const restored=decodeSky(packet.buffer.slice(packet.byteOffset,packet.byteOffset+packet.byteLength));
  if(width!==restored.width||height!==restored.height||
    !Buffer.from(data.buffer).equals(Buffer.from(restored.data.buffer)))throw Error('Sky pixels changed');
  return packet;
};
