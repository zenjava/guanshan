import * as T from 'three';
import {unpack} from './surfaces.js';
import {mountainMaterial} from './snow-massif-material.js';
import {apronBounds} from './snow-terrain-ground.js';

// The single-file viewer includes these two data blocks, but the village
// doesn't have to inflate or upload them. Decode only upon visiting the snow.
export async function openMassif(tiles){
  const source=tiles.alpine;
  const body=new Blob([unpack(source.mesh)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const image=new Image();
  image.src='data:image/webp;base64,'+source.field;
  const [buffer]=await Promise.all([new Response(body).arrayBuffer(),image.decode()]);
  const [id,count,size,left,top,step]=new Int32Array(buffer,0,6);
  if(id!==0x534d4131||image.width!==size||image.height!==size)throw Error('远山地形与光照图版本不一致');
  const field=new T.Texture(image);
  field.name='霁雪岭 · 山岳坡度与日照遮蔽';
  field.flipY=false;
  field.anisotropy=2;
  field.needsUpdate=true;
  const rect=new T.Vector4(left-.5*step,top-.5*step,1/(size*step),1/(size*step));
  return {field,rect,count,buffer,dispose(){field.dispose()}};
}

export function createMassif(parent,context,noise){
  const {massif,route}=context;
  const {buffer,count}=massif;
  const {left,right,front,back}=apronBounds;
  const stone=mountainMaterial(context,noise);
  let offset=24,total=0;
  for(let i=0;i<count;i++){
    const [n,length]=new Uint32Array(buffer,offset,2);
    offset+=8;
    const p=new Int16Array(buffer,offset,n*3);
    offset+=p.byteLength;
    const slope=new Int8Array(buffer,offset,n*4);
    offset+=slope.byteLength;
    const ix=new Uint16Array(buffer,offset,length);
    offset+=ix.byteLength;offset+=offset&2;
    const g=new T.BufferGeometry();
    const v=new Float32Array(p.length);
    for(let k=0;k<v.length;k+=3){
      const x=p[k],z=p[k+2];
      // Use the exact runtime height where the adaptive surface touches
      // the 10 m course perimeter. This also removes quantisation cracks.
      const border=(x===left||x===right)&&z>=front&&z<=back||
        (z===front||z===back)&&x>=left&&x<=right;
      v[k]=x;v[k+1]=border?route.valley(x,z):p[k+1]*.125;v[k+2]=z;
    }
    g.setAttribute('position',new T.BufferAttribute(v,3));
    g.setAttribute('spine',new T.BufferAttribute(slope,4,true));
    g.setIndex(new T.BufferAttribute(ix,1));
    const mesh=new T.Mesh(g,stone);
    mesh.name='霁雪岭 · 冰蚀山系 '+(i+1);
    // Draw the foreground and snow-covered tree line first. The standard
    // depth test then rejects invisible fragments before rock shading.
    mesh.renderOrder=5;
    mesh.matrixAutoUpdate=false;
    parent.add(mesh);
    total+=length/3;
  }
  if(offset!==buffer.byteLength)throw Error('远山数据长度不符');
  return {tiles:count,triangles:total};
}
