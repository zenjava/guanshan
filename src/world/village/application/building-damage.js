import {Box3,Group,Ray,Vector3} from 'three';
import {collapseModel} from '../rendering/building-collapse.js';

const worlds=new WeakMap(),meshRanges=new WeakMap(),side=24;
const cell=x=>Math.floor(x/side),key=(x,z)=>x*65536+z;
const min=Math.min,max=Math.max;
export const fanzaiBuilding='番仔楼';
export const buildingRanges=mesh=>meshRanges.get(mesh);

export function buildingDamage(scene){
  if(worlds.has(scene))return worlds.get(scene);
  const buildings=new Map(),grid=new Map(),footprints=new WeakMap(),falling=[];
  const ray=new Ray(),p=new Vector3(),q=new Vector3(),r=new Vector3(),hit=new Vector3();
  let dirty=false;
  const root=new Group();
  root.name='房屋 · 倒塌与瓦砾';
  function register(mesh,spans){
    if(!spans?.length)return;
    const {position}=mesh.geometry.attributes,{index}=mesh.geometry;
    const ranges=[];
    for(const [id,start,end] of spans){
      if(start>=end)continue;
      let building=buildings.get(id);
      if(!building){
        building={id,parts:[],bounds:new Box3(),down:false};
        buildings.set(id,building);
      }
      const bounds=new Box3();
      let first=Infinity,last=-1;
      for(let i=start;i<end;i++){
        const j=index.getX(i);
        first=min(first,j);last=max(last,j);
      }
      for(let j=first;j<=last;j++)bounds.expandByPoint(p.fromBufferAttribute(position,j));
      const part={mesh,start,end,first,last,bounds,building};
      ranges.push(part);
      building.parts.push(part);building.bounds.union(bounds);
    }
    meshRanges.set(mesh,ranges);
    dirty=true;
  }
  function reindex(){
    if(!dirty)return;
    dirty=false;grid.clear();
    for(const b of buildings.values()){
      const {min:a,max:c}=b.bounds;
      for(let x=cell(a.x);x<=cell(c.x);x++)for(let z=cell(a.z);z<=cell(c.z);z++){
        const k=key(x,z);
        if(!grid.has(k))grid.set(k,[]);
        grid.get(k).push(b);
      }
    }
  }
  function trace(a,b,limit=1){
    reindex();
    const direction=ray.direction.subVectors(b,a),length=direction.length();
    if(!length)return null;
    direction.divideScalar(length);ray.origin.copy(a);
    let nearest=length*limit,building=null;
    const checked=new Set();
    const lo=min(a.y,b.y),hi=max(a.y,b.y);
    for(let x=cell(min(a.x,b.x));x<=cell(max(a.x,b.x));x++)
      for(let z=cell(min(a.z,b.z));z<=cell(max(a.z,b.z));z++){
        const row=grid.get(key(x,z));
        if(!row)continue;
        for(const candidate of row){
          if(candidate.down||checked.has(candidate))continue;
          checked.add(candidate);
          if(candidate.bounds.min.y>hi||candidate.bounds.max.y<lo||
            !ray.intersectBox(candidate.bounds,hit)||(!candidate.bounds.containsPoint(a)&&a.distanceTo(hit)>nearest))continue;
          for(const part of candidate.parts){
            if(!ray.intersectBox(part.bounds,hit)||
              (!part.bounds.containsPoint(a)&&a.distanceTo(hit)>nearest))continue;
            const {index,attributes}=part.mesh.geometry,{position}=attributes;
            for(let i=part.start;i<part.end;i+=3){
              p.fromBufferAttribute(position,index.getX(i));
              q.fromBufferAttribute(position,index.getX(i+1));
              r.fromBufferAttribute(position,index.getX(i+2));
              if(!ray.intersectTriangle(p,q,r,false,hit))continue;
              const d=a.distanceTo(hit);
              if(d>nearest||d<1e-4)continue;
              nearest=d;building=candidate;
            }
          }
        }
      }
    return building?{t:nearest/length,building}:null;
  }
  function collapse(building,impact,floor,ignite){
    if(building.down)return;
    building.down=true;
    if(!root.parent)scene.add(root);
    falling.push(collapseModel(root,building,impact,floor,ignite));
  }
  function update(dt){
    if(!falling.length)return false;
    let n=0;
    for(const advance of falling)if(advance(dt))falling[n++]=advance;
    falling.length=n;
    return true;
  }
  const down=id=>buildings.get(id)?.down===true;
  const api={register,trace,collapse,update,down,linkFootprint:(ring,id)=>footprints.set(ring,id),
    footprintDown:ring=>down(footprints.get(ring))};
  worlds.set(scene,api);return api;
}
