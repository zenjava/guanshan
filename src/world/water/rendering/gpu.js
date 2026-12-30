import * as T from 'three';
import {lake} from '../domain/watershed.js';
import {bands,hydroUniforms as water} from '../application/basin.js';
import {MODES} from '../domain/mechanics.js';

export const mirrorUniforms={
  shoreView:{value:null},shoreVP:{value:new T.Matrix4()},shoreReady:{value:0},
};
let spectrum,reflection;
function waveTiles(){
  // Evaluate the modes once per texel, never per screen pixel. Unlike
  // scrolling normal maps these textures carry physical height and slope.
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const results=bands.map((b,i)=>{
    const size=i?224:192;
    const target=new T.WebGLRenderTarget(size,size,{
      type:T.HalfFloatType,depthBuffer:false,
      wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,anisotropy:4,
      minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
    });
    const material=new T.ShaderMaterial({
      depthTest:false,depthWrite:false,toneMapped:false,
      uniforms:{modes:{value:b.terms},span:{value:b.span}},
      vertexShader:`varying vec2 tc;
        void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`varying vec2 tc;
        uniform float span;
        uniform vec4 modes[${MODES}];
        void main(){
          vec3 sum=vec3(0.);
          for(int i=0;i<${MODES};i++){
            vec4 m=modes[i];
            float phase=dot(tc*span,m.xy)+m.w;
            sum+=vec3(sin(phase),cos(phase)*m.xy)*m.z;
          }
          gl_FragColor=vec4(sum,1.);
        }`,
    });
    (i?water.waveChop:water.waveLong).value=target.texture;
    return {target,material};
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),results[0].material);
  quad.frustumCulled=false;scene.add(quad);
  let stamp=-1;
  return (renderer,far)=>{
    if(stamp===water.flowTime.value||far&&water.flowTime.value-stamp<1/24){water.waveReady.value=1;return}
    for(const r of results){
      quad.material=r.material;
      renderer.setRenderTarget(r.target);
      renderer.render(scene,camera);
    }
    water.waveReady.value=1;
    stamp=water.flowTime.value;
  };
}

function shorelineView(){
  // A projected, cached planar reflection of the actual forest, jetty,
  // clouds and hills. The reflected lens is wider than the main view so
  // small ripples and camera rotations can sample beyond the screen edge.
  const target=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
  });
  target.texture.colorSpace=T.LinearSRGBColorSpace;
  mirrorUniforms.shoreView.value=target.texture;
  const lens=new T.PerspectiveCamera(),last=new T.Quaternion();
  const look=new T.Vector3(),eye=new T.Vector3(),plane=new T.Plane();
  const clip=new T.Vector4(),q=new T.Vector4(),lastEye=new T.Vector3();
  let stamp=-100,aspect=0,lastLight=0;
  return (renderer,view,source,sheet)=>{
    view.getWorldPosition(eye);
    const seconds=water.flowTime.value;
    const u=sheet.material.uniforms;
    const light=u.uNight.value+u.uTwilight.value*.5+u.uCloud.value*.25;
    const moved=lastEye.distanceToSquared(eye)>.62||last.angleTo(view.quaternion)>.102;
    const elapsed=seconds-stamp;
    if(mirrorUniforms.shoreReady.value>.5&&elapsed<1.1&&Math.abs(view.aspect-aspect)<.02&&
       (!moved||elapsed<.16)&&Math.abs(light-lastLight)<.037)return;
    view.getWorldDirection(look);
    look.y=-look.y;eye.y=2*lake.y-eye.y;
    lens.position.copy(eye);
    lens.up.set(0,1,0).applyQuaternion(view.quaternion);lens.up.y*=-1;
    lens.lookAt(look.add(eye));
    lens.fov=Math.min(123,view.getEffectiveFOV()+22);
    lens.aspect=view.aspect;lens.near=.035;lens.far=view.far;
    lens.updateMatrixWorld(true);
    lens.updateProjectionMatrix();
    // Replace the near plane with the waterline. No submerged terrain or
    // back side of the lake should appear in the reflection.
    plane.normal.set(0,1,0);plane.constant=-lake.y-.008;
    plane.applyMatrix4(lens.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const p=lens.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+p[8])/p[0],(Math.sign(clip.y)+p[9])/p[5],-1,(1+p[10])/p[14]);
    const k=clip.dot(q);
    if(k<.0001){mirrorUniforms.shoreReady.value=0;return}
    clip.multiplyScalar(2/k);
    p[2]=clip.x;p[6]=clip.y;p[10]=clip.z+1;p[14]=clip.w;
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    mirrorUniforms.shoreVP.value.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
    const width=Math.min(768,renderer.domElement.width);
    target.setSize(width,Math.min(640,Math.max(96,Math.round(width/view.aspect))));
    const shadows=renderer.shadowMap;
    const auto=shadows.autoUpdate,dirty=shadows.needsUpdate;
    try{
      sheet.visible=false;
      shadows.autoUpdate=shadows.needsUpdate=false;
      renderer.setRenderTarget(target);
      renderer.render(source,lens);
      mirrorUniforms.shoreReady.value=1;
      lastEye.copy(view.position);last.copy(view.quaternion);
      aspect=view.aspect;lastLight=light;stamp=seconds;
    }finally{
      sheet.visible=true;
      shadows.autoUpdate=auto;shadows.needsUpdate=dirty;
    }
  };
}
export function prepareWater(renderer,view,source){
  const sheet=source.userData.lakeSurface,under=source.userData.submerged;
  if(!sheet&&!under||!view.isPerspectiveCamera)return;
  const p=view.position,dy=p.y-lake.y;
  const dist=Math.hypot(p.x-lake.x,p.z-lake.z);
  if(dist>305||dy>215||dy< -76){
    water.waveReady.value=mirrorUniforms.shoreReady.value=0;
    return;
  }
  const was=renderer.getRenderTarget();
  try{
    (spectrum??=waveTiles())(renderer,dy>90);
    if(sheet?.visible&&dy>.045&&dy<84&&dist<231){
      (reflection??=shorelineView())(renderer,view,source,sheet);
    }else mirrorUniforms.shoreReady.value=0;
  }finally{renderer.setRenderTarget(was)}
}

