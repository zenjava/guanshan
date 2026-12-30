import {Box3,Group,Matrix4,Mesh,PlaneGeometry,ShaderMaterial,DoubleSide,AlwaysDepth,
  Vector2,Vector3,Vector4,PCFSoftShadowMap,FramebufferTexture} from 'three';
import {rideVisibility} from './ride-visibility.js';

const silhouettes=new WeakMap();
// A long articulated tail changes the shape of the shadow far more than it
// changes the seat position. Bind each vertex to EVERY influencing bone's
// box. A weighted skin vertex then stays in their projected convex hull.
export function registerMountBounds(mesh){
  const {position,skinIndex,skinWeight}=mesh.geometry.attributes;
  const {bones,boneInverses}=mesh.skeleton;
  const parts=bones.map((bone,i)=>({
    bone,box:new Box3(),worldToBone:new Matrix4().multiplyMatrices(boneInverses[i],mesh.bindMatrix)
  }));
  const p=new Vector3(),q=new Vector3();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i);
    for(let k=i*4;k<i*4+4;k++){
      if(!skinWeight.array[k])continue;
      const part=parts[skinIndex.array[k]];
      part.box.expandByPoint(q.copy(p).applyMatrix4(part.worldToBone));
    }
  }
  const live=parts.filter(o=>!o.box.isEmpty()).map(({bone,box})=>({
    bone,c:box.getCenter(new Vector3()),r:box.getSize(new Vector3()).multiplyScalar(.5)
  }));
  const proj=new Matrix4();
  silhouettes.set(mesh.parent,(matrix,width,rect)=>{
    for(const {bone,c,r} of live){
      const a=proj.multiplyMatrices(matrix,bone.matrixWorld).elements;
      q.copy(c).applyMatrix4(proj);
      const w=Math.abs(a[0])*r.x+Math.abs(a[4])*r.y+Math.abs(a[8])*r.z;
      const h=Math.abs(a[1])*r.x+Math.abs(a[5])*r.y+Math.abs(a[9])*r.z;
      rect.x=Math.min(rect.x,(q.x-w)*width-3);
      rect.y=Math.min(rect.y,(q.y-h)*width-3);
      rect.z=Math.max(rect.z,(q.x+w)*width+3);
      rect.w=Math.max(rect.w,(q.y+h)*width+3);
    }
  });
}

