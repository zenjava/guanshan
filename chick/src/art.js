import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const TAU=Math.PI*2;
export const randStream=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
export function put(root,o,x=0,y=0,z=0){
 root?.add(o);o.position.set(x,y,z);return o;
}
export const group=(root,...pos)=>put(root,new T.Group(),...pos);
const geos=new Map(),mats=new Map();
export function cached(name,get){
 if(!geos.has(name))geos.set(name,get());return geos.get(name);
}
export function mat(key,props={}){
 if(typeof key!=='string'&&typeof key!=='number')return key;
 if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color:props.color||key,roughness:.87,...props}));
 return mats.get(key);
}
export function mesh(root,geo,m,x=0,y=0,z=0,shadows=true){
 const o=put(root,new T.Mesh(geo,mat(m)),x,y,z);o.castShadow=shadows;o.receiveShadow=shadows;return o;
}
export function oval(root,m,x,y,z,a,b=a,c=a,seg=18) {
 const o=mesh(root,cached('orb'+seg,()=>new T.SphereGeometry(1,seg,Math.max(6,seg*.62|0))),m,x,y,z);
 o.scale.set(a,b,c);return o;
}
export function box(root,m,x,y,z,w,h,d,r=.05,n=2){
 return mesh(root,cached([w,h,d,r,n].join(','),()=>r?new RoundedBoxGeometry(w,h,d,n,r):new T.BoxGeometry(w,h,d)),m,x,y,z);
}
export function cyl(root,m,x,y,z,r,len,dir='y',segments=24,top=r){
 const o=mesh(root,cached(['c',r,len,segments,top].join(','),()=>new T.CylinderGeometry(top,r,len,segments)),m,x,y,z);
 if(dir==='x')o.rotation.z=Math.PI/2;if(dir==='z')o.rotation.x=Math.PI/2;return o;
}
export function tube(root,m,pts,r,segments=14,sides=9,end=false){
 const curve=new T.CatmullRomCurve3(pts.map(p=>vec(...p)));
 const o=mesh(root,new T.TubeGeometry(curve,segments,r,sides,false),m);
 if(end)for(const p of [pts[0],pts.at(-1)])oval(root,m,...p,r,r,r,10);
 return o;
}
export function beam(obj,a,b){
 const d=vec().subVectors(b,a);
 obj.position.copy(a).lerp(b,.5);obj.scale.y=d.length();obj.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());
}
// Merge static decorations with identical surface properties without merging their animated pivots.
const mergedMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.88});
export function batch(root,allColors=true) {
 const groups=new Map();
 root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert();
 root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||Array.isArray(o.material))return;
  const mat=o.material;
  const key=allColors&&mat.isMeshStandardMaterial&&!mat.map&&!mat.vertexColors&&mat.roughness>.64&&!mat.bumpMap&&mat.side===T.FrontSide?mergedMaterial:mat;
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(o);
 });
 for (const [m,objs] of groups) {
  if(objs.length<2) continue;
  const parts=objs.map(o=>{
   const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
   g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
   if(m===mergedMaterial&&!g.attributes.color){
    const n=g.attributes.position.count,colors=new Float32Array(n*3);
    for(let i=0;i<n;i++)o.material.color.toArray(colors,i*3);
    g.setAttribute('color',new T.BufferAttribute(colors,3));
   }
   return g;
  });
  const geo=mergeGeometries(parts);
  parts.forEach(g=>g.dispose());
  if(!geo)continue;
  const o=mesh(root,geo,m);o.castShadow=objs.some(x=>x.castShadow);o.receiveShadow=objs.some(x=>x.receiveShadow);
  objs.forEach(o=>o.removeFromParent());
 }
 return root;
}
export function canvas(w,h=w) {
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
export function bitmap(c,rx=1,ry=1){
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;
 tx.wrapS=tx.wrapT=T.MirroredRepeatWrapping;tx.repeat.set(rx,ry);
 return tx;
}
export function crop(img,x,y,w,h,rx=1,ry=1) {
 const c=canvas(w,h);c.getContext('2d').drawImage(img,x,y,w,h,0,0,w,h);return bitmap(c,rx,ry);
}
export function fade(stops,size=128) {
 const c=canvas(size),ctx=c.getContext('2d'),r=size/2;
 const g=ctx.createRadialGradient(r,r,0,r,r,r);
 stops.forEach(([s,col])=>g.addColorStop(s,col));
 ctx.fillStyle=g;ctx.fillRect(0,0,size,size);return bitmap(c);
}
export const soft=fade([[0,'#fff'],[.23,'#ffffffbc'],[.52,'#ffffff5e'],[.84,'#ffffff0c'],[1,'#ffffff00']]);
export const pad=fade([[0,'#fff'],[.29,'#ffffffe0'],[.61,'#ffffff81'],[.92,'#ffffff0a'],[1,'#ffffff00']]);
export function shade(root,x,z,w,d,amount=.42,h=.014,stamp=soft){
 const q=mesh(root,cached('unitPad',()=>new T.PlaneGeometry(1,1)),new T.MeshBasicMaterial({map:stamp,color:0x4c370e,transparent:true,opacity:amount,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),x,h,z,false);
 q.rotation.x=-Math.PI/2;q.scale.set(w,d,1);return q;
}
export function glow(root,x,y,z,color,size,strength,map=soft){
 const sprite=put(root,new T.Sprite(new T.SpriteMaterial({map,color,opacity:strength,transparent:true,depthWrite:false,blending:T.AdditiveBlending})),x,y,z);
 sprite.scale.set(size,size,1);return sprite;
}
export const fabric={};
export function prepArt({things,actors,meadow}) {
 const weave=crop(actors,170,213,320,235,3,2);
 const white=crop(actors,256,1011,120,98,4,2);
 const wool=(name,color,bumpMap=weave,depth=.02)=>mat(name,{color,bumpMap,bumpScale:depth,roughness:.95});
 fabric.chick=mat('plush',{map:weave,color:'#fffbe2',bumpMap:weave,bumpScale:.025,roughness:.91});
 fabric.chest=wool('chest','#fff6bd');
 fabric.gold=wool('sun','#ffcf32');
 fabric.cream=wool('milk','#ffefd0',white);
 fabric.oat=wool('oat','#cb8853',white);
 fabric.grey=wool('grey','#b1a39e',white);
 fabric.blush=wool('blush','#ff8d77');
 fabric.leg=wool('leg','#ff8c1b');
 fabric.eye=mat('bead',{color:'#3c211b',roughness:.245,metalness:.035});
 fabric.black=wool('brow','#46221b',white);
 fabric.nose=mat('nose',{color:'#ff9681',roughness:.46});
 fabric.mouth=wool('red','#8e3428',white);
 fabric.glint=new T.MeshBasicMaterial({color:0xfffefa});
 const cardboard=crop(things,52,80,512,488);
 fabric.carton=mat('cardboard',{color:'#fff9ef',map:cardboard,bumpMap:cardboard,bumpScale:.009});
 const paper=crop(things,65,110,188,300,2,1);
 fabric.paper=mat('side',{color:'#fae2c2',map:paper,bumpMap:paper,bumpScale:.012});
 const wood=crop(things,879,945,94,75,3,2);
 fabric.wood=mat('branch',{color:'#fff0ce',map:wood,bumpMap:wood,bumpScale:.017});
 const end=crop(things,60,683,505,508);
 fabric.end=mat('log',{color:'#fff3db',map:end,bumpMap:end,bumpScale:.023});
 const bark=crop(things,279,652,86,30,6,3);
 fabric.bark=mat('bark',{color:'#ffe9bb',map:bark,bumpMap:bark,bumpScale:.034});
 const pasture=crop(meadow,380,686,767,180,5.7,5.5);
 fabric.green=mat('pasture',{color:'#bcea98',map:pasture,bumpMap:pasture,bumpScale:.019,roughness:.96,vertexColors:true});
 fabric.wool=wool('leaves','#75b72e');
 fabric.leaf=wool('spring','#a3ce29');
}

