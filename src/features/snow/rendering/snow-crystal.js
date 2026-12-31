import * as T from 'three';
import {seedStream} from '../domain/snow-forest-layout.js';

export const habits=['蕨状星晶','扇形片晶','六角枝晶'];
const {sin,cos,PI,min,max}=Math, hex=PI/3;

// Crystal growth uses three basal axes. Each arm follows the same growth
// episodes, but exposure, riming and the last few terminal buds vary by arm.
// A unit radius here means half a crystal, not one metre in the scene.
export function growCrystal(type=0,coarse=false){
  const random=seedStream(739118+type*875),r=(a,b)=>a+(b-a)*random();
  const p=[],n=[],colors=[],idx=[];
  const u=new T.Vector3(),v=new T.Vector3(),normal=new T.Vector3();
  function face(a,b,c,d,l){
    const start=p.length/3;
    u.subVectors(b,a);v.subVectors(c,a);normal.crossVectors(u,v).normalize();
    for(const q of d?[a,b,c,d]:[a,b,c]){
      p.push(q.x,q.y,q.z);n.push(normal.x,normal.y,normal.z);
      colors.push(l*.78,l*.939,l);
    }
    idx.push(start,start+1,start+2);
    if(d)idx.push(start,start+2,start+3);
  }
  // Extruded hexagonal prisms. Bevels follow the local width, so a fine
  // terminal facet glints independently of the broad, clear central plate.
  function crystal(x,y,a,len,w,d,tint,tip=1){
    const c=cos(a),s=sin(a),bevel=min(len*.34,w*.61);
    const shape=[[0,0],[bevel,-w],[len-bevel,-w*tip],[len,0],[len-bevel,w*tip],[bevel,w]];
    const ring=(k,z)=>shape.map(([along,across])=>{
      const t=len*.5*(1-k)+along*k,off=across*k;
      return new T.Vector3(x+c*t-s*off,y+s*t+c*off,z);
    });
    const top=ring(coarse?1:.87,d),bottom=ring(coarse?1:.87,-d);
    const shoulder=coarse?top:ring(1,d*.52),lower=coarse?bottom:ring(1,-d*.52);
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      if(!coarse){
        face(top[i],shoulder[i],shoulder[j],top[j],tint*1.31);
        face(lower[i],bottom[i],bottom[j],lower[j],tint*1.17);
      }
      face(shoulder[i],lower[i],lower[j],shoulder[j],tint*.82);
    }
    face(top[0],top[1],top[2],top[3],tint);
    face(top[3],top[4],top[5],top[0],tint*.93);
    face(bottom[0],bottom[5],bottom[4],bottom[3],tint);
    face(bottom[3],bottom[2],bottom[1],bottom[0],tint*.94);
  }
  function plate(x,y,size,d,tint,angle){
    crystal(x-size*cos(angle),y-size*sin(angle),angle,2*size,.866025*size,d,tint);
  }
  const fan=type===1,stellar=type===2;
  const plan=fan?[[.19,.115],[.26,.14],[.39,.195],[.58,.21],[.74,.123]]:
    stellar?[[.235,.13],[.396,.195],[.542,.283],[.684,.181],[.838,.102]]:
    [[.155,.061],[.219,.096],[.27,.103],[.356,.151],[.402,.23],[.469,.144],[.528,.261],[.612,.205],
     [.68,.158],[.726,.177],[.802,.112],[.855,.093],[.912,.039]];
  for(let i=0;i<6;i++){
    const theta=hex*i+PI/6,L=r(.961,1.035);
    const c=cos(theta),s=sin(theta);
    const radius=fan?.086:stellar?.046:.027;
    const thick=r(.018,.022);
    crystal(.047*c,.047*s,theta,L-.047,radius,thick,.83,fan?1.4:.68);
    if(!coarse){
      crystal(.09*c,.09*s,theta,L-.114,.0051,thick*1.16,1.23,.35);
      for(const side of [-1,1]){
        const off=radius*.61*side;
        crystal(.21*c-s*off,.21*s+c*off,theta,L*.57,.0026,thick*1.054,.54,.18);
      }
    }
    if(fan){
      for(let j=0;j<4;j++)plate(c*(.47+.11*j),s*(.47+.11*j),.174+.015*j,.0112+j*.0013,.7+.067*j,theta);
    }else if(stellar)plate(.78*c,.78*s,.107,thick*.82,1.09,theta);
    for(let j=0;j<plan.length;j++){
      if(coarse&&plan.length>7&&j%2===0)continue;
      const [t,length]=plan[j];
      for(const side of [-1,1]){
        const h=side*hex+theta,spread=length*r(.86,1.1);
        const root=(t+r(-.004,.004))*L;
        const x=c*root,y=s*root;
        const size=min(spread*.18,(fan?.034:stellar?.024:.013)*r(.67,1.23));
        const w=coarse?size*1.67:size;
        const depth=r(.0062,.0147);
        crystal(x,y,h,spread,w,depth,r(.79,1.12),r(.4,1.37));
        if(coarse)continue;
        if(spread>.084)crystal(x,y,h,spread*.91,w*.22,depth*1.14,1.22,.31);
        const tips=fan?1:stellar?3:Math.floor(spread*28);
        for(let k=0;k<tips;k++){
          const f=spread*(.36+.56*(k+random()*.43)/tips);
          const end=(k%2?theta:h+side*hex);
          const len=spread*(.32+.11*sin(k*7.1+j))*(1-.44*k/tips);
          crystal(x+cos(h)*f,y+sin(h)*f,end,len,min(w*.46,len*.17),depth*r(.41,.89),r(.69,1.39),.44);
        }
      }
    }
  }
  for(let j=0;j<4;j++){
    const radius=(fan?.245:stellar?.212:.156)*(1-.225*j);
    plate(0,0,radius,.026+j*.0032,.69+.18*(j%2),PI/6);
    if(!coarse)for(let k=0;k<6;k++){
      const a=k*hex+PI/6;
      crystal(cos(a)*radius,sin(a)*radius,a+2*hex,radius,.004,.028+j*.0032,1.52);
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [key,data] of [['position',p],['normal',n],['color',colors]])
    geometry.setAttribute(key,new T.Float32BufferAttribute(data,3));
  geometry.setIndex(idx);
  return geometry;
}

