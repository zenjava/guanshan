import {HalfFloatType} from 'three';
import {HDRLoader} from 'three/examples/jsm/loaders/HDRLoader.js';

// Online sky packs carry a dictionary of the original RGBA16F bits. Offline
// pages and unrecognised HDR files use the standard Three loader.
export function decodeSky(buffer){
  const words=new Uint16Array(buffer,0,5);
  const [tag,width,height,count,alpha]=words;
  if(tag!==0x4753)return new HDRLoader().parse(buffer);
  const n=width*height;
  if(10+count*2+n*6!==buffer.byteLength)throw Error('Invalid sky packet');
  const table=new Uint16Array(buffer,10,count),bytes=new Uint8Array(buffer,10+count*2);
  const data=new Uint16Array(n*4);
  let r=0,g=0,b=0;
  for(let i=0;i<n;i++){
    r=(r+bytes[i]+(bytes[n+i]<<8))&65535;
    g=(g+bytes[2*n+i]+(bytes[3*n+i]<<8))&65535;
    b=(b+bytes[4*n+i]+(bytes[5*n+i]<<8))&65535;
    data[4*i]=table[(r+g)&65535];
    data[4*i+1]=table[g];
    data[4*i+2]=table[(b+g)&65535];
    data[4*i+3]=alpha;
  }
  return {width,height,data,type:HalfFloatType};
}
