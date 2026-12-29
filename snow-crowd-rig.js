import * as T from 'three';
import {createSnowRig} from './snow-rig.js';

// Reduce the same original suit, goggles and bindings in bind space. Split
// bins at moving joints and garment boundaries. Never weld a wrist to a pole.
function kitGeometry(body,gear,cell) {
  const points=[],colors=[],joints=[],indices=[];
  const trim=new Set();
  function append(geometry,joint,step) {
    const {position:p,color:c,skinIndex:b,skinWeight:w}=geometry.attributes;
    const remap=new Uint32Array(p.count),bins=new Map();
    const q=x=>Math.round(x/step)+192;
    for(let i=0;i<p.count;i++) {
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const a=b?b.getX(i):joint,d=b?b.getY(i):joint,t=b?w.getY(i):0;
      const r=c.getX(i),g=c.getY(i),blue=c.getZ(i);
      const cls=r>g*3?0:blue>.38?1:g>.18?2:3;
      const skin=a+32*d+1024*cls;
      const key=q(x)+512*(q(y)+512*(q(z)+512*skin));
      let k=bins.get(key);
      if(k===undefined){
        k=points.length/3;bins.set(key,k);
        points.push(x,y,z);colors.push(r,g,blue);joints.push(a,d,t);
      }
      remap[i]=k;
    }
    const index=geometry.index.array;
    for(let i=0;i<index.length;i+=3){
      const a=remap[index[i]],b=remap[index[i+1]],c=remap[index[i+2]];
      if(a===b||b===c||c===a)continue;
      const lo=Math.min(a,b,c),hi=Math.max(a,b,c);
      const face=lo+65536*((a+b+c-lo-hi)+65536*hi);
      if(trim.has(face))continue;
      trim.add(face);indices.push(a,b,c);
    }
  }
  append(body.geometry,null,cell);
  for(let i=0;i<gear.length;i++)append(gear[i].geometry,body.skeleton.bones.length+i,cell*.53);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setAttribute('riderRig',new T.Float32BufferAttribute(joints,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

// Row gl_InstanceID is the complete IK solution for one rider, including
// skis and poles. The depth pass reads exactly the same matrices as the suit.
function poseMaterial(material,texture,shadow=false){
  material.customProgramCacheKey=()=>'ridge-companions-2-'+shadow;
  material.onBeforeCompile=shader=>{
    shader.uniforms.alpinePoses={value:texture};
    shader.vertexShader=`
      uniform highp sampler2D alpinePoses;
      attribute vec3 riderRig;
      mat4 readJoint(float joint) {
        ivec2 q=ivec2(4*int(joint),gl_InstanceID);
        return mat4(texelFetch(alpinePoses,q,0),texelFetch(alpinePoses,q+ivec2(1,0),0),
                    texelFetch(alpinePoses,q+ivec2(2,0),0),texelFetch(alpinePoses,q+ivec2(3,0),0));
      }
    `+shader.vertexShader.replace('void main() {',`void main() {
        mat4 pose=readJoint(riderRig.x);
        if(riderRig.z>0.) pose=pose*(1.-riderRig.z)+readJoint(riderRig.y)*riderRig.z;
      `).replace('#include <begin_vertex>',`vec3 transformed=(pose*vec4(position,1.)).xyz;`)
       .replace('#include <beginnormal_vertex>',`
          #include <beginnormal_vertex>
          objectNormal=mat3(pose)*objectNormal;
       `);
    if(!shadow)shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',`
      vColor=color;
      if(color.r>3.*color.g&&color.r>.095)vColor=instanceColor*(.17+.97*color.r);
      else if(color.b>color.r*1.6)vColor*=.81+instanceColor*.57;
      else if(color.r>.72&&color.g>.68)vColor*=.36+.68*instanceColor.gbr;
    `);
  };
  return material;
}

export function createCrowdRig({scene}){
  const clock={time:0};
  const rig=createSnowRig({scene:new T.Group(),env:clock});
  const {body,gear}=rig;
  const {bones,boneInverses}=body.skeleton;
  const parts=[...gear.skis,...gear.poles,gear.board,...gear.clamps,...gear.straps];
  const stride=bones.length+parts.length;
  const bone=new T.Matrix4(),hide=new T.Matrix4().makeScale(0,0,0);
  function pool(capacity,step,casts) {
    const data=new Float32Array(16*stride*capacity);
    const texture=new T.DataTexture(data,stride*4,capacity,T.RGBAFormat,T.FloatType);
    texture.name='霁雪岭 · 同行者骨骼';
    const shape=kitGeometry(body,parts,step);
    const mat=poseMaterial(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.69}),texture);
    const riders=new T.InstancedMesh(shape,mat,capacity);
    riders.setColorAt(0,new T.Color());
    riders.customDepthMaterial=poseMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),texture,true);
    riders.name='霁雪岭 · 单双板雪友';
    riders.frustumCulled=false;
    riders.instanceMatrix.setUsage(T.DynamicDrawUsage);
    riders.instanceColor.setUsage(T.DynamicDrawUsage);
    riders.castShadow=casts;riders.receiveShadow=true;
    riders.count=0;
    scene.add(riders);
    function add(rider){
      const slot=riders.count;
      if(slot>=capacity)return false;
      riders.count++;
      clock.time=rider.time;
      rig.update(0,rider);
      const base=slot*stride;
      for(let i=0;i<bones.length;i++){
        bones[i].updateMatrix();
        bone.multiplyMatrices(bones[i].matrix,boneInverses[i]).toArray(data,16*(base+i));
      }
      for(let i=0;i<parts.length;i++){
        const part=parts[i];
        part.updateMatrix();
        const root=part.parent===rig.group;
        const matrix=root?part.matrix:bone.multiplyMatrices(part.parent.matrix,part.matrix);
        (part.visible&&(root||part.parent.visible)?matrix:hide).toArray(data,16*(base+bones.length+i));
      }
      rig.group.scale.set(rider.build,rider.size,rider.size);
      rig.group.updateMatrix();
      riders.setMatrixAt(slot,rig.group.matrix);
      riders.setColorAt(slot,rider.coat);
      return true;
    }
    return {
      begin(){riders.count=0},add,
      end(){
        riders.visible=riders.count>0;
        if(riders.visible){
          riders.instanceMatrix.needsUpdate=riders.instanceColor.needsUpdate=true;
          texture.needsUpdate=true;
        }
        return riders.count;
      },
      dispose(){
        riders.removeFromParent();riders.dispose();texture.dispose();
        shape.dispose();mat.dispose();riders.customDepthMaterial.dispose();
      }
    };
  }
  const near=pool(12,.012,true),far=pool(36,.054,false);
  return {
    begin(){near.begin();far.begin()},
    add(rider,range){return (range<32&&near.add(rider))||far.add(rider)},
    end(status){status.close=near.end();status.visible=status.close+far.end()},
    dispose(){near.dispose();far.dispose();rig.dispose()}
  };
}
