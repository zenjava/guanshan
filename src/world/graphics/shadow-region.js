import {Box3,Vector3,Sphere,Vector4,PCFSoftShadowMap} from 'three';

// Walking requires the visitor's shadow every frame. Between the ordinary
// wind-driven refreshes, reuse the unchanged depth outside both the previous
// and the current footprint in the directional light's orthographic map.
// The light camera and the UV transform always stay at their full resolution.
export function shadowRegion(scene,renderer,light){
 const shadow=light.shadow,cam=shadow.camera;
 const last=new Vector3(),eye=new Vector3(),target=new Vector3();
 const a=new Vector3(),b=new Vector3(),original=new Vector4(),volume=new Sphere();
 const fixed=scene.children.filter(o=>o.isMesh&&!o.matrixAutoUpdate&&o.frustumCulled&&!o.isSkinnedMesh);
 const muted=[];
 const previous=new Box3(),current=new Box3(),bounds=new Box3();
 const stats={full:0,region:0};
 let lastMap,lastFull=-Infinity;
 function record(position,t,all){
   last.copy(position);previous.copy(current);
   if(all){
     lastMap=shadow.map;lastFull=t;
     eye.copy(light.position);target.copy(light.target.position);
     stats.full++;
   }else stats.region++;
 }
 function draw(render,position,t,local,patrols){
   // Keep world bounds across frames. A slot can change owners or disappear.
   current.makeEmpty();
   if(patrols)for(const p of patrols)current.expandByPoint(p);
   if(!renderer.shadowMap.needsUpdate&&(!current.isEmpty()||!previous.isEmpty())){
     renderer.shadowMap.needsUpdate=true;
     local=true;
   }
   if(!renderer.shadowMap.needsUpdate)return render();
   const map=shadow.map;
   if(!local||!map||map!==lastMap||map.scissorTest||renderer.shadowMap.type!==PCFSoftShadowMap||
      !eye.equals(light.position)||!target.equals(light.target.position)||
      t-lastFull>.159||position.distanceToSquared(last)>16){
     render();record(position,t,true);return;
   }
   const matrix=shadow.matrix;
   const project=(out,p)=>{out.copy(p);out.y+=.96;out.applyMatrix4(matrix)};
   project(a,last);project(b,position);
   bounds.copy(current).union(previous);
   if(!bounds.isEmpty()){
     bounds.min.y+=.96;bounds.max.y+=.96;
     bounds.applyMatrix4(matrix).expandByPoint(a).expandByPoint(b);
     a.copy(bounds.min);b.copy(bounds.max);
   }
   // The unarmed rig fits in a sphere centred 96 cm above the feet even
   // while prone. Leave room for the stride, backpack and PCF filter.
   const dx=2.18/(cam.right-cam.left),dy=2.18/(cam.top-cam.bottom);
   const l=Math.floor((Math.min(a.x,b.x)-dx)*map.width);
   const r=Math.ceil((Math.max(a.x,b.x)+dx)*map.width);
   const bottom=Math.floor((Math.min(a.y,b.y)-dy)*map.height);
   const top=Math.ceil((Math.max(a.y,b.y)+dy)*map.height);
   if(!(l>=0&&bottom>=0&&r<=map.width&&top<=map.height)){
     render();record(position,t,true);return;
   }
   original.copy(map.scissor);map.scissor.set(l,bottom,r-l,top-bottom);map.scissorTest=true;
   const intersects=(padding=0)=>{
     const u=volume.center.applyMatrix4(matrix);
     const x=(volume.radius+padding)/(cam.right-cam.left),y=(volume.radius+padding)/(cam.top-cam.bottom);
     return (u.x+x)*map.width>=l&&(u.x-x)*map.width<=r&&(u.y+y)*map.height>=bottom&&(u.y-y)*map.height<=top;
   };
   try{
     // Avoid submitting distant leaves during the local pass. The main
     // camera, collision buffers and every ordinary shadow pass are untouched.
     for(const mesh of fixed){
       if(!mesh.castShadow||!mesh.visible)continue;
       const fronds=mesh.userData.frondBounds;
       if(fronds){
          let keep=false;
          for(const shape of fronds){volume.copy(shape);if(intersects()){keep=true;break}}
          if(keep)continue;
       }else{
         const sphere=mesh.isInstancedMesh?mesh.boundingSphere:mesh.geometry.boundingSphere;
         if(!sphere)continue;
         volume.copy(sphere).applyMatrix4(mesh.matrixWorld);
         if(intersects(mesh.customDepthMaterial?2:.1))continue;
       }
       muted.push(mesh);mesh.castShadow=false;
     }
     render();record(position,t,false);
   }finally{
     for(const m of muted)m.castShadow=true;
     muted.length=0;
     map.scissor.copy(original);map.scissorTest=false;
   }
 }
 draw.stats=stats;
 return draw;
}
