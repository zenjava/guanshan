import {buildingDamage} from '../../village/application/building-damage.js';
// Walk and drop on the very same triangles that are visible. The outer DSM
// mesh uses variable radial spacings, so sampling the original raster alone
// can put the soles on either side of the display mesh at long range.
import {villageRadius} from '../domain/terrain-grid.js';
import {heritageBlocked,heritageFloor} from '../../village/application/heritage-plan.js';
import {roofSampler} from '../../village/domain/roof-surface.js';
import {schoolBlocked} from '../../village/rendering/schoolyard.js';
import {courtBlocked} from '../../../features/basketball/rendering/court.js';
import {footprintRings} from './relief.js';
import {laneHomestead} from './valley.js';
import {houseRegister} from '../../village/domain/house-register.js';
import {terrainCell as side,terrainRow} from '../domain/terrain-index.js';
import {arenaCraterDepth, arenaCraters} from '../../../features/arena/domain/arena-craters.js';
const cell=x=>Math.floor(x/side),id=(i,j)=>i*1024+j;
const fill=(map,x0,z0,x1,z1,value)=>{
 for(let i=cell(x0);i<=cell(x1);i++)for(let j=cell(z0);j<=cell(z1);j++){
  const key=id(i,j);
  let group=map.get(key);
  if(!group)map.set(key,group=[]);
  group.push(value);
 }
};
const inside=(x,z,ring)=>{
 let hit=false;
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [a,b]=ring[j],[c,d]=ring[i];
  if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit;
 }
 return hit;
};
export function mapGround(scene,base,prepared){
 const {down,footprintDown}=buildingDamage(scene);
 const hills=scene.getObjectByName('真实高程 · 观山村山脊与林地');
 const near=154,plots=new Map(),blocks=new Map(),extra=new Map(),roadPatches=new Map(),meshes=[];
 // Secondary bins for dense road and hillside patches. Preserve insertion
 // order: the first valid mountain triangle and the highest road surface
 // below the cap must be identical to the unsplit 32 m query, even at seams.
 function refine(tiles,key,row,u,v){
   const n=row.length<320?8:row.length<950?16:row.length<2000?32:64;
   const bins=new Array(n*n),scale=n/side;
   const at=x=>Math.min(n-1,Math.max(0,Math.floor(x*scale)));
   for(const code of row){
    const k=code%10000000,{verts:p,indices:g}=meshes[(code/10000000)|0];
    const a=g[k]*3,b=g[k+1]*3,c=g[k+2]*3;
    // The floor admits barycentric weights down to -1e-5. Include a
    // conservative margin at internal bin boundaries for the same vertices.
    const left=Math.min(p[a],p[b],p[c]),right=Math.max(p[a],p[b],p[c]);
    const back=Math.min(p[a+2],p[b+2],p[c+2]),front=Math.max(p[a+2],p[b+2],p[c+2]);
    const dx=(right-left)*.000021+1e-7,dz=(front-back)*.000021+1e-7;
    const i0=at(left-dx-side*u),i1=at(right+dx-side*u),j0=at(back-dz-side*v),j1=at(front+dz-side*v);
    for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){
      const k=i*n+j;
      (bins[k]??=[]).push(code);
    }
   }
   const result={bins,n,scale};
   tiles.set(key,result);return result;
 }
 const far=houseRegister.filter(r=>r.id.startsWith('A'));
 const boundary=villageRadius+10;
 function index(g,tile,allowLocal=false){
  if(!g?.index)return;
  const verts=g.attributes.position.array,indices=g.index.array,at=meshes.length;
  meshes.push({verts,indices});
  for(let k=0;k<indices.length;k+=3){
   const a=3*indices[k],b=3*indices[k+1],c=3*indices[k+2];
   const x0=Math.min(verts[a],verts[b],verts[c]),x1=Math.max(verts[a],verts[b],verts[c]);
   const z0=Math.min(verts[a+2],verts[b+2],verts[c+2]),z1=Math.max(verts[a+2],verts[b+2],verts[c+2]);
   if(allowLocal&&x0>=-50&&x1<=45&&z0>=-31&&z1<=68)continue;
   if((x1-x0)*(z1-z0)<.0001)continue;
   fill(tile,x0,z0,x1,z1,at*10000000+k);
  }
 }
 if(prepared&&prepared.count===hills?.geometry?.index?.count){
   const g=hills.geometry;
   meshes.push({verts:g.attributes.position.array,indices:g.index.array});
 }else{
   prepared=null;
   if(hills)index(hills.geometry,plots);
 }
 for(const row of footprintRings()){
  if(reserveWater(row.reduce((s,q)=>s+q[0],0)/row.length,row.reduce((s,q)=>s+q[1],0)/row.length,8))continue;
  const xx=row.map(q=>q[0]),zz=row.map(q=>q[1]);
  fill(blocks,Math.min(...xx),Math.min(...zz),Math.max(...xx),Math.max(...zz),row);
 }
 const raised=scene.children.filter(m=>m.isMesh&&!m.isInstancedMesh&&/^(road|grass|valley-earth)$/.test(m.material.name));
 for(const patch of raised)index(patch.geometry,extra,true);
 for(const patch of scene.children){
  if(patch.isMesh&&!patch.isInstancedMesh&&/^(road|valley-slab|valley-gravel)$/.test(patch.material?.name))
    index(patch.geometry,roadPatches);
 }

 // Corner samples are static after the terrain and the roadbeds are built.
 // Reuse them across people, wildlife, NPCs and landing checks.
 const edge=near+2,span=edge+1;
 const samples=new Float64Array(span*span).fill(NaN);
 function corner(x,z){
  const k=((x+edge)*span+(z+edge))*.5;
  const y=samples[k];
  if(y===y)return y;
  return samples[k]=base(x,z);
 }
 let lastX,lastZ,lastY;
 function sample(tile,x,z,height,cap,first=false){
  const ix=cell(x),iz=cell(z);
  const key=id(ix,iz);
  let candidates=tile.get(key);
  if(!candidates&&prepared&&tile===plots){
    candidates=terrainRow(prepared,ix,iz);
    if(candidates)tile.set(key,candidates);
  }
  if(!candidates)return height;
  // Construct the fine grid on first use. Most 32 m cells are never visited.
  if(candidates.length>=96)candidates=refine(tile,key,candidates,ix,iz);
  if(candidates.bins){
    const {bins,scale,n}=candidates;
    const i=Math.min(n-1,Math.floor((x-ix*side)*scale));
    const j=Math.min(n-1,Math.floor((z-iz*side)*scale));
    candidates=bins[i*n+j];
  }
  if(!candidates)return height;
  for(let d=0;d<candidates.length;d++){
   const code=candidates[d],k=code%10000000;
   const {verts:p,indices:g}=meshes[(code/10000000)|0];
   const a=3*g[k],b=3*g[k+1],c=3*g[k+2];
   const u=x-p[a],v=z-p[a+2],i=p[b]-p[a],j=p[b+2]-p[a+2],l=p[c]-p[a],m=p[c+2]-p[a+2];
   const den=i*m-j*l;if(Math.abs(den)<1e-8)continue;
   const w=(u*m-l*v)/den,f=(i*v-j*u)/den;
   if(w<-.00001||f<-.00001||w+f>1.00001)continue;
   const h=p[a+1]*(1-w-f)+w*p[b+1]+f*p[c+1];
   if(first)return h;
   if(h>height&&h<cap)height=h;
  }
  return height;
 }
 const floor=(x,z)=>{
  const field=fieldFloor(x,z);
  if(field!==null)return field;
  if(x===lastX&&z===lastZ)return lastY;
  const extent=Math.max(Math.abs(x),Math.abs(z));
  let y;
  if(extent<near){
   const a=2*Math.floor(x/2),b=2*Math.floor(z/2),u=(x-a)/2,v=(z-b)/2;
   const low=corner(a,b),high=corner(a+2,b+2);
   y=u>v?low*(1-u)+high*v+corner(a+2,b)*(u-v):low*(1-v)+high*u+corner(a,b+2)*(v-u);
   if(x< -50||x>45||z< -31||z>68)y=sample(extra,x,z,y,y+1.65);
  }else{
   y=sample(plots,x,z,NaN,Infinity,true);
   if(!Number.isFinite(y))y=base(x,z);
   if(extent<415)y=sample(extra,x,z,y,y+1.9);
  }
  y=heritageFloor(x,z,y);
  lastX=x;lastZ=z;lastY=y;
  return y;
 };
 const outside=(x,z)=>Math.hypot(x,z)>boundary-10;
 function isBlocked(x,z){
  if(inCover(x,z))return true;
  if(arenaSite.heaven&&fieldFloor(x,z)!==null)return false;
  if(!Number.isFinite(x+z)||outside(x,z))return true;
  if(heritageBlocked(x,z,.16,down)||courtBlocked(x,z,.16)||schoolBlocked(x,z,.16,down))return true;
  const rings=blocks.get(id(cell(x),cell(z)));
  if(rings)for(const ring of rings)if(!footprintDown(ring)&&inside(x,z,ring))return true;
  if(x>47&&laneHomestead(x,z,.18,down))return true;
  if(z>95&&z<150)for(const h of far){
    if(!down(h.id)&&Math.abs(x-h.point[0])<h.size[0]*.48&&z>h.point[2]-.25&&z<h.point[2]+h.size[1]*.84)return true;
  }
  return false;
 }
 // The planting pass also needs narrow concrete paths and bridge decks whose
 // triangles are independent of the road centreline and walking height.
 const roadSurface=(x,z,y)=>sample(roadPatches,x,z,y-.62,y+2.4)>y-.62;
 const ground=(x,z)=>floor(x,z)-(arenaCraters.length ? arenaCraterDepth(x,z) : 0);
 return {roofAt:roofSampler(scene),ground,baseGround:floor,isBlocked,outside,roadSurface,radius:boundary-10};
}

import {arenaSite,inCover,fieldFloor} from '../../../features/arena/application/arena-field.js';

import {reserveWater} from '../../water/domain/watershed.js';
