import * as T from 'three';
import {scene} from './model.js';
import {updateBlades} from './botany.js';
import {leafCoverage,leafRelief} from './plant-optics.js';
import {tiles} from './surfaces.js';
import {air,gustGLSL,wetnessGLSL} from './weather.js';

// Full glTF fronds and leaf meshes. Nothing in this layer rotates towards the viewer.
// Normalised height keeps roots still while allowing a plant's outer tips to move.
const catalogue=new Map(),queue=new Map(),batches=[],levels=new WeakMap();
let seed=273876;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const vary=(a,b)=>a+(b-a)*rand();
function unpackPlants(){
 const data=tiles.understory;
 const head=JSON.parse(new TextDecoder().decode(new Uint8Array(data,0,1024)));
 const reduced=tiles.plantLevels;
 const size=reduced?new DataView(reduced).getUint32(0,true):0;
 const table=size?JSON.parse(new TextDecoder().decode(new Uint8Array(reduced,4,size))):[];
 let offset=1024,levelStart=4+size+size%2,variant=0;
 for(let [id,n,m] of head){
  const q=new Int16Array(data,offset,n*8);
  offset+=q.byteLength;
  const idx=new Uint16Array(data,offset,m);
  offset+=idx.byteLength;
  const arr=new Float32Array(n*9);
  for(let j=0;j<n;j++){
    for(let i=0;i<8;i++)arr[9*j+i]=q[8*j+i]/(i<3?8100:i<6?31000:16000);
    arr[9*j+8]=T.MathUtils.clamp(.49+arr[9*j+1]*.57+Math.hypot(arr[9*j],arr[9*j+2])*.239,.42,1.19);
  }
  const g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(arr,9);
  for(let [k,size,start] of [['position',3,0],['normal',3,3],['uv',2,6],['exposure',1,8]])
   g.setAttribute(k,new T.InterleavedBufferAttribute(buf,size,start));
  g.setIndex(new T.BufferAttribute(idx,1));
  const list=[{geometry:g,error:0}];
  for(const [count,error] of table[variant++]||[]){
    const level=new T.BufferGeometry();
    for(const [name,a] of Object.entries(g.attributes))level.setAttribute(name,a);
    level.setIndex(new T.BufferAttribute(new Uint16Array(reduced,levelStart,count),1));
    levelStart+=count*2;
    list.push({geometry:level,error});
  }
  levels.set(g,list);
  if(!catalogue.has(id))catalogue.set(id,[]);
  catalogue.get(id).push(g);
 }
}
const tint={
 fern_02:[1.57,1.28,1.55], shrub_02:[.87,1.255,.811],
 shrub_03:[.591,.881,.713],grass_medium_02:[.93,1.19,.91]
};
const styles=new Map();
function materialFor(id){
 if(styles.has(id))return styles.get(id);
 const short=id==='grass_medium_02', woody=id==='shrub_02';
 const map=tiles[id],alphaMap=tiles[id+'-alpha'],normalMap=tiles[id+'-n'];
 const opts={alphaMap,alphaTest:.37,side:T.DoubleSide};
 const m=new T.MeshStandardMaterial({...opts,map,normalMap,normalScale:new T.Vector2(.713,.713),alphaToCoverage:true,
    color:new T.Color(...tint[id]),roughness:woody?.584:.674});
 m.name=id;
 const depth=new T.MeshDepthMaterial({...opts,depthPacking:T.RGBADepthPacking});
 for(const mat of [m,depth]){
  mat.customProgramCacheKey=()=>id+(mat===m?'_frond':'_shadow');
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,air);
   shader.vertexShader=gustGLSL+`
    attribute float exposure;
    varying vec3 vSpot;
    varying float vExposed;
   `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 plantBase=instanceMatrix[3].xyz;
     mat3 plantBasis=mat3(instanceMatrix);
     vSpot=plantBase+plantBasis*transformed;
     float f=smoothstep(.015,.991,position.y);
     float radiusPlant=length(plantBasis[1]);
     vec3 gustMove=flutter(vSpot,radiusPlant*f*${short?'.176':woody?'.057':'.101'},radiusPlant*exposure*f*.042);
     vec3 unitSq=vec3(dot(plantBasis[0],plantBasis[0]),dot(plantBasis[1],plantBasis[1]),dot(plantBasis[2],plantBasis[2]));
     transformed+=transpose(plantBasis)*gustMove/max(unitSq,vec3(.0001));
     vExposed=exposure;
   `);
   if(mat===depth)return;
   leafCoverage(shader,short);
   leafRelief(shader,'.00047*dot(diffuseColor.rgb,vec3(.27,.61,.12))');
   shader.fragmentShader=wetnessGLSL+`uniform vec3 uLight;
     uniform float uWet,uSunPower;
     varying vec3 vSpot;
     varying float vExposed;
   `+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
      float drops=surfaceWater(vSpot,uWet);
      diffuseColor.rgb*=vExposed*(1.-.16*drops);
      if(!gl_FrontFacing)diffuseColor.rgb*=vec3(1.04,1.16,1.15);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor-=.32*drops;`)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      vec3 liDir=(viewMatrix*vec4(uLight,0.)).xyz;
      float litThrough=max(0.,dot(-normal,liDir));
      float towards=pow(max(0.,dot(-liDir,normalize(vViewPosition))),4.);
      float thin=.12+.48*litThrough+.731*towards;
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.06,1.,.609)*thin*uSunPower*vExposed;
      reflectedLight.directDiffuse*=cloudTransmission(vSpot);
      reflectedLight.indirectDiffuse*=vExposed;
      reflectedLight.directSpecular*=.63+.46*drops;`);
  };
 }
 styles.set(id,{m,depth});return {m,depth};
}
export function plant(id,x,y,z,height){
 if(!tiles.understory)return;
 if(!catalogue.size)unpackPlants();
 const variants=catalogue.get(id);
 const g=variants[Math.floor(rand()*variants.length)];
 const key=g.id+'@'+Math.floor((x+10)/23)+'/'+Math.floor((z+2)/21);
 if(!queue.has(key))queue.set(key,{id,g,records:[]});
 const a=rand()*6.28318;
 const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(vary(-.166,.166),a,vary(-.119,.161),'YXZ'));
 matrix.scale(new T.Vector3(height*vary(.85,1.27),height,height*vary(.83,1.36)));
 matrix.setPosition(x,y-.053*height,z);
 const warm=vary(-.11,.09),strength=vary(.76,1.23);
 const color=new T.Color(1+warm*2.05,1+warm,1-warm*1.62).multiplyScalar(strength);
 queue.get(key).records.push([matrix,color]);
}
export function finishPlanting(){
 for(const {id,g,records} of queue.values()){
  const {m,depth}=materialFor(id);
  const mesh=new T.InstancedMesh(g,m,records.length);
  if(!g.boundingSphere)g.computeBoundingSphere();
  const items=[];
  for(const [j,[matrix,c]] of records.entries()){
   mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,c);
   const scale=matrix.getMaxScaleOnAxis();
   const bounds=g.boundingSphere.clone().applyMatrix4(matrix);
   // Keep space for wind deflection even in a thunderstorm.
   bounds.radius+=scale*(id==='grass_medium_02'?2.01:id==='shrub_02'?.83:1.22);
   items.push({matrix,c,scale,bounds,visible:true});
  }
  mesh.name=id;mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=depth;
  mesh.matrixAutoUpdate=false;mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.6;
  const group={mesh,items,list:levels.get(g),level:0,draw:items.length};
  // These spheres already include the maximum displacement of a gust.
  mesh.userData.frondBounds=items.map(item=>item.bounds);
  // Offscreen plants can still project onto a visible path. Only shorten the
  // instance range for a colour pass, after the full shadow list was drawn.
  mesh.onBeforeRender=()=>{mesh.count=group.draw};
  mesh.onAfterRender=()=>{mesh.count=items.length};
  batches.push(group);scene.add(mesh);
 }
 queue.clear();
}
const clip=new T.Matrix4(),last=new T.Matrix4(),frustum=new T.Frustum();
let lastHeight=0,viewport;
export function updateUnderstory(camera){
 camera.updateMatrixWorld();
 clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 if(!viewport&&typeof document!=='undefined')viewport=document.querySelector('canvas');
 const height=viewport?.height||1080;
 if(last.equals(clip)&&lastHeight===height)return;
 last.copy(clip);lastHeight=height;
 updateBlades(camera,height);
 frustum.setFromProjectionMatrix(clip);
 const scalePx=height*camera.projectionMatrix.elements[5]*.5;
 const view=camera.matrixWorldInverse.elements;
 for(const group of batches){
   const {mesh:m,items,list}=group;
   const d=m.boundingSphere.distanceToPoint(camera.position);
   m.visible=d<(m.name==='shrub_02'?104:m.name==='grass_medium_02'?36:61);
   m.castShadow=d<30;
   if(!m.visible)continue;
   let changed=false,draw=0,px=0;
   for(const item of items){
     const seen=frustum.intersectsSphere(item.bounds);
     if(seen!==item.visible){changed=true;item.visible=seen}
     if(!seen)continue;
     draw++;
     const {x,y,z}=item.bounds.center;
     const depth=-(x*view[2]+y*view[6]+z*view[10]+view[14])-item.bounds.radius;
     px=Math.max(px,scalePx*item.scale/Math.max(.01,depth));
   }
   group.draw=draw;
   if(!draw&&!m.castShadow){m.visible=false;continue}
   if(changed&&draw>0&&draw<items.length){
     let a=0,b=draw;
     for(const item of items){
       const index=item.visible?a++:b++;
       m.setMatrixAt(index,item.matrix);m.setColorAt(index,item.c);
     }
     m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
   }
   // Only simplify if the measured geometric error projects below a pixel.
   // A small dead band prevents toggling at a distance boundary.
   let k=group.level;
   if(m.castShadow)px=Math.max(px,120);
   while(k>0&&px*list[k].error>.79)k--;
   while(k+1<list.length&&px*list[k+1].error<.59)k++;
   if(k!==group.level){m.geometry=list[k].geometry;group.level=k}
 }
}
