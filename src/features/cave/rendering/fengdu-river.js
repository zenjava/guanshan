import * as T from 'three';
const vapor=new Set(['steam','ice','mist','mirror']);
const hot=new Set(['flame','blade','column','cauldron','shears']);

// A broad, slow channel under the bridges. The surface and the vertical
// fire plumes share a single clock. No new geometry while the player moves.
export function underworld(parent,room,random){
  const time={value:0},fire=hot.has(room.kind),mist=vapor.has(room.kind);
  const hue=room.kind==='city'?0x399992:room.tone;
  const base=fire?0x561513:room.kind==='pool'?0x480d1d:0x10202d;
  const water=new T.Mesh(new T.PlaneGeometry(119,131,48,68),new T.ShaderMaterial({
    uniforms:{time,hot:{value:fire?1:0},glint:{value:new T.Color(fire?0xff651d:hue)},base:{value:new T.Color(base)}},
    vertexShader:`
      uniform float time;
      varying vec2 flow;
      void main(){
        vec3 p=position;
        flow=p.xy;
        p.z+=.105*sin(dot(flow,vec2(.41,.33))+time*1.58)+.054*sin(.61*p.y-time*2.31);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      uniform float time, hot;
      uniform vec3 glint, base;
      varying vec2 flow;
      float hash(vec2 p){
        vec3 x=fract(p.xyx*vec3(.1031,.103,.0973));
        x+=dot(x,x.yzx+33.33);return fract((x.x+x.y)*x.z);
      }
      float layer(vec2 p){
        vec2 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        return mix(mix(hash(a),hash(a+vec2(1.,0.)),b.x),
          mix(hash(a+vec2(0.,1.)),hash(a+vec2(1.,1.)),b.x),b.y);
      }
      void main(){
        vec2 p=flow*vec2(.35,.63);
        p.x+=time*.33;
        p.y+=.53*sin(p.x*.64-time*.45);
        float n=layer(p+layer(p*1.21-vec2(.3,time*.21)));
        float w=layer(p*3.14+vec2(0.,n+time*.14));
        float a=n*.64+w*.36;
        float foam=pow(1.-abs(a-.5),16.);
        vec3 c=mix(base,glint,clamp(.05+.25*a+.32*foam+hot*(.62*a+.33*foam),0.,1.));
        c+=vec3(1.,.63,.08)*hot*pow(foam,4.)*.84;
        c*=mix(.19,1.,smoothstep(1.4,5.,abs(flow.x)));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  water.rotation.x=-Math.PI/2;water.position.set(0,fire?-1.18:-1.71,-28);water.name=fire?'熔岩':'忘川';parent.add(water);

  const points=[],sizes=[],phases=[];
  const count=fire?810:260;
  for(let i=0;i<count;i++){
    const s=i%2?1:-1;
    points.push(s*(3.2+random()**2*19),random(),5-random()*62);
    sizes.push(.043+random()*(mist?1.26:fire?.124:.054));
    phases.push(random()*6.283);
  }
  const pg=new T.BufferGeometry();
  for(const [name,data,n] of [['position',points,3],['size',sizes,1],['phase',phases,1]])
    pg.setAttribute(name,new T.Float32BufferAttribute(data,n));
  const motes=new T.Points(pg,new T.ShaderMaterial({
    uniforms:{time,hue:{value:new T.Color(hue)},mist:{value:mist?1:0},speed:{value:fire?.39:.069}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,speed;
      attribute float size,phase;
      varying float intensity;
      void main(){
        float t=fract(time*speed*(.67+.45*sin(phase))+position.y);
        vec3 p=vec3(position.x+.88*sin(phase+time*.73+t),t*9.6-1.1,position.z+.37*sin(time+phase));
        vec4 v=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp(740.*size/max(1.,-v.z),1.,94.);
        intensity=sin(t*3.14159)*(1.-smoothstep(18.,70.,-v.z));
      }`,
    fragmentShader:`
      uniform vec3 hue;
      uniform float mist;
      varying float intensity;
      void main(){
        float a=max(0.,1.-length(gl_PointCoord-.5)*2.);
        gl_FragColor=vec4(hue, a*a*intensity*mix(1.,.36,mist));
        #include <colorspace_fragment>
      }`
  }));
  motes.frustumCulled=false;parent.add(motes);
  if(fire){
    const pos=[],uv=[],ids=[],phase=[];
    for(let j=0;j<(room.kind==='flame'?318:104);j++){
      const x=(3.25+random()*15)*(j%2?1:-1),z=6-random()*65,Y=random()*(room.kind==='flame'?8.3:2.12)+1.2;
      const width=.42+random()*1.46,r=random()*Math.PI;
      for(let i=0;i<=9;i++){
        const ratio=i/9,R=width*(1-ratio);
        const n=pos.length/3;
        for(const s of [-1,1]){
          pos.push(x+s*R*Math.cos(r),-1.47+ratio*Y,z+s*R*Math.sin(r));
          uv.push(s,ratio);phase.push(z+.712*x);
        }
        if(i)ids.push(n-2,n-1,n,n,n-1,n+1);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('phase',new T.Float32BufferAttribute(phase,1));geo.setIndex(ids);
    const flame=new T.Mesh(geo,new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
      uniforms:{time},blending:T.AdditiveBlending,
      vertexShader:`
        uniform float time;
        varying vec2 vUv;
        attribute float phase;
        void main(){
          vUv=uv;
          vec3 p=position;
          float a=time*3.67+phase;
          p.x+=uv.y*(.83*sin(a-uv.y*5.)+.43*cos(uv.y*12.-a*1.31));
          p.y+=uv.y*.58*cos(a*2.32+phase);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`
        varying vec2 vUv;
        void main(){
          float f=pow(max(0.,1.-abs(vUv.x)),1.27)*max(0.,1.-vUv.y);
          gl_FragColor=vec4(mix(vec3(.92,.035,.004),vec3(1.,.81,.17),f*f),f);
          #include <colorspace_fragment>
        }`
    }));
    parent.add(flame);
  }
  return t=>{time.value=t};
}
