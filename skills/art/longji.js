import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  ShaderMaterial, Vector3, Vector4,
} from 'three';

const {sin,cos,atan2,max,min,PI,sqrt}=Math,TAU=2*PI;
const vec=()=>new Vector3();
const clamp=x=>max(0,min(1,x));
function ease(x){x=clamp(x);return x*x*(3-2*x)}
const white=new Color('#eaffff'),sea=new Color('#57decf'),sun=new Color('#ffdd94');
const flight=.118,head=1.67,run=.85,tilt=atan2(run,head-4.905*flight*flight);
const profile=[
  // Distance from lip, radius, inlay. The mouth has a rolled lip and a bore.
  [.152,0,2],[.14,.097,2],[.044,.112,2],[.008,.122,1],[0,.143,1],[.008,.166,1],
  [.033,.171,1],[.048,.165,1],[.054,.148,1],[.082,.132,0],[.102,.13,0],
  [.117,.139,1],[.133,.138,1],[.142,.127,0],[.19,.117,0],[.235,.114,0],
  [.27,.123,0],[.286,.146,1],[.31,.151,1],[.324,.146,1],[.337,.133,0],
  [.367,.143,0],[.414,.186,0],[.472,.275,0],[.514,.346,0],[.578,.408,0],
  [.645,.446,0],[.687,.455,1],[.706,.456,1],[.758,.457,0],[.812,.453,0],
  [.886,.438,0],[.954,.404,0],[1.028,.348,0],[1.07,.305,0],[1.082,.308,1],
  [1.099,.299,1],[1.117,.268,0],[1.137,.252,0],[1.158,.256,0],[1.183,.282,1],
  [1.21,.293,1],[1.228,.281,1],[1.23,.235,1],[1.185,.216,0],[1.185,0,0],
];

// Parametric patches share their seam. The porcelain and its two openwork
// scroll handles form one depth-writing mesh even when seen from underneath.
function patches(){
  const xyz=[],uv=[],idx=[];
  function grid(n,m,sample){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const k=xyz.length/3,[x,y,z,s,t,kind]=sample(TAU*i/n,j/m,j);
      xyz.push(x,y,z);uv.push(s,t,kind);
      if(i&&j)idx.push(k-n-2,k-n-1,k-1,k-n-1,k,k-1);
    }
  }
  function finish(){
    const geo=new BufferGeometry();
    geo.setIndex(idx);geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geo.setAttribute('param',new Float32BufferAttribute(uv,3));
    return geo;
  }
  return {grid,finish};
}
function vessel(){
  const {grid,finish}=patches();
  grid(64,profile.length-1,(a,u,j)=>{
    const [h,r,metal]=profile[j];
    const flute=r*(1+.019*cos(a*12)*ease((h-.42)*4)*ease((1.13-h)*5));
    return [flute*cos(a),h,flute*sin(a),a,h,metal];
  });
  for(const s of [-1,1]){
    // Gilt cloud ears touch the lower collar and return into the shoulder.
    grid(12,46,(a,u)=>{
      const b=u*PI;
      const x=.111+.261*sin(b)+.183*u,y=.268+.291*u-.091*sin(2*b);
      const tx=.261*PI*cos(b)+.183,ty=.291-.182*PI*cos(2*b);
      const radius=.022+.018*cos(2*b)**2+.003*cos(5*a);
      const k=radius*cos(a)/sqrt(tx*tx+ty*ty);
      return [s*(x-ty*k),y+tx*k,radius*sin(a),a,u,1];
    });
    for(let j=0;j<=2;j++)grid(16,9,(a,u)=>{
      const r=j===0?.05:.023,y=.325+j*.049,b=u*PI;
      return [s*(.435+.008*j+r*sin(b)*cos(a)),y+r*cos(b),r*sin(b)*sin(a),a,u,j===0?3:1];
    });
  }
  const g=finish();
  g.computeVertexNormals();
  return g;
}
const vesselVertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 param;
varying vec3 N,V,uvk;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  N=normalMatrix*normal;V=-p.xyz;uvk=param;
  gl_Position=projectionMatrix*p;
  #include <logdepthbuf_vertex>
}
`;
const vesselFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 N,V,uvk;
void main(){
  #include <logdepthbuf_fragment>
  vec3 v=normalize(V),n=normalize(N);if(dot(n,v)<0.)n=-n;
  float h=uvk.y,a=uvk.x,blade=cos(12.*a);
  vec3 reflection=reflect(-v,n);
  float edge=pow(max(0.,1.-dot(v,n)),2.);
  float glaze=pow(max(dot(reflection,normalize(vec3(-.31,.72,.64))),0.),64.);
  float key=.57+.43*max(dot(n,normalize(vec3(-.42,.79,.49))),0.);
  // Twelve lotus petals over celadon. Suppress fine lines below a pixel.
  float aa=max(.0016,fwidth(h)+.008*min(fwidth(a)*12.,1.));
  float outer=h-.706-.341*pow(.5+.5*blade,.55);
  float vine=h-.526-.064*sin(6.*a);
  float filigree=1.-smoothstep(.003,.007+aa,min(abs(outer),abs(vine)));
  filigree*=1.-smoothstep(.016,.083,aa);
  vec3 clay=mix(vec3(.017,.12,.24),vec3(.14,.76,.64),.5+.5*sin(17.*h+blade));
  clay=mix(clay,vec3(.65,.91,.9),.86*smoothstep(-aa,aa,outer));
  vec3 metal=vec3(1.,.51,.086)*(.68+.36*n.y+.18*cos(6.*reflection.y));
  vec3 col=mix(clay,metal,max(filigree,smoothstep(.24,.79,uvk.z)));
  if(uvk.z>1.56)col=uvk.z>2.5?vec3(.045,.64,.58):vec3(.008,.06,.09);
  col=col*key+.25*edge*vec3(.8,.89,.97)+glaze*vec3(1.4,1.25,1.);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}
`;

