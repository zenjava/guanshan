import * as T from 'three';
import {flights,cascadeRows} from '../domain/highland.js';
import {streamSurface} from './stream.js';
import {fallWater} from '../application/cascade.js';
import {randFor} from '../../atlas/rendering/statues/mesh.js';

// Use the same advection, refraction and launch-time shader on both sides
// of this tile. Each lip ends a strip. No triangles span a vertical drop.
export function tickerCascade(parent){
  const pos=[],uv=[],idx=[],reach=[];
  const n=14;
  for(const strip of cascadeRows()){
    for(let i=0;i<strip.length;i++){
      const q=strip[i],k=pos.length/3;
      reach[k]=q;
      for(let j=0;j<=n;j++){
        const f=2*j/n-1,t=k+j;
        pos.push(q.x,q.y,q.z+f*q.w);uv.push(q.distance,f);
        if(i&&j)idx.push(t-n-2,t-n-1,t-1,t-1,t-n-1,t);
      }
    }
  }
  const stream=streamSurface(pos,uv,idx,null,true,[],reach);
  stream.name='上游 · 五叠溪河床';parent.add(stream);
  const seed=randFor(201912);
  const sheets=flights.map(f=>{
    const g=new T.Group();g.position.set(f.x,f.y-f.drop,f.z);
    parent.add(g);
    const {foam,spray,filaments,curtain}=fallWater(g,seed,{...f,speed:f.impact,duration:f.time,vz:0});
    return {g,foam,spray,filaments,curtain};
  });
  return {stream,sheets,update(view){
    for(const {g,foam,spray,filaments} of sheets){
      const d=g.position.distanceToSquared(view.position);
      foam.visible=d<785*785;
      spray.visible=d<560*560;
      filaments.visible=d<310*310;
    }
  }};
}
