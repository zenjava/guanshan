import { BufferGeometry, Float32BufferAttribute, CatmullRomCurve3, Color, Euler, Quaternion, Vector3 } from 'three';
import { sculptHead } from './dragon-head.js';
import { sculptEyes } from './dragon-eyes.js';
import { sculptMane } from './dragon-mane.js';
import { sculptClaw } from './dragon-claws.js';
import { sculptScales } from './dragon-scales.js';

const TAU=Math.PI*2;
const read=(x,u,v)=>typeof x==='function'?x(u,v):x;
const V=()=>new Vector3();
// All the parts use one indexed mesh. Only 65 local frames travel to the GPU
// during flight. In particular, the eyes and scales never rebuild mid-cast.
export function makeGoldwork(){
  const xyz=[],rgb=[],finish=[],rig=[],tri=[],detail=[],weld=[];
  const color=new Color(),temp=V(),rotation=new Euler();
  let joint=0,part=1,mirror=1;
  function grid(n,m,point,hue,opts={}){
    const first=xyz.length/3;
    if(opts.rotate)rotation.set(...opts.rotate);
    for(let y=0;y<=m;y++){
      const v=y/m,begin=xyz.length/3;
      for(let x=0;x<=n;x++){
        const u=x/n,p=point(u,v);
        if(p.isVector3)temp.copy(p);else temp.fromArray(p);
        if(opts.rotate)temp.applyEuler(rotation);
        xyz.push(mirror*temp.x,temp.y,temp.z);
        const c=read(hue,u,v);
        if(Array.isArray(c))color.setRGB(...c);
        else color.set(c);
        rgb.push(color.r,color.g,color.b);
        finish.push(read(opts.metal??.76,u,v),read(opts.rough??.35,u,v),
          read(opts.glow??.04,u,v),read(opts.phase??0,u,v));
        rig.push(read(opts.row??joint,u,v),part,opts.jaw?-2:mirror,read(opts.flow??0,u,v));
        detail.push(u,v,opts.detail||0);
        if(!x||!y)continue;
        const i=begin+x;
        tri.push(i-n-2,i-n-1,i-1,i-n-1,i,i-1);
      }
      if(opts.wrap)weld.push([begin,begin+n]);
    }
    if(opts.poles)for(const i of [first,first+m*(n+1)])weld.push(Array.from({length:n+1},(_,j)=>i+j));
  }
  function ellipsoid(center,radii,hue,o={}){
    const origin=V().fromArray(center);
    const rot=o.rotate?new Euler(...o.rotate):null;
    const p=V();
    grid(o.segments??16,o.rings??10,(u,v)=>{
      const a=u*TAU, b=v*Math.PI;
      p.set(radii[0]*Math.sin(b)*Math.cos(a),radii[1]*Math.cos(b),radii[2]*Math.sin(b)*Math.sin(a));
      if(rot)p.applyEuler(rot);
      return p.add(origin);
    },hue,{...o,rotate:null,wrap:true,poles:true});
  }
  // Parallel transport avoids a half turn of the section at vertical tangents.
  function tube(centers,radii,hue,o={}){
    const points=centers.map(p=>V().fromArray(p)),last=points.length-1;
    const path=new CatmullRomCurve3(points,false,'centripetal');
    const normal=V(),binorm=V(),tangent=V(),old=V(),center=V(),q=new Quaternion(),p=V();
    let r=0;
    grid(o.segments??9,o.rings??Math.max(4,last*3),(u,v)=>{
      if(!u){
        path.getPoint(v,center);path.getTangent(v,tangent);
        if(v===0){
          normal.set(0,1,0);
          if(Math.abs(tangent.y)>.93)normal.set(1,0,0);
        }else normal.applyQuaternion(q.setFromUnitVectors(old,tangent));
        normal.addScaledVector(tangent,-normal.dot(tangent)).normalize();
        binorm.crossVectors(tangent,normal);old.copy(tangent);
        const f=v*last,k=Math.min(last-1,Math.floor(f));
        r=Math.max(.00002,radii[k]+(radii[k+1]-radii[k])*(f-k));
      }
      return p.copy(center).addScaledVector(normal,r*Math.cos(u*TAU)).addScaledVector(binorm,r*Math.sin(u*TAU));
    },hue,{...o,wrap:true});
  }
  const g={grid,ellipsoid,tube};
  sculptHead(g);sculptEyes(g);sculptMane(g);
  part=2;
  for(const front of [true,false]){
    joint=front?9:39;
    for(mirror of [1,-1])sculptClaw(g,front);
  }
  part=0;mirror=1;joint=0;
  sculptScales(g);
  const geo=new BufferGeometry();
  for(const [name,values,size] of [['position',xyz,3],['pigment',rgb,3],['finish',finish,4],['rig',rig,4],['detail',detail,3]]){
    geo.setAttribute(name,new Float32BufferAttribute(values,size));
  }
  geo.setIndex(tri);
  geo.computeVertexNormals();
  const normals=geo.attributes.normal,avg=V();
  for(const seam of weld){
    avg.set(0,0,0);
    for(const i of seam)avg.add(temp.fromBufferAttribute(normals,i));
    avg.normalize();
    for(const i of seam)normals.setXYZ(i,avg.x,avg.y,avg.z);
  }
  return geo;
}
