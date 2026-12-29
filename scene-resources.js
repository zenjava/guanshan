// Byte reader for immutable web packs and embedded file:// data. Keep retries
// local to an individual packet. A slow but progressing transfer is healthy.
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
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
async function request(url,size,retry){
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
    if(!size||!response.body){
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
export async function binary(source,size=0){
  if(typeof source!=='string'||!source.startsWith('/a/'))return unpack(source);
  for(let i=0;;i++){
    try{return await request(source,size,i)}
    catch(error){
      if(i===2)throw error;
      performance.mark('guanshan:retry-'+(i+1));
      await pause(i?1100:280);
    }
  }
}
export async function eachLimit(rows,limit,run){
  let index=0,aborted=false;
  async function take(){
    while(!aborted&&index<rows.length){
      const row=rows[index++];
      try{await run(row)}catch(error){aborted=true;throw error}
    }
  }
  await Promise.all(Array.from({length:Math.min(rows.length,limit)},take));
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
// Slice views share storage. No inline base64 strings or one copy per map.
export async function readPack([url,layout]){
  const size=layout.reduce((n,[,length])=>n+length,0);
  const bytes=await binary(url,size);
  let at=0;
  return layout.map(([id,length])=>[id,bytes.subarray(at,at+=length)]);
}
export async function loadAlpine(source){
  if(!source.packs)return source;
  const maps=Object.fromEntries((await Promise.all(source.packs.map(readPack))).flat());
  return {mesh:maps.alpine,field:maps['alpine-sun-n']};
}
export async function readMaterials(data,consume){
  const limited=(navigator.hardwareConcurrency||4)<=4;
  const ready=document.getElementById('loading');
  if(!data.terrain){
    const rows=Object.entries(data);
    await eachLimit(rows,limited?3:6,async ([id,value])=>{
      delete data[id];
      await consume(id,unpack(value));
    });
    return;
  }
  const progress=()=>ready?.stage(.65+.046*count/data.terrain.length,
    '正在准备村庄材质 '+count+' / '+data.terrain.length);
  let count=0;
  progress();
  await eachLimit(data.terrain,limited?3:5,async group=>{
    const rows=await readPack(group);
    await eachLimit(rows,limited?1:2,([id,bytes])=>consume(id,bytes));
    count++;progress();
  });
}