// Depth across the travelling breaker, lift, entrained air. The crest
// doubles back, then rolls over the concave face and breaks at the rim.
const breaker=[
  [0,.01,.01],[.19,.035,.05],[.36,.105,.11],[.51,.25,.15],[.61,.48,.26],
  [.66,.73,.33],[.707,.91,.51],[.77,1,.86],[.82,.99,1],[.871,.918,.97],
  [.889,.8,.87],[.876,.735,.75],[.85,.784,.57],[.823,.83,.4],[.778,.831,.35],
  [.73,.745,.14],[.719,.59,.12],[.749,.397,.06],[.821,.172,.15],[.91,.058,.41],
  [.967,.038,.3],[.994,.053,.79],[1,.013,.73],
];
function water(){
  const {grid,finish}=patches();
  grid(20,34,(a,u)=>[cos(a),u,sin(a),a,u,-1]);
  for(let k=0;k<3;k++)grid(144,breaker.length-1,(a,u,j)=>{
    const [x,y,air]=breaker[j];
    return [x,y,air,a,u,k];
  });
  return finish();
}

const waterVertex=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 param;
uniform vec4 tide[3];
uniform float tideTime;
uniform vec4 jet;
varying vec3 P;
varying vec4 traits;
varying vec3 flow;
void main(){
  float t=tideTime,a=param.x,part=param.z;
  vec3 p;
  if(part<-.5){
    // Projectile emitted from the throat. A faster stream has a smaller
    // section by continuity. The leading edge and cut-off both travel.
    float u=param.y,launched=t-u*jet.z;
    float gate=smoothstep(.032,.064,launched)*(1.-smoothstep(jet.w-.065,jet.w,launched));
    float r=.117*sqrt(gate)*(1.+.088*sin(5.*a-launched*41.)+.061*cos(13.*u+3.*a));
    float v0=jet.x-4.905*jet.z*jet.z;
    vec2 axis=vec2(jet.y,v0+9.81*jet.z*jet.z*u);
    r*=sqrt(length(vec2(jet.y,v0))/length(axis));
    p=vec3(-jet.y*(1.-u),.055+jet.x-u*(v0+4.905*jet.z*jet.z*u),0.);
    p.xy+=normalize(axis.yx)*r*position.x;p.z+=r*position.z;
    traits=vec4(.06+.66*pow(u,5.),gate,.1+.66*u,-1.);
    flow=vec3(position.x,position.z,launched*10.);
  }else{
    vec4 w=tide[int(part)];
    float u=position.x,lift=position.y,phase=part*2.35-t*4.71;
    float chop=.87+.18*sin(7.*a+phase)+.13*cos(13.*a-phase*1.9)+.065*sin(23.*a+phase*2.3);
    // Endpoints remain at the actual gameplay radii, including the dry
    // centre of the enemy telegraph. Only the interior of the wave folds.
    u+=.115*u*(1.-u)*sin(9.*a+phase+4.*lift);
    float r=mix(w.x,w.y,u);
    p=vec3(sin(a)*r,.055+w.z*lift*chop,cos(a)*r);
    traits=vec4(position.z,w.w,lift,part);
    flow=vec3(p.xz,2.*param.y-t*1.4);
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  P=view.xyz; traits.y*=smoothstep(.17,.94,-view.z);
  gl_Position=projectionMatrix*view;
  #include <logdepthbuf_vertex>
}
`;
const waterFragment=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 traits;
varying vec3 P,flow;
void main(){
  #include <logdepthbuf_fragment>
  vec3 v=normalize(-P);
  vec3 raw=cross(dFdx(P),dFdy(P));
  vec3 n=raw*inversesqrt(max(1.e-18,dot(raw,raw)));
  if(dot(n,v)<0.)n=-n;
  vec2 p=flow.xy*6.;
  float t=flow.z;
  vec2 f=p+vec2(cos(p.y*1.73+t),sin(p.x*1.23-t));
  float lattice=sin(f.x+2.4*t)+cos(f.y-3.8*t)+.52*sin(1.5*(f.x-f.y)+t);
  float detail=1.-smoothstep(.38,1.1,length(fwidth(p)));
  float lines=pow(1.-min(1.,abs(lattice)),4.)*detail;
  float fizz=.5+.5*sin(3.8*f.x+cos(4.2*f.y)+2.*t)*sin(4.1*f.y-2.*t);
  float froth=smoothstep(.43,.96,traits.x+.26*lattice+.29*mix(.5,fizz,detail));
  float grazing=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 R=reflect(-v,n);
  float glint=pow(max(dot(R,normalize(vec3(-.42,.54,.63))),0.),33.);
  vec3 c=mix(vec3(.006,.119,.275),vec3(.041,.681,.678),.25+.67*traits.z);
  c+=vec3(.15,.46,.47)*(.32+.35*sin(5.*R.y)+.67*lines);
  c+=vec3(.35,.82,1.)*grazing+vec3(1.5,1.45,1.15)*glint;
  c=mix(max(c,vec3(.01)),vec3(.78,.97,1.),froth*.91);
  float dense=traits.w<0. ? .72 : .17+.27*traits.z;
  gl_FragColor=vec4(c,traits.y*min(.94,dense+.25*grazing+.49*froth));
  #include <colorspace_fragment>
}
`;

function layer(scene,geo,name,vertexShader,fragmentShader,uniforms,clear){
  const mat=new ShaderMaterial({uniforms,vertexShader,fragmentShader,side:DoubleSide,
    transparent:clear,depthWrite:!clear,toneMapped:false,fog:false});
  mat.forceSinglePass=true;
  const m=new Mesh(geo,mat);
  m.name='四海潮生 · '+name;m.visible=false;m.frustumCulled=false;
  m.raycast=()=>{};m.renderOrder=clear?10:0;
  scene.add(m);
  return m;
}
function allocate(scene,porcelain,liquid){
  const tide=[new Vector4(),new Vector4(),new Vector4()];
  const tideTime={value:0},jet=new Vector4(head,run,flight,0);
  const bottle=layer(scene,porcelain,'莲纹四海瓶',vesselVertex,vesselFragment,{},false);
  const surface=layer(scene,liquid,'回卷海潮',waterVertex,waterFragment,
    {tide:{value:tide},tideTime,jet:{value:jet}},true);
  return {bottle,surface,tide,tideTime,jet,
    reset(){bottle.visible=false;surface.visible=false},
    dispose(){for(const mesh of [bottle,surface]){mesh.removeFromParent();mesh.material.dispose()}}
  };
}
const drops=Array.from({length:80},(_,j)=>({
  a:j*2.39996323,delay:.078*sin(j*14.1),size:.013+.012*(1+cos(j*8.43)),
  side:.42*sin(1.17*j),speed:.85+.65*sin(j*4.28),lift:1.54+1.35*cos(j*12.99),
}));

export default function longji({add,beam,polar,glow,right,up,scene,models}){
  let count=0,porcelain,liquid;
  const pool=[],p=vec(),q=vec(),a=vec(),b=vec(),c=vec(),d=vec();
  models.push({id:'longji',
    reset(){for(let i=0;i<count;i++)pool[i].reset();count=0},
    dispose(){
      for(const slot of pool)slot.dispose();
      porcelain?.dispose();liquid?.dispose();
      pool.length=count=0;porcelain=liquid=null;
    },
  });
  function fleck(at,w,h,col,alpha,shape=3){
    a.copy(at).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(at).addScaledVector(right,w).addScaledVector(up,-h);
    c.copy(at).addScaledVector(right,w).addScaledVector(up,h);
    d.copy(at).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(a,b,c,d,col,alpha,alpha,shape);
  }
  return (skill,from,to,cue,zones)=>{
    const enemy=zones?.[0],at=enemy?.origin??to;
    const yaw=atan2(from.z-to.z,to.x-from.x)+.953;
    const x=cos(yaw),z=-sin(yaw),pourEnds=max(.18,cue.last-.085);
    const waves=cue.pulses.map((hit,i)=>{
      const outer=enemy?.radius??hit.radius,inner=enemy?.inner??hit.inner??0;
      const start=enemy?max(0,hit.delay-.39):i?cue.pulses[i-1].delay:.032+flight;
      const span=max(.001,hit.delay-start);
      const amplitude=enemy ? .98 : .665+.147*i;
      // Water from the previous breaking lip becomes the next bore.
      const height=amplitude*min(1,(outer-inner)/1.51);
      return {start,span,outer,inner,height,contact:hit.delay};
    });
    add(cue.duration,()=>{
      const age=cue.age;
      if(age<=0||cue.fade<.001)return;
      const stage=pool[count]??=allocate(scene,porcelain??=vessel(),liquid??=water());
      count++;
      const {bottle,surface,tide,tideTime,jet}=stage;
      tideTime.value=age;jet.w=enemy?-.1:pourEnds;
      surface.position.copy(at);surface.rotation.y=yaw;
      surface.visible=age>.032&&age<pourEnds+flight&&!enemy;
      if(!enemy&&age<pourEnds+.23){
        const opening=ease(age/.054),ending=ease((age-pourEnds)/.23);
        const lean=tilt+.76*(1-ease(age/.043))+1.65*ending;
        bottle.position.set(at.x-run*x,at.y+.055+head+.423*ending,at.z-run*z);
        bottle.rotation.set(0,yaw,lean,'YXZ');
        bottle.rotateY(.72*age);
        bottle.scale.setScalar(opening*(1-ending));
        bottle.visible=opening>.002&&ending<.998;
        p.copy(bottle.position);
        fleck(p,.43,.35,sea,.39*opening*(1-ending));
        fleck(p,.42,.041,sun,.51*opening*(1-ending),4);
        if(age>.032+flight){
          p.copy(at);p.y+=.101;
          fleck(p,.87,.37,white,.56*(1-ending));
        }
      }
      for(let i=0;i<3;i++){
        const wave=waves[i],w=tide[i];
        w.set(0,0,0,0);
        if(!wave)continue;
        const {start,span,outer,inner,height,contact}=wave;
        const dt=age-contact;
        if(age<start||dt>.61)continue;
        const advance=clamp((age-start)/span);
        const form=ease(advance*2.05);
        const back=ease((dt-.027)/.535);
        const volume=(1-back)*form;
        const reach=advance*(1-.29*back);
        const face=inner+(outer-inner)*reach;
        const strength=cue.fade*volume;
        if(strength>.002){
          surface.visible=true;
          w.set(inner,face,height*volume,strength);
        }
        if(dt<-.078)continue;
        // Each parcel leaves a particular point of the moving lip exactly
        // once. Do not reattach old spray to the retreating wall.
        for(let j=0;j<drops.length;j++){
          const drop=drops[j],t=dt-drop.delay;
          if(t<=0||t>.548)continue;
          const phi=drop.a+1.63*i,angle=phi+yaw;
          const phase=2.35*i-4.71*(contact+drop.delay);
          const chop=.87+.18*sin(7*phi+phase)+.13*cos(13*phi-1.9*phase)+.065*sin(23*phi+2.3*phase);
          const u=clamp(1+drop.delay/span);
          const h=.055+height*ease(u*2.05)*chop*.95;
          const base=inner+.84*u*(outer-inner);
          const y=h+t*(drop.lift-4.905*t);
          if(y<.057)continue;
          const rad=min(outer,base+drop.speed*t);
          const opacity=ease(t/.038)*ease((.548-t)/.24)*cue.fade;
          polar(p,at,angle+t*drop.side/max(1,rad),rad,y);
          const t0=max(0,t-.027),tail=min(outer,base+drop.speed*t0);
          polar(q,at,angle+t0*drop.side/max(1,tail),tail,h+t0*(drop.lift-4.905*t0));
          beam(q,p,drop.size,white,.13*opacity,.91*opacity,false);
          fleck(p,drop.size*2.34,drop.size*1.81,j%4?white:sea,.76*opacity);
          if(j%13===0)fleck(p,drop.size*5.8,drop.size*.82,white,opacity,4);
        }
      }
    });
  };
}
