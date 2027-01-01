import * as T from 'three';
import {binary,inflate,decodeImage} from '../../../engine/resources/pack-reader.js';
import {wildSkin} from './marine-skin.js';

// Layout is written by tools/marine/build.cjs. Keep packed levels until
// a visible animal needs them. Each species shares a single material.
export async function decodeMarine(bytes){
  const split=bytes.indexOf(10), book=JSON.parse(new TextDecoder().decode(bytes.subarray(0,split)));
  let at=split+1;
  const take=n=>{const slice=bytes.subarray(at,at+n);at+=n;return slice};
  const images=[];
  for(const item of Object.values(book)){
    if(item.tex)images.push(decodeImage(take(item.tex),false).then(image=>{
      const tex=new T.Texture(image);
      tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
      item.map=tex;
    }));
    item.levels=item.levels.map(([n,count,scale])=>({
      n,scale,positions:take(6*n),surface:take((item.tex?4:3)*n),indices:take(2*count),
    }));
  }
  if(at!==bytes.length)throw Error('海洋网格包长度错误');
  await Promise.all(images);
  return book;
}

export async function loadMarine(){
  const source=JSON.parse(document.getElementById('marine-assets').textContent);
  return decodeMarine(new Uint8Array(await inflate(await binary(source))));
}

export function marineBatch(item,s,level,clock){
  const entry=item.levels[level],g=new T.BufferGeometry();
  const xyz=Float32Array.from(new Int16Array(entry.positions.slice().buffer),x=>x*entry.scale);
  g.setAttribute('position',new T.BufferAttribute(xyz,3));
  if(item.map)g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(entry.surface.slice().buffer),2,true));
  else g.setAttribute('color',new T.BufferAttribute(Float32Array.from(entry.surface,x=>(x/255)**2),3));
  g.setIndex(new T.BufferAttribute(new Uint16Array(entry.indices.slice().buffer),1));
  g.computeVertexNormals();
  g.setAttribute('motion',new T.InstancedBufferAttribute(new Float32Array(s.count*2),2));
  if(!item.material){
    item.material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:!item.map,map:item.map||null,alphaTest:item.map?.15:0});
    wildSkin(item.material,item.id,item.L,clock);
  }
  const m=new T.InstancedMesh(g,item.material,s.count);
  m.name=s.name+' · '+level;m.frustumCulled=false;m.count=0;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return m;
}
