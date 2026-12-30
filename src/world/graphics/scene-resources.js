import {createWorkQueue} from '../../engine/core/work-queue.js';
import {restoreLight} from './light-packet.js';
import {unpack, inflate, eachLimit, decodeImage, readPack} from '../../engine/resources/pack-reader.js';
export {unpack, inflate, binary, eachLimit, decodeImage, readPack} from '../../engine/resources/pack-reader.js';

export async function loadAlpine(source){
  if(!source.packs)return source;
  const maps=Object.fromEntries((await Promise.all(source.packs.map(readPack))).flat());
  return {mesh:maps.alpine,field:maps['alpine-sun-n']};
}
export const compressed=new Set(['plantLevels','fanzai','canopy','sapling','lightField','relief','understory']);
const canvasSources=new Set(['bark','sapling-leaves','shrub_02','shrub_03','sapling-leaves-alpha','shrub_02-alpha','shrub_03-alpha']);
// Give each packet a separate decode job so a slow WebP cannot stall the
// next transfer. Cap concurrent image decodes separately from HTTP requests.
export function streamMaterials(terrain){
  const limited=(navigator.hardwareConcurrency||4)<=4;
  const screen=document.getElementById('loading');
  const values=new Map();
  const decode=createWorkQueue(limited?3:16,({id,bits})=>decodeImage(bits,!canvasSources.has(id)));
  let finished=0;
  for(const [,layout] of terrain)for(const [id] of layout){
    const slot={};
    slot.value=new Promise((resolve,reject)=>Object.assign(slot,{resolve,reject}));
    slot.value.catch(()=>{}); // the app might still be downloading
    values.set(id,slot);
  }
  if(values.has('sky0')){
    const bands=['sky0','sky1','sky2'].map(id=>values.get(id).value);
    const value=Promise.all(bands).then(parts=>{
      const bytes=new Uint8Array(parts.reduce((size,part)=>size+part.length,0));
      let offset=0;
      for(const part of parts){bytes.set(part,offset);offset+=part.length}
      return bytes;
    });
    value.catch(()=>{});
    values.set('sky',{value});
  }
  eachLimit(terrain,limited?3:8,async group=>{
    const rows=await readPack(group);
    for(const [id,bits] of rows){
      const {resolve,reject}=values.get(id);
      if(id.startsWith('sky'))resolve(bits);
      else if(id==='lightField')resolve(inflate(bits).then(restoreLight));
      else if(compressed.has(id))resolve(inflate(bits));
      else decode({id,bits},resolve,reject);
    }
    if(++finished===terrain.length)performance.mark('guanshan:packets');
    if(!values.claimed)screen?.stage(.14+.44*(finished/terrain.length));
  }).catch(error=>{for(const slot of values.values())slot.reject?.(error)});
  return values;
}

export async function loadSculpture(art){
  const reference=new URLSearchParams(location.search).get('form')==='reference';
  const pack=art[+reference];
  const rows=await readPack(pack),visibility={};
  const result={visibility};
  for(const [i,[id,bits]] of rows.entries()){
    const count=pack[1][i][2];
    if(count)visibility[id]={data:bits,count};
    else result[id]=id==='palmVertices'?bits.slice():bits;
  }
  return result;
}

export async function readMaterials(data,consume,stream,allocate){
  const limited=(navigator.hardwareConcurrency||4)<=4;
  if(!data.terrain){
    const rows=Object.entries(data);
    await eachLimit(rows,limited?3:6,async ([id,value])=>{
      delete data[id];
      const bytes=unpack(value);
      if(id!=='sky'&&!compressed.has(id))allocate(id);
      await consume(id,id==='sky'?bytes:compressed.has(id)?await inflate(bytes):await decodeImage(bytes,!canvasSources.has(id)));
    });
    return;
  }
  const values=stream??streamMaterials(data.terrain);
  values.claimed=true;
  const required=[],all=[];
  for(const [id,{value}] of values){
    if(/^sky[012]$/.test(id))continue;
    const model=id==='sky'||compressed.has(id);
    if(!model)allocate(id);
    const job=value.then(result=>consume(id,result));
    if(compressed.has(id)||canvasSources.has(id))required.push(job);
    all.push(job);
  }
  // Stable Texture instances can be bound while pixels decode. CPU samplers
  // wait here and the first real draw waits for every last GPU source.
  const complete=Promise.all(all).then(()=>performance.mark('guanshan:decoded'));
  complete.catch(()=>{});
  await Promise.all(required);
  return {complete};
}
