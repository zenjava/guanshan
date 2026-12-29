import * as T from 'three';
const {cos,sin,PI,hypot}=Math;
export const V=(...args)=>new T.Vector3(...args);
export const randFor=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const colors=new Map();
const color=t=>{
  if(t?.isColor)return t;
  if(!colors.has(t))colors.set(t,new T.Color(t));
  return colors.get(t);
};
export const tint=(value,gain)=>color(value).clone().multiplyScalar(gain);
const box=new T.BoxGeometry();
const shapes=new Map();
function reuse(id,make){
  if(!shapes.has(id))shapes.set(id,make());
  return shapes.get(id);
}
// Static ornaments, masonry and clothing are baked by material, not
// submitted as individual scene nodes. UVs and inverse-transpose normals
// survive non-uniform scale. All coordinates are local metres, Y is up.
export function kit(){
  const xyz=[],ns=[],rgb=[],uv=[],ids=[],parts=[];
  // Authoring ranges stay in userData. They do not split the WebGL batch.
  function part(name,write){
    const start=ids.length;
    const result=write();
    if(ids.length>start)parts.push({name,start,count:ids.length-start});
    return result;
  }
  const world=new T.Matrix4(),q=new T.Quaternion(),euler=new T.Euler(),scale=V(),nrm=new T.Matrix3();
  const v=V(),dir=V(),up=V(0,1,0);
  // Bake an articulated casting about its true pivot, retaining normals
  // and the original parent batch. No per-frame transform is required.
  // Compose a sculpted subassembly in another metric frame. Transform
  // normals by the inverse transpose and preserve part index ranges.
  function place([tx,ty,tz],f,write,yaw=0) {
    const j=xyz.length, result=write();
    const [sx,sy,sz]=typeof f==='number'?[f,f,f]:f;
    const c=cos(yaw),s=sin(yaw);
    for(let i=j;i<xyz.length;i+=3){
      const x=xyz[i]*sx, z=xyz[i+2]*sz;
      xyz[i]=tx+x*c+z*s; xyz[i+1]=ty+xyz[i+1]*sy; xyz[i+2]=tz-x*s+z*c;
      const a=ns[i]/sx,b=ns[i+1]/sy,d=ns[i+2]/sz;
      const h=1/(hypot(a,b,d)||1);
      ns[i]=(a*c+d*s)*h; ns[i+1]=b*h; ns[i+2]=(d*c-a*s)*h;
    }
    return result;
  }
  function rotateZ(cx,cy,radians,write){
    const first=xyz.length,c=cos(radians),s=sin(radians);
    write();
    for(let i=first;i<xyz.length;i+=3){
      const x=xyz[i]-cx,y=xyz[i+1]-cy,u=ns[i],w=ns[i+1];
      xyz[i]=cx+x*c-y*s;xyz[i+1]=cy+x*s+y*c;
      ns[i]=u*c-w*s;ns[i+1]=u*s+w*c;
    }
  }
  function add(g,x,y,z,sx,sy,sz,tone,rot,repeat){
    if(rot?.isQuaternion)q.copy(rot);
    else if(Array.isArray(rot))q.setFromEuler(euler.set(...rot));
    else q.setFromAxisAngle(up,rot||0);
    world.compose(v.set(x,y,z),q,scale.set(sx,sy,sz));
    nrm.getNormalMatrix(world);
    const k=xyz.length/3,c=color(tone);
    const {position:p,normal:n,uv:tex}=g.attributes;
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(world);
      xyz.push(v.x,v.y,v.z);
      v.fromBufferAttribute(n,i).applyNormalMatrix(nrm);
      ns.push(v.x,v.y,v.z);rgb.push(c.r,c.g,c.b);
      if(repeat&&g===box){
        const face=Math.floor(i/8);
        uv.push(tex.getX(i)*(face===0?sz:sx)*repeat,tex.getY(i)*(face===1?sz:sy)*repeat);
      }else uv.push(tex?tex.getX(i):0,tex?tex.getY(i):0);
    }
    const index=g.index?.array;
    if(index)for(let i=0;i<index.length;i++)ids.push(index[i]+k);
    else for(let i=0;i<p.count;i++)ids.push(k+i);
  }
  function block(x,y,z,w,h,d,c,rot=0,repeat=.29){add(box,x,y,z,w,h,d,c,rot,repeat)}
  function oval(x,y,z,w,h,d,c,rot=0,n=12){
    const g=reuse('o'+n,()=>new T.SphereGeometry(1,n,Math.max(6,n*.66|0)));
    add(g,x,y,z,w,h,d,c,rot);
  }
  function rock(x,y,z,w,h,d,c,rot=0,n=0){
    const g=reuse('r'+n,()=>new T.IcosahedronGeometry(1,n));
    add(g,x,y,z,w,h,d,c,rot);
  }
  function pole(a,b,r,c,n=10,tip=r){
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const length=dir.length();if(!length)return;
    const ratio=Math.round(tip/r*1000)/1000;
    const g=reuse('p'+n+','+ratio,()=>new T.CylinderGeometry(ratio,1,1,n));
    q.setFromUnitVectors(up,dir.normalize());
    add(g,(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5,r,length,r,c,q);
  }
  function ring(x,y,z,r,tube,c,rot=0,n=44,m=7){
    const ratio=Math.max(.0001,Math.round(10000*tube/r)/10000);
    const g=reuse('t'+n+','+m+','+ratio,()=>new T.TorusGeometry(1,ratio,m,n));
    add(g,x,y,z,r,r,r,c,rot);
  }
  function path(points,r,tone,n=7,steps=0){
    if(points.length<2)return;
    const spline=new T.CatmullRomCurve3(points.map(a=>V(...a)));
    const g=new T.TubeGeometry(spline,steps||points.length*3,r,n,false);
    add(g,0,0,0,1,1,1,tone);g.dispose();
  }
  // Samples are indexed (u,v). The strip normal follows dP/du × dP/dv.
  function sheet(cols,rows,fn,tone,flip=false,repeat=[1,1]){
    const k=xyz.length/3,bin=k*3;
    const flat=typeof tone!=='function';
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const u=j/cols,v=i/rows,p=fn(u,v,j,i),a=xyz.length/3;
      xyz.push(...p);ns.push(0,0,0);uv.push(u*repeat[0],v*repeat[1]);
      const c=color(flat?tone:tone(u,v,p));
      rgb.push(c.r,c.g,c.b);
      if(i&&j){
        const b=a-1,c=a-cols-1,d=c-1;
        if(flip)ids.push(d,b,c,b,a,c);
        else ids.push(d,c,b,b,c,a);
      }
    }
    normals(bin,ids.length-6*cols*rows);
  }
  // A connected tailoring or casting can share exact indices across panels.
  // The callback only writes into the current batch; it creates no draw calls.
  function indexed(build){
    const bin=xyz.length,first=ids.length;
    function vertex(p,tone,u=0,v=0){
      const i=xyz.length/3,c=color(tone);
      xyz.push(p[0],p[1],p[2]);ns.push(0,0,0);rgb.push(c.r,c.g,c.b);uv.push(u,v);
      return i;
    }
    build(vertex,(a,b,c)=>ids.push(a,b,c));
    normals(bin,first);
  }
  function normals(bin,first){
    const a=V(),b=V(),c=V();
    for(let i=first;i<ids.length;i+=3){
      a.fromArray(xyz,3*ids[i]);
      b.fromArray(xyz,3*ids[i+1]).sub(a);c.fromArray(xyz,3*ids[i+2]).sub(a);
      b.cross(c);
      for(let j=i;j<i+3;j++){
        const s=3*ids[j];ns[s]+=b.x;ns[s+1]+=b.y;ns[s+2]+=b.z;
      }
    }
    for(let j=bin;j<ns.length;j+=3)a.fromArray(ns,j).normalize().toArray(ns,j);
  }
  // [y, horizontal radius, depth radius, offset X, offset Z]
  function revolve(rows,tone,n=32,mod){
    sheet(n,rows.length-1,(u,s,j,i)=>{
      const [y,w,h=w,x=0,z=0]=rows[i],a=u*2*PI;
      const p=[x+w*sin(a),y,z+h*cos(a)];
      return mod?mod(p,a,s,i):p;
    },tone);
  }
  function make(material,name,parent){
    if(!ids.length)return null;
    const g=new T.BufferGeometry();
    for(const [key,data,n] of [['position',xyz,3],['normal',ns,3],['color',rgb,3],['uv',uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,n));
    g.setIndex(ids);g.computeBoundingSphere();
    if(parts.length)g.userData.sculptParts=parts;
    const m=new T.Mesh(g,material);
    m.name=name;parent?.add(m);
    return m;
  }
  return {add,block,oval,rock,pole,path,ring,sheet,indexed,revolve,make,part,rotateZ,place};
}
export const painted=(props={})=>new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.83,...props});

