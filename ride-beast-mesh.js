import * as T from 'three';

export const { smoothstep, lerp, clamp } = T.MathUtils;
export const sides = [-1,1], tau = 2*Math.PI;
export const v = (x,y,z) => new T.Vector3(x,y,z);
const { sin,cos,abs } = Math;

// All profiles are in the same bind pose, measured from the ground.
// Each surface has two neighbouring influences. One indexed batch per finish
// includes the smaller parts such as individual hairs, teeth and buckles.
export function sculpt(name) {
  const group = new T.Group();
  group.name = name;
  const bones=[], xyz=[], uv=[], rgb=[], indices=[], weights=[], seams=[];
  const batches=[[],[],[]], tint=new T.Color();
  function bone(name,x,y,z,parent=null) {
    const b=new T.Bone();
    b.name=name;
    b.userData.id=bones.length;
    b.userData.home=v(x,y,z);
    b.position.copy(b.userData.home);
    if (parent) {
      parent.add(b);
      b.position.sub(parent.userData.home);
    }
    bones.push(b);
    return b;
  }
  function vertex(bind,color,x,y,z,u,w,ao=1) {
    xyz.push(x,y,z);
    uv.push(u,w);
    if(color.isColor) tint.copy(color);
    else tint.setHex(color);
    rgb.push(tint.r*ao,tint.g*ao,tint.b*ao);
    const b=typeof bind==='function'?bind(x,y,z):bind;
    if (Array.isArray(b)) {
      indices.push(b[0].userData.id,b[1].userData.id,0,0);
      weights.push(1-b[2],b[2],0,0);
    } else {
      indices.push(b.userData.id,0,0,0);
      weights.push(1,0,0,0);
    }
  }
  function grid(n,m,mat,build,wrap=true,reverse=false) {
    const first=xyz.length/3, index=batches[mat];
    for(let j=0;j<=m;j++) {
      const start=xyz.length/3;
      if(wrap) seams.push(start,start+n);
      for(let i=0;i<=n;i++) build(i/n,j/m,i,j);
    }
    for(let j=0;j<m;j++)for(let i=0;i<n;i++) {
      const a=first+j*(n+1)+i, b=a+n+1;
      if(reverse) index.push(a,b,a+1,b,b+1,a+1);
      else index.push(a,a+1,b,b,a+1,b+1);
    }
  }
  // [x,y,z,lateral radius,secondary radius,occlusion]. Parallel transport
  // keeps the orientation continuous on curled whiskers and strands of hair.
  function loft(bind,color,rows,{axis,n=14,mat=0,paint,section,uvScale=1}={}) {
    const p=v(),a=v(),b=v(),d=v();
    const centers=rows.map(r=>v(...r));
    let circumference=0,len=0;
    for(const r of rows) circumference=Math.max(circumference,tau*r[3]);
    grid(n,rows.length-1,mat,(u,t,i,j)=>{
      const r=rows[j];
      if(i===0) {
        if(j)len+=centers[j].distanceTo(centers[j-1]);
        if(axis) d.set(...axis);
        else d.subVectors(centers[Math.min(j+1,rows.length-1)],centers[Math.max(0,j-1)]).normalize();
        if(!j)a.set(abs(d.x)>.91?0:1,abs(d.x)>.91?1:0,0);
        b.crossVectors(d,a);
        if(b.lengthSq()<1e-9)b.crossVectors(d,abs(d.y)<.95?v(0,1,0):v(1,0,0));
        b.normalize();
        a.crossVectors(b,d).normalize();
      }
      const s=cos(tau*u), f=sin(tau*u);
      p.copy(centers[j]).addScaledVector(a,s*r[3]).addScaledVector(b,f*(r[4]??r[3]));
      let ao=r[5]??1;
      if(section) ao*=section(p,t,u,s,f,j)??1;
      const col=paint?paint(p,t,u,s,f,j):color;
      vertex(bind,col,p.x,p.y,p.z,u*circumference*uvScale,len*uvScale,ao);
    });
  }
  function oval(bind,color,c,dim,mat=0,n=14,m=9) {
    const rows=[];
    for(let j=0;j<=m;j++) {
      const t=(j/m-.5)*Math.PI;
      rows.push([c[0],c[1]+sin(t)*dim[1],c[2],dim[0]*cos(t),dim[2]*cos(t),.91+.09*sin(t)]);
    }
    loft(bind,color,rows,{axis:[0,1,0],mat,n});
  }
  function strand(bind,color,path,width,options={}) {
    const {n=6,mat=1,depth=width,steps=(path.length-1)*2,shape,shade,paint}=options;
    const curve=new T.CatmullRomCurve3(path.map(p=>v(...p)));
    const p=v(),rows=[];
    for(let i=0;i<=steps;i++) {
      const t=i/steps;
      curve.getPoint(t,p);
      const k=shape?shape(t):1;
      rows.push([p.x,p.y,p.z,width*k,depth*k,shade?shade(t):1]);
    }
    loft(bind,color,rows,{n,mat,paint});
  }
  function ring(bind,color,center,radius,width,normal=[1,0,0],mat=2,n=16) {
    const d=v(...normal).normalize(), a=v(0,1,0).cross(d);
    if(a.lengthSq()<.0001)a.set(1,0,0);
    a.normalize();
    const b=v().crossVectors(d,a), p=v();
    grid(6,n,mat,(u,t)=>{
      const r=radius+width*cos(tau*u);
      p.set(...center).addScaledVector(a,r*cos(t*tau)).addScaledVector(b,r*sin(t*tau))
        .addScaledVector(d,width*sin(tau*u));
      vertex(bind,color,p.x,p.y,p.z,u,t);
    },true,true);
  }
  function mount(parent,y,z) {
    const seat=new T.Object3D();
    seat.name='Rider';
    parent.add(seat);
    seat.position.set(0,y,z).sub(parent.userData.home);
    const result={group,seat};
    for(const side of sides) {
      for(const [suffix,x,h,offset] of [['Grip',.18,.30,.45],['Pedal',.33,-.62,.12]]) {
        const point=new T.Object3D();
        point.name=(side>0?'left':'right')+suffix;
        point.position.set(x*side,h,offset);
        seat.add(point);
        result[point.name]=point;
      }
    }
    return result;
  }
  function finish(coat) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
    const idx=[];
    batches.forEach((b,i)=>{
      if(b.length)geo.addGroup(idx.length,b.length,i);
      for(const x of b)idx.push(x);
    });
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const normals=geo.getAttribute('normal'),p=v(),q=v();
    for(let i=0;i<seams.length;i+=2) {
      const a=seams[i],b=seams[i+1];
      p.fromBufferAttribute(normals,a).add(q.fromBufferAttribute(normals,b)).normalize();
      normals.setXYZ(a,p.x,p.y,p.z);
      normals.setXYZ(b,p.x,p.y,p.z);
    }
    const material=props=>new T.MeshStandardMaterial({vertexColors:true,...props});
    const mesh=new T.SkinnedMesh(geo,[material(coat),material({roughness:.61}),material({roughness:.31,metalness:.52})]);
    mesh.name=name+' · 蒙皮';
    mesh.castShadow=mesh.receiveShadow=true;
    // Only one mount is active and it stays at the centre of the camera.
    // Avoid skinning every vertex on the CPU for a changing bounding sphere.
    mesh.frustumCulled=false;
    group.add(mesh);
    for(const b of bones)if(!b.parent)mesh.add(b);
    mesh.bind(new T.Skeleton(bones));
    return mesh;
  }
  return {group,bone,grid,vertex,loft,oval,strand,ring,mount,finish};
}

// Solve the articulated legs in the sagittal plane. lengths are shared
// constraints for the two segments, the sign chooses the flexion side.
export function knee(out,a,b,upper,lower,side) {
  const dy=b.y-a.y,dz=b.z-a.z;
  const length=Math.max(.0001,Math.hypot(dy,dz));
  const along=clamp(.5*(length+(upper*upper-lower*lower)/length),-upper,upper);
  const across=side*Math.sqrt(Math.max(0,upper*upper-along*along));
  out.set((a.x+b.x)*.5,a.y+(dy*along+dz*across)/length,a.z+(dz*along-dy*across)/length);
}
export function segment(bone,start,end) {
  const dir=bone.userData.direction;
  dir.subVectors(end,start).normalize();
  bone.position.copy(start);
  bone.quaternion.setFromUnitVectors(bone.userData.rest,dir);
}

