// Byte reader for immutable web packs and embedded file:// data. Keep retries
// local to an individual packet. A slow but progressing transfer is healthy.
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
export const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export function unpack(data){
  if(data instanceof Uint8Array)return data;
  if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(data);
  const s=atob(data),out=new Uint8Array(s.length);
  for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);
  return out;
}
export async function inflate(bytes){
  if(typeof DecompressionStream!=='function')return gunzipSync(bytes).buffer;
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
export async function request(url,size,retry){
  const controller=new AbortController();
  let timer,deadline=0;
  const reset=()=>{
    const now=performance.now();
    if(now<deadline)return;
    deadline=now+800;
    clearTimeout(timer);
    timer=setTimeout(()=>controller.abort(),18000);
  };
  try{
    reset();
    const response=await fetch(url,{signal:controller.signal,cache:retry?'reload':'default'});
    if(!response.ok)throw Error('资源请求失败 '+response.status);
    // Let the network service drain small packs even while the main thread
    // builds geometry. If a transfer times out, retries monitor every chunk
    // so slow connections making steady progress can always finish.
    if(!size||!response.body||(!retry&&size<=5*1024*1024)){
      const bytes=new Uint8Array(await response.arrayBuffer());
      if(!bytes.length||(size&&bytes.length!==size))throw Error('资源长度不符');
      return bytes;
    }
    const bytes=new Uint8Array(size),reader=response.body.getReader();
    let at=0;
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      reset();
      if(at+value.length>size){controller.abort();throw Error('资源长度超出预期')}
      bytes.set(value,at);at+=value.length;
    }
    if(at!==size)throw Error('资源传输中断');
    return bytes;
  }finally{clearTimeout(timer)}
}
export async function decodeImage(source,material=true){
  const blob=new Blob([unpack(source)],{type:'image/webp'});
  // ImageBitmap ignores UNPACK_FLIP_Y_WEBGL. Other images are also used
  // as 2D cutout atlases and need their original unflipped pixels.
  if(material&&typeof createImageBitmap==='function'){
    try{
      return await createImageBitmap(blob,{imageOrientation:'flipY',colorSpaceConversion:'none',premultiplyAlpha:'none'});
    }catch{/* Fall back for browsers that cannot flip WebP in the decoder. */}
  }
  const url=URL.createObjectURL(blob);
  try{
    const img=new Image();
    img.decoding='async';
    img.src=url;
    await img.decode();
    return img;
  }finally{URL.revokeObjectURL(url)}
}