// Keep the village at its normal wind / sun shadow refresh rate. Save the
// exact packed PCF depth under the mount on those frames. In between, redraw
// only its moving silhouette over last frame's restored background. No depth
// readback, resampling or lower-resolution pass. Scoped to one sun and ride.
export function rideShadow(scene,renderer,light,view){
  const sm=renderer.shadowMap,shadow=light.shadow;
  const visibility=rideVisibility(scene);
  const origin=new Vector2(),p=new Vector3(),oldRect=new Vector4();
  const eye=new Vector3(),target=new Vector3();
  const shadowScene=new Group(),material=new ShaderMaterial({
    side:DoubleSide,depthTest:true,depthWrite:true,depthFunc:AlwaysDepth,
    uniforms:{cached:{value:null},corner:{value:origin}},
    vertexShader:'void main(){gl_Position=vec4(position.xy*2.,0.,1.);}',
    fragmentShader:`#include <packing>
      uniform sampler2D cached;
      uniform vec2 corner;
      void main(){
        vec4 texel=texelFetch(cached,ivec2(gl_FragCoord.xy-corner),0);
        gl_FragColor=texel;
        gl_FragDepth=unpackRGBAToDepth(texel);
      }`,
  });
  const restore=new Mesh(new PlaneGeometry(1,1),material);
  restore.customDepthMaterial=material;restore.frustumCulled=false;restore.castShadow=true;
  restore.name='载具 · 还原原地阴影';
  shadowScene.add(restore);
  const stats={full:0,region:0};
  let cached,validMap,lastGroup,previousTime=-Infinity;
  const rect=new Vector4(),prior=new Vector4();
  function project(map,group){
    p.setFromMatrixPosition(group.matrixWorld);p.y+=.96;p.applyMatrix4(shadow.matrix);
    p.x*=map.width;p.y*=map.height;
  }
  function draw(render,group,time,local,radius){
    const original=sm.render;
    let applied=false;
    sm.render=function(lights,source,camera){
      // The camera's render list already holds the selected geometry and
      // material groups. Restore the full casters before shadow collection.
      visibility.restore();
      if(applied||source!==scene||!sm.enabled||!sm.needsUpdate||
          lights.length!==1||lights[0]!==light||sm.type!==PCFSoftShadowMap||
          shadow.map?.scissorTest||!group.visible){
        return original.call(sm,lights,source,camera);
      }
      applied=true;
      let map=shadow.map;
      const side=shadow.camera.right-shadow.camera.left;
      let update=!local||!map||map!==validMap||lastGroup!==group||time-previousTime>.16||
        !eye.equals(light.position)||!target.equals(light.target.position);
      if(!update){
        project(map,group);
        const r=Math.ceil(map.width*radius/side)+2;
        const x=p.x-origin.x,y=p.y-origin.y,n=cached.image.width;
        update=x<r||y<r||x>n-r||y>n-r;
      }
      if(update){
        validMap=null;
        group.visible=false;
        try{original.call(sm,lights,source,camera)}
        finally{group.visible=true}
        map=shadow.map;
        if(!map)return;
        project(map,group);
        const size=Math.min(map.width,Math.ceil(map.width*(2*radius+5)/side));
        if(cached?.image.width!==size){
          cached?.dispose();
          cached=material.uniforms.cached.value=new FramebufferTexture(size,size);
        }
        const limit=map.width-size;
        origin.set(Math.max(0,Math.min(limit,Math.floor(p.x-size/2))),
                   Math.max(0,Math.min(limit,Math.floor(p.y-size/2))));
        const targetBefore=renderer.getRenderTarget();
        renderer.setRenderTarget(map);
        try{renderer.copyFramebufferToTexture(cached,origin)}
        finally{renderer.setRenderTarget(targetBefore)}
        eye.copy(light.position);target.copy(light.target.position);
        previousTime=time;lastGroup=group;validMap=map;
        stats.full++;
      }else stats.region++;
      // Restrict both clear and restore to the union of old and new footprints.
      const projectBody=silhouettes.get(group);
      // The 2.9 m ball encloses the separately posed rider and his costume.
      const r=Math.ceil(map.width*(projectBody?2.9:radius)/side)+3;
      rect.set(p.x-r,p.y-r,p.x+r,p.y+r);
      projectBody?.(shadow.matrix,map.width,rect);
      if(update)prior.copy(rect);
      const x0=Math.max(origin.x,Math.floor(Math.min(rect.x,prior.x)));
      const y0=Math.max(origin.y,Math.floor(Math.min(rect.y,prior.y)));
      const x1=Math.min(origin.x+cached.image.width,Math.ceil(Math.max(rect.z,prior.z)));
      const y1=Math.min(origin.y+cached.image.height,Math.ceil(Math.max(rect.w,prior.w)));
      if(x1<=x0||y1<=y0){
        validMap=null;sm.needsUpdate=true;
        return original.call(sm,lights,source,camera);
      }
      oldRect.copy(map.scissor);map.scissor.set(x0,y0,x1-x0,y1-y0);map.scissorTest=true;
      // The shadow renderer walks this list using the already updated world
      // matrices. The model's parent, transforms and camera layers never change.
      shadowScene.children.push(group);
      try{
        sm.needsUpdate=true;
        original.call(sm,lights,shadowScene,camera);
        prior.copy(rect);
      }finally{
        shadowScene.children.pop();
        map.scissor.copy(oldRect);map.scissorTest=false;
      }
    };
    try{visibility.select(view);return render()}
    finally{visibility.restore();sm.render=original}
  }
  draw.stats=stats;
  draw.invalidate=()=>{validMap=null};
  return draw;
}
