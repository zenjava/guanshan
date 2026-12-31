import {buildingDamage,fanzaiBuilding} from '../application/building-damage.js';
import * as T from 'three';
import {scene,mats,startLandscape} from '../../graphics/model.js';
import {surface,tiles} from '../../graphics/surfaces.js';
import {prepareInscription} from './joinery.js';
import {prepareFanzai} from './fanzai-pack.js';

// All buffers point into the same binary. Keeping CPU positions available is
// intentional: both the walkway solver and sword landing read this mesh.
export function mountFanzai(data=tiles.fanzai){
 const {start,list}=prepareFanzai(data);
 for(const {name,offsets,vertices,elements,min,max,roofs} of list){
   if(name.startsWith('inscription')){
     const text=name.slice('inscription'.length);
     prepareInscription(text,text==='为高必因'?0:text==='四季平安'?1:2);
   }
   const g=new T.BufferGeometry();
   for(const [k,key] of ['position','normal','color','uv'].entries()){
     const n=k===3?2:3;
     g.setAttribute(key,new T.BufferAttribute(new Float32Array(data,start+offsets[k],vertices*n),n));
   }
   g.setIndex(new T.BufferAttribute(elements,1));
   g.boundingBox=new T.Box3(new T.Vector3(...min),new T.Vector3(...max));
   g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
   const mesh=new T.Mesh(g,surface(name==='trim'?'':name,mats));
   mesh.name='番仔楼 · '+name;
   mesh.renderOrder=-2;
   if(roofs.length)mesh.userData.roofs=roofs;
   mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=true;
   scene.add(mesh);
   buildingDamage(scene).register(mesh,[[fanzaiBuilding,0,g.index.count]]);
 }
 startLandscape();
}