function iceSurface(){
  const mat=new T.MeshPhysicalMaterial({name:'冰晶 · 冰棱与霜纹',vertexColors:true,roughness:.124,
    metalness:0,ior:1.31,
    clearcoat:.47,clearcoatRoughness:.087,envMapIntensity:1.18,specularIntensity:1});
  mat.customProgramCacheKey=()=>'ridge-ice-facets-2';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 facets;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfacets=position;');
    shader.fragmentShader=`
      varying vec3 facets;
      float grain(vec2 q) {
        vec3 p=fract(q.xyx*vec3(.1031,.11369,.13787));
        p+=dot(p,p.yzx+31.8);
        return fract((p.x+p.y)*p.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 hex=abs(facets.xy);
        float radius=max(hex.x,dot(hex,vec2(.5,.8660254)));
        float stepLine=fract(87.*radius+.162*sin(39.*radius));
        float frost=grain(floor(437.*facets.xy));
        float streak=(1.-smoothstep(.03,.19,abs(stepLine-.5)))*(1.-smoothstep(.0007,.009,fwidth(radius)));
        diffuseColor.rgb*=vec3(.88,.977,1.)*(1.04+.38*streak+.103*frost);
      `).replace('#include <opaque_fragment>',`
        float glint=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),2.3);
        outgoingLight+=vec3(.68,.89,1.)*(.65*glint+.125*streak+.37*smoothstep(.97,1.,frost));
        #include <opaque_fragment>
      `);
  };
  return mat;
}

export function createSnowCrystal({scene,env,camera}){
  const forms=[];
  let shown,ice;
  function update(frame,target,kind){
    if(!frame?.crystal){
      if(shown)shown.visible=false;
      camera.userData.snowFocus=0;
      return;
    }
    if(!forms[kind]){
      ice??=iceSurface();
      const sample=new T.Mesh(growCrystal(kind),ice);
      sample.name=habits[kind];
      sample.scale.setScalar(.083);
      forms[kind]=sample;
      scene.add(sample);
    }
    if(shown)shown.visible=false;
    shown=forms[kind];shown.visible=true;
    shown.position.copy(target);
    const t=env.time;
    shown.rotation.set(-.18+.103*sin(.89*t),frame.azimuth-.21+.185*sin(t*.61),
      .065*t+.15*sin(.81*t),'YXZ');
    camera.userData.snowFocus=camera.position.distanceTo(target);
  }
  return {update,dispose(){
    for(const mesh of forms)if(mesh){mesh.removeFromParent();mesh.geometry.dispose()}
    ice?.dispose();
  }};
}

