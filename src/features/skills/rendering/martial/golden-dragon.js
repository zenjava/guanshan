import { Color, DataTexture, DoubleSide, FloatType, Mesh, NearestFilter, RGBAFormat,
  ShaderMaterial, Vector2, Vector3, Vector4 } from 'three';
import { makeVapour } from './dragon-vapour.js';
import { expression } from './dragon-expression.js';
import { makeGoldwork } from './dragon-goldwork.js';
import { vertexShader, fragmentShader } from './dragon-metal.js';

const V=()=>new Vector3(), amber=new Color('#ff8f14'),honey=new Color('#ffd268');
let common=null,owners=0;

// Each active dragon has its own spine, but the goldsmith's work is shared.
// All four claws, both eyes, the mane and overlapping scales are one draw.
function assemble(scene){
  const data=new Float32Array(65*3*4);
  const bones=new DataTexture(data,3,65,RGBAFormat,FloatType);
  bones.magFilter=bones.minFilter=NearestFilter;
  const uniforms={bones:{value:bones},state:{value:new Vector4()},
    impulse:{value:V()},headScale:{value:1},face:{value:new Vector4()},emissions:{value:new Vector2()}};
  const mat=new ShaderMaterial({vertexShader,fragmentShader,uniforms,
    transparent:true,side:DoubleSide,depthWrite:true,toneMapped:false,fog:false});
  mat.forceSinglePass=true;
  common??=makeGoldwork();owners++;
  const mesh=new Mesh(common,mat);
  mesh.name='降龙十八掌 · 流金';mesh.renderOrder=10;
  mesh.frustumCulled=false;mesh.visible=false;mesh.raycast=()=>{};
  scene.add(mesh);
  const lag=V(),smoke=makeVapour(scene,uniforms);
  function set(pose){
    const {time,size,gap,rows,headScale,focus,impact}=pose;
    for(let i=0,j=0;i<65;i++,j+=12){
      const {p,dir,side,width,opacity}=rows[i];
      data[j]=p.x;data[j+1]=p.y;data[j+2]=p.z;data[j+3]=width;
      data[j+4]=dir.x;data[j+5]=dir.y;data[j+6]=dir.z;data[j+7]=opacity;
      data[j+8]=-side.x;data[j+9]=-side.y;data[j+10]=-side.z;
    }
    const head=rows[0];
    // Read the delayed tangent directly from the path. Rewinding and
    // dropping a render frame must produce exactly the same whisker motion.
    lag.subVectors(rows[4].dir,head.dir);
    uniforms.impulse.value.set(lag.dot(head.side),-lag.dot(head.up),lag.length()*.7);
    uniforms.state.value.set(time,size,gap,.5*focus+.5*impact);
    uniforms.headScale.value=headScale;
    expression(uniforms.face.value,pose);
    const {first,interval}=pose,third=first+2*interval;
    uniforms.emissions.value.set(first,third);
    smoke.visible=(time>first-.163&&time<first+.41)||(time>third-.163&&time<third+.41);
    bones.needsUpdate=true;mesh.visible=true;
  }
  return {set,mesh,smoke,expression:uniforms.face.value,release(){
    smoke.removeFromParent();smoke.geometry.dispose();smoke.material.dispose();
    mesh.removeFromParent();mat.dispose();bones.dispose();
    if(!--owners){common.dispose();common=null}
  }};
}

export function createGoldenDragon({scene,models,glow,right,up}){
  const copies=[];
  const a=V(),b=V(),c=V(),d=V(),p=V();
  let active=0,last=null;
  function light(center,r,color,alpha){
    if(alpha<=.001)return;
    a.copy(center).addScaledVector(right,-r).addScaledVector(up,-r);
    b.copy(center).addScaledVector(right,r).addScaledVector(up,-r);
    c.copy(center).addScaledVector(right,r).addScaledVector(up,r);
    d.copy(center).addScaledVector(right,-r).addScaledVector(up,r);
    glow.quad(a,b,c,d,color,alpha,alpha,3);
  }
  models.push({
    id:'xianglong',
    reset(){for(let i=0;i<active;i++)copies[i].mesh.visible=copies[i].smoke.visible=false;active=0;last=null},
    dispose(){for(const copy of copies)copy.release();copies.length=active=0;last=null},
    snapshot(){
      if(!last)return null;
      const h=last.rows[0];
      const {x:blink,y:pupil,z:inhale,w:exhale}=copies[active-1].expression;
      return {blink,pupil,inhale,exhale,draws:active,breath:copies[active-1].smoke.visible,triangles:common.index.count/3,gap:last.gap,
        head:h.p.toArray(),forward:h.dir.toArray(),side:h.side.toArray(),up:h.up.toArray(),
        headScale:last.headScale};
    },
  });
  return pose=>{
    const {rows,focus,size}=pose;
    const copy=copies[active]??=assemble(scene);active++;copy.set(pose);
    last=pose;
    // Emit the aura on the spine, behind the depth-writing eyes and scales.
    // Nothing from this layer can bleach a pupil or obscure the nostrils.
    for(let i=0;i<rows.length;i++){
      const {p:center,width,opacity,up:axis}=rows[i];
      const strength=opacity*(.089+.04*focus);
      light(center,width*4.01,amber,strength);
      p.copy(center).addScaledVector(axis,width*1.12);
      light(p,width*1.84,honey,strength*.51);
    }
    light(rows[0].p,1.56*size,amber,rows[0].opacity*.23);
  };
}
