// Horizontal point queries on selected support faces from the actual rendered
// meshes. No off-screen framebuffer reads or scene-wide raycasts during motion.
export function roofSampler(scene) {
  const patches=[], near=new Map(), rural=new Map(), ids=new Set();
  const key=(x,z)=>x*65536+z;
  let count=0;
  for(const mesh of scene.children){
    const spans=mesh.userData.roofs;
    if(!spans||!mesh.isMesh)continue;
    const p=mesh.geometry.attributes.position.array,ix=mesh.geometry.index.array;
    const block=patches.length;
    patches.push({p,ix});
    for(const [id,first,last] of spans){
      const distant=id.startsWith('village ');
      const cell=distant?12:1;
      const map=distant?rural:near;
      ids.add(id);
      for(let i=first;i<last;i+=3){
        const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2];
        const dx=p[b]-p[a],dz=p[b+2]-p[a+2],fx=p[c]-p[a],fz=p[c+2]-p[a+2];
        if(Math.abs(dx*fz-dz*fx)<1e-8)continue;
        const x0=Math.floor(Math.min(p[a],p[b],p[c])/cell),x1=Math.floor(Math.max(p[a],p[b],p[c])/cell);
        const z0=Math.floor(Math.min(p[a+2],p[b+2],p[c+2])/cell),z1=Math.floor(Math.max(p[a+2],p[b+2],p[c+2])/cell);
        for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
          const q=key(x,z);
          let data=map.get(q);
          if(!data)map.set(q,data=[]);
          data.push(block,i,id);
        }
        count++;
      }
    }
  }
  function at(x,z){
    let top=-Infinity,name;
    for(let which=0;which<2;which++){
      const pool=which?rural:near,cell=which?12:1;
      const row=pool.get(key(Math.floor(x/cell),Math.floor(z/cell)));
      if(!row)continue;
      for(let n=0;n<row.length;n+=3){
        const {p,ix}=patches[row[n]],i=row[n+1];
        const a=3*ix[i],b=3*ix[i+1],c=3*ix[i+2];
        if(a===b||a===c||b===c)continue;
        const u=x-p[a],v=z-p[a+2],bx=p[b]-p[a],bz=p[b+2]-p[a+2],cx=p[c]-p[a],cz=p[c+2]-p[a+2];
        const inv=1/(bx*cz-bz*cx);
        const s=(cz*u-cx*v)*inv,t=(bx*v-bz*u)*inv;
        if(s<-.00003||t<-.00003||s+t>1.00003)continue;
        const y=p[a+1]+s*(p[b+1]-p[a+1])+t*(p[c+1]-p[a+1]);
        if(y>top){name=row[n+2];top=y;}
      }
    }
    return name?{id:name,y:top}:null;
  }
  at.stats={count,groups:ids.size};
  return at;
}