// The nearest air volume has actual facets. A vertex turns with the same
// gust as the other facets of its crystal. Opaque terrain and ski equipment
// continue to hide particles which have passed behind them.
export function createNearIce({scene,env,camera},uniforms) {
  const rnd=seedStream(413962);
  const count=env.compact?50:106;
  const geometries=[];
  const material=new T.ShaderMaterial({
    uniforms,vertexColors:true,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float clock;
      uniform vec2 weather;
      attribute vec4 crystalSeed;
      varying vec4 light;
      mat2 spin(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
      void main(){
        float phase=crystalSeed.w*39.22;
        float r=clock*(1.03+1.27*crystalSeed.w)+phase;
        vec3 p=crystalSeed.xyz;
        float range=length(p);
        float fade=smoothstep(.29,.63,range)*(1.-smoothstep(1.47,2.49,range));
        mat2 tilt=spin(.91*sin(r)+.37*cos(phase)),yaw=spin(r*.55),roll=spin(phase+clock*.84);
        vec3 n=normal,q=position;
        q.xy=roll*q.xy; q.yz=tilt*q.yz; q.xz=yaw*q.xz;
        n.xy=roll*n.xy; n.yz=tilt*n.yz; n.xz=yaw*n.xz;
        float glint=pow(abs(dot(n,normalize(vec3(.19,.26,.9)))),12.);
        vec4 eye=vec4(p,1.);
        eye.xyz+=q*(.003+crystalSeed.w*.0062);
        gl_Position=projectionMatrix*eye;
        light=vec4(color*(.86+1.24*glint+.56*abs(n.z)),fade*weather.x);
        if(fade<.005||eye.z>-.12)gl_Position=vec4(2.,2.,2.,1.);
      }
    `,
    fragmentShader:`
      varying vec4 light;
      void main(){
        gl_FragColor=light;
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `});
  function make(){
    for(let k=0;k<3;k++){
      const geo=new T.InstancedBufferGeometry(),base=growCrystal(k,true);
      geo.setIndex(base.index);
      for(const [key,attr] of Object.entries(base.attributes))geo.setAttribute(key,attr);
      const data=new Float32Array(4*count);
      for(let i=0;i<data.length;i++)data[i]=rnd();
      geo.setAttribute('crystalSeed',new T.InstancedBufferAttribute(new Float32Array(data.length),4).setUsage(T.DynamicDrawUsage));
      const mesh=new T.Mesh(geo,material);
      mesh.userData.birth=data;
      mesh.frustumCulled=false;mesh.name='近雪 · '+habits[k];mesh.renderOrder=27;
      scene.add(mesh);geometries.push(mesh);
    }
  }
  const view=new T.Vector3(),inverse=new T.Quaternion();
  const wrap=x=>x-5*Math.floor((x+2.5)/5);
  return {
    update(weather){
      const total=weather ? Math.round(count*(.71*weather.x+.29*weather.y)) : 0;
      if(total&&!geometries.length)make();
      const wind=uniforms.advection.value,t=env.time,drop=uniforms.fallOffset.value;
      const proj=camera.projectionMatrix.elements;
      let visible=0;
      inverse.copy(camera.quaternion).invert();
      for(const m of geometries){
        const birth=m.userData.birth,attr=m.geometry.attributes.crystalSeed;
        let n=0;
        for(let i=0;i<total*4;i+=4){
          const seed=birth[i+3],r=t*(1.03+1.27*seed)+seed*39.22;
          const drag=.58+.4*birth[i+2];
          view.set(wrap(5*birth[i]+wind.x*drag+.23*cos(r)-camera.position.x),
            wrap(5*birth[i+1]-t*(.54+birth[i]*.89)-drop-.081*cos(1.31*r)-camera.position.y),
            wrap(5*birth[i+2]+wind.y*drag+.23*sin(.67*r)-camera.position.z));
          if(view.lengthSq()>6.21)continue;
          view.applyQuaternion(inverse);
          if(view.z>-.12||Math.abs(view.x)*proj[0]>-view.z+.04||Math.abs(view.y)*proj[5]>-view.z+.04)continue;
          attr.setXYZW(n++,view.x,view.y,view.z,seed);
        }
        m.geometry.instanceCount=n;m.visible=n>0;
        if(n){attr.clearUpdateRanges();attr.addUpdateRange(0,n*4);attr.needsUpdate=true}
        visible+=n;
      }
      return visible;
    },
    dispose(){
      for(const mesh of geometries){mesh.removeFromParent();mesh.geometry.dispose()}
      material.dispose();
    }
  };
}
