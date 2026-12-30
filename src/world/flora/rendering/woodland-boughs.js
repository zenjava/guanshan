import * as T from 'three';
import {air,gustGLSL} from '../../weather/application/weather.js';
import {tiles} from '../../graphics/surfaces.js';
import {plantWindGLSL,plantSurfaceGLSL,foliage} from '../domain/plant-response.js';
import {woodlandDetailGLSL} from './woodland-crown.js';

// Keep selected boughs of the real 3D tree beyond its full-detail radius.
// Each shoot in woodland.prototype consists of three vertex pairs. Choose
// the outermost in each height/azimuth sector, preserving UVs and curvature.
function selectBranches(source,pine){
  const {position}=source.attributes;
  const sectors=pine?7:9,tiers=pine?5:3;
  const slots=new Int32Array(sectors*tiers).fill(-1);
  const reach=new Float32Array(slots.length);
  for(let i=0;i<position.count;i+=6){
    const x=(position.getX(i+4)+position.getX(i+5))*.5;
    const y=(position.getY(i+4)+position.getY(i+5))*.5;
    const z=(position.getZ(i+4)+position.getZ(i+5))*.5;
    const az=Math.atan2(x,z)/(2*Math.PI)+.5;
    const row=Math.floor(T.MathUtils.clamp((y-(pine?.19:.46))*(pine?1.26:1.75),0,.999)*tiers);
    const bin=row*sectors+(Math.floor(az*sectors+row*.5)%sectors);
    const r=x*x+z*z+(row===tiers-1?y*y*.28:0);
    if(r>reach[bin]){reach[bin]=r;slots[bin]=i}
  }
  const g=new T.BufferGeometry(),index=[],root=[];
  for(const i of slots){
    if(i<0)continue;
    const start=root.length;
    for(let j=0;j<6;j++)root.push(i+j);
    for(const k of [0,1,3,0,3,2,2,3,5,2,5,4])index.push(start+k);
  }
  for(const [name,src] of Object.entries(source.attributes)){
    const n=src.itemSize,data=new Float32Array(root.length*n);
    for(let j=0;j<root.length;j++)data.set(src.array.subarray(root[j]*n,(root[j]+1)*n),j*n);
    g.setAttribute(name,new T.BufferAttribute(data,n));
  }
  g.setIndex(index);
  return g;
}

export function woodlandBoughs(scene,source,family,detail){
  const pine=family>=2,capacity=416;
  const g=selectBranches(source,pine);
  const phase=new T.InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(T.DynamicDrawUsage);
  g.setAttribute('twigPhase',phase);
  const mat=new T.ShaderMaterial({
    uniforms:{...air,tracer:{value:pine?tiles.pine_tree_01:tiles['plant-shoots']},
              silhouette:{value:pine?tiles['pine_tree_01-alpha']:null},uWoodDetail:detail},
    side:T.DoubleSide,alphaToCoverage:true,vertexColors:true,
    vertexShader:gustGLSL+plantWindGLSL+plantSurfaceGLSL+woodlandDetailGLSL+`
      attribute float twigPhase;
      uniform vec3 uLight,uMoonDir,uSunColor,uHorizon;
      uniform float uSunPower,uWet,uNight,uTwilight,uMoonPower,uFlash,uHazeDensity;
      varying vec4 shade;
      varying vec2 tc;
      varying vec3 mist;
      void main(){
        mat3 basis=mat3(instanceMatrix);
        float h=length(basis[1]);
        vec3 p=instanceMatrix[3].xyz+basis*position;
        float range=length(cameraPosition-instanceMatrix[3].xyz-vec3(0.,.5*h,0.));
        float limit=woodLimit(h,twigPhase);
        float weight=smoothstep(.02,1.,position.y);
        p+=plantBend(flutter(p,h*.0108*weight,.013*weight),${pine?foliage.needle.flex:'1.'},uWet,0.);
        tc=uv;
        float cover=smoothstep(limit-8.,limit,range)*(1.-smoothstep(52.+9.*twigPhase+16.*uWoodDetail.y,90.,range));
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        vec3 N=normalize(basis*normal);
        vec3 light=vec3(.36,.44,.47)*(1.-.25*uTwilight)+uSunColor*uSunPower*(.38+.74*abs(dot(N,uLight)));
        light+=uSunColor*plantTranslucence(N,uLight,uSunPower,${pine?foliage.needle.scatter:'.14'});
        light=mix(light,vec3(.032,.053,.093)+abs(dot(N,uMoonDir))*vec3(.061,.098,.162)*uMoonPower+uFlash*vec3(.43,.61,.95),uNight);
        float trans=exp(-uHazeDensity*max(0.,range-53.));
        shade=vec4(color*instanceColor*light*trans*(.68+.27*weight)*(1.-.21*uWet),cover);
        mist=(1.-trans)*uHorizon;
      }`,
    fragmentShader:`
      uniform sampler2D tracer,silhouette;
      varying vec4 shade;
      varying vec2 tc;
      varying vec3 mist;
      void main(){
        vec4 base=texture2D(tracer,tc);
        float value=${pine?'texture2D(silhouette,tc).g':'base.a'};
        float radius=clamp(.54*fwidth(value),.052,.28);
        float opacity=shade.w*smoothstep(.226-radius,.226+radius,value);
        if(opacity<.045)discard;
        gl_FragColor=vec4(mist+shade.rgb*base.rgb,opacity);
      }`
  });
  const batch=new T.InstancedMesh(g,mat,capacity);
  batch.setColorAt(0,new T.Color());
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batch.instanceColor.setUsage(T.DynamicDrawUsage);
  batch.frustumCulled=false;batch.visible=false;batch.count=0;
  batch.raycast=()=>{};batch.name='观山村 · 林冠外梢 '+family;
  scene.add(batch);
  return {
    begin(){batch.count=0},
    add(matrix,tint,seed){
      if(batch.count===capacity)return;
      const i=batch.count++;
      phase.setX(i,seed);
      batch.setMatrixAt(i,matrix);batch.setColorAt(i,tint);
    },
    end(){
      batch.visible=!!batch.count;
      if(!batch.visible)return;
      for(const a of [phase,batch.instanceMatrix,batch.instanceColor]){
        a.clearUpdateRanges();a.addUpdateRange(0,batch.count*a.itemSize);a.needsUpdate=true;
      }
    }
  };
}
