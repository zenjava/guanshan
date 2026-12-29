import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  ShaderMaterial, Vector3, Vector4 } from 'three';
import { profile as stroke } from '../skills/strokes.js';

const {PI,sin,cos,max,min,pow,sqrt,abs,exp}=Math,TAU=2*PI;
const V=()=>new Vector3(),C=c=>new Color(c);
const amber=C('#cb6520'),gold=C('#ffb940'),light=C('#ffde84'),linen=C('#fff4c6'),core=C('#fffbe4');
const saturate=x=>min(1,max(0,x));
function smooth(x){x=saturate(x);return x*x*(3-2*x)}
const bell=x=>exp(-x*x);
const profile=[
  // Lateral origin, finger root, length, half width, fan angle, opening offset
  [-.404,.072,.924,.139,-.151,.029],[-.119,.132,1.018,.145,-.043,0],
  [.167,.101,.966,.134,.092,.047],[.428,.014,.772,.117,.229,.083],
  [-.477,-.478,.817,.177,-.906,.103]
];
const pads=[
  [.053,1],[.108,.989],[.192,.951],[.312,.912],[.361,.927],[.389,.966],
  [.412,.957],[.434,.916],[.461,.899],[.525,.872],[.602,.833],[.645,.862],
  [.668,.879],[.692,.867],[.713,.821],[.742,.799],[.792,.773],[.838,.769],
  [.88,.746],[.917,.696],[.941,.638],[.965,.518],[.984,.382],[.995,.207],[1,0]
];
const bend=t=>.81+.064*bell((t-.871)/.093);
const curl=(t,k)=>.032*t*t*(k>1?-1:1);

// One welded rest mesh, shared by simultaneous casts. The thumb actually
// branches off the thenar pad. All fingers share their web vertices with
// their neighbours. The inlaid palm seal conforms to the sculpted surface.
let common,owners=0;
function sculpt(){
  const xyz=[],site=[],index=[],rig=[],rgb=[],color=new Color();
  function put(x,y,z,hue,kind=0,u=x,v=y,n=z/.14,k=-1){
    const id=xyz.length/3;
    xyz.push(x,y,z);
    color.set(hue);rgb.push(color.r,color.g,color.b);
    site.push(u,v,n,kind);
    rig.push(k+1);
    return id;
  }
  function patch(a,b,c,d,reverse=false){
    if(reverse)index.push(a,d,c,c,b,a);else index.push(a,b,c,c,d,a);
  }
  function surface(cols,rows,point,reverse=false,cyclic=false){
    let prev;
    for(let j=0;j<=rows;j++){
      const row=[];
      for(let i=0;i<=cols;i++){
        row.push(i===cols&&cyclic?row[0]:point(i/cols,j/rows));
        if(i&&j)patch(prev[i-1],prev[i],row[i],row[i-1],reverse);
      }
      prev=row;
    }
  }
  const bounds=[-.548,-.262,.026,.306,.545];
  const rows=[
    [-1.452,.077,.048,-.022],[-1.36,.254,.108,-.026],[-1.21,.328,.141,-.031],
    [-1.04,.339,.166,-.04],[-.931,.329,.161,-.045],[-.832,.354,.162,-.05],
    [-.716,.407,.172,-.054],[-.617,.469,.184,-.056],[-.485,.52,.185,-.046],
    [-.337,.554,.179,-.018],[-.211,.555,.148,.001],[-.114,.56,.145,.012],
    [-.031,.556,.151,.011],[.04,.548,.143,0],[.084,.549,.13,0]
  ];
  const col=32,top=rows.length-1;
  const grid=rows.map(([y,w,h,offset],j)=>{
    const face=[],reverse=[];
    for(let i=0;i<=col;i++){
      const k=min(i>>3,3),a=PI*(i-k*8)/8;
      const u=.5-.5*cos(a),seed=(k+u)/2-1,x0=offset+w*seed;
      const split=smooth((j-top+3)/3);
      const x=x0+(bounds[k]+u*(bounds[k+1]-bounds[k])-x0)*split;
      const along=y+split*(profile[k][1]-.084-.041*cos(a)**2);
      const pad=bell((x+.303)/.174)*bell((y+.474)/.244);
      const ball=bell((x-.288)/.163)*bell((y+.48)/.31);
      const dry=bell((x+.025)/.224)*bell((y+.387)/.196);
      const body=sqrt(max(0,1-abs(seed)**3.2));
      const base=h*body*(1+.265*pad+.163*ball-.162*dry);
      const web=sin(a)*.81*profile[k][3];
      const z=base+(web-base)*(j===top?1:j===top-1?.32:0);
      const tendon=.017*bell((y+.18)/.43)*sin(a)**4;
      face.push(put(x,along,z,0xf8aa3e));
      reverse.push(i===0||i===col||(j===top&&i%8===0)?face[i]:put(x,along,-z*.84-tendon,0xe99731));
    }
    return [face,reverse];
  });
  for(let j=1;j<=top;j++){
    const [f,r]=grid[j],[p,q]=grid[j-1];
    for(let i=0;i<col;i++){
      if(i<4&&(j===8||j===9))continue;
      patch(p[i],p[i+1],f[i+1],f[i]);
      patch(q[i],q[i+1],r[i+1],r[i],true);
    }
  }
  for(let i=0;i<col;i++){
    const [f,r]=grid[0];
    patch(f[i],r[i],r[i+1],f[i+1]);
  }
  for(let k=0;k<5;k++){
    const thumb=k===4,start=k*8,[x0,y0,length,w]=profile[k];
    let prev=thumb?
      [...grid[7][0].slice(0,5),grid[8][0][4],...grid[9][0].slice(0,5).reverse(),
       ...grid[9][1].slice(1,5),grid[8][1][4],...grid[7][1].slice(1,5).reverse()]:
      [...grid[top][0].slice(start,start+9),...grid[top][1].slice(start+1,start+8).reverse()];
    const n=prev.length;
    function skin(t,r,sx,sz,offset=0,kind=1,u=sx,v=t,hue=0xf8aa3e){
      return put(x0+curl(t,k)+w*r*sx,y0+t*length,w*r*bend(t)*sz+offset,hue,kind,u,v,sz,k);
    }
    for(const [t,r] of pads){
      const row=[];
      for(let i=0;i<n;i++){
        const theta=TAU*i/n;
        row.push(r===0&&i?row[0]:skin(t,r,-cos(theta),sin(theta)));
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        patch(prev[i],prev[j],row[j],row[i]);
      }
      prev=row;
    }
    // Convex, inset backs of the fingertips. The cuticle and small crescent
    // share the very same hinge transform as the distal pad.
    surface(10,12,(u,v)=>{
      const x=2*u-1,t=(thumb?.742:.765)+v*(thumb?.223:.20)+.012*x*x*(1-2*v);
      const j=pads.findIndex(([a])=>a>=t);
      const [t0,r0]=pads[j-1],[t1,r1]=pads[j];
      const r=r0+(r1-r0)*(t-t0)/(t1-t0);
      const nx=x*(.64+.13*sin(v*PI))*(.69+.31*pow(sin(v*PI),.43));
      const arch=.0035+.009*(1-x*x)*sin(PI*v);
      return skin(t,r,nx,-sqrt(1-nx*nx),-arch,2,x,v,0xffda85);
    },true);
  }

  // Hammered cuff. Each annular course has its own profile, fluted
  // shoulders, a scalloped lip and a row of individually set jade drops.
  const courses=[
    [-1.266,.306,.146,0x8e471c],[-1.239,.356,.184,0xffdb84],[-1.219,.368,.192,0xe78921],
    [-1.201,.35,.184,0x863918],[-1.179,.373,.198,0xffd26c],[-1.163,.372,.196,0xa94c10],
    [-1.142,.363,.188,0xc6651a],[-1.077,.359,.19,0x913508],[-1.017,.372,.194,0xb05a14],
    [-.991,.391,.212,0xffd669],[-.974,.389,.209,0xd98a24],[-.957,.372,.194,0x883211],
    [-.942,.373,.199,0xffe3a6],[-.921,.352,.188,0xffbd47],[-.902,.318,.154,0x923912]
  ];
  surface(96,courses.length-1,(u,v)=>{
    const [y,w,h,hue]=courses[Math.round(v*(courses.length-1))],a=u*TAU;
    const flute=.015*bell((y+1.078)/.071)*cos(12*a),lip=.026*pow(v,6)*cos(12*a);
    return put(-.038+(w+flute)*cos(a),y+lip,(h+flute)*sin(a),hue,3,u,v,0);
  },true,true);
  for(let i=0;i<12;i++){
    const a=TAU*i/12,sa=sin(a),ca=cos(a);
    surface(12,7,(u,v)=>{
      const p=TAU*u,rad=sin(PI*v),dx=cos(p)*rad*.055,dy=cos(PI*v)*.077;
      const z=sin(p)*rad*.03;
      return put(-.038+(.375+z)*ca-dx*sa,-1.078+dy,(.208+z)*sa+dx*ca,
        abs(dy)>.055?0xfbd784:i%3?0xef9c2a:0x13988a,4,u,v,0);
    },true,true);
  }
  function relief(x,y){
    const j=rows.findIndex(([yy])=>yy>=y);
    function sample(row){
      const f=grid[row][0],i=f.findIndex(id=>xyz[id*3]>=x);
      const p=f[i-1]*3,q=f[i]*3;
      return xyz[p+2]+(xyz[q+2]-xyz[p+2])*(x-xyz[p])/(xyz[q]-xyz[p]);
    }
    const lo=sample(j-1),hi=sample(j);
    return lo+(hi-lo)*(y-rows[j-1][0])/(rows[j][0]-rows[j-1][0]);
  }
  function rosette(a,r,h,hue,kind,u,v){
    const x=.067+cos(a)*r,y=-.442+sin(a)*r;
    return put(x,y,relief(x,y)+h,hue,kind,u,v,1);
  }
  surface(72,5,(u,v)=>{
    const a=u*TAU;
    return rosette(a,.207+.028*v,.006+.015*sin(v*PI),v<.4?0x934213:0xffca50,3,u,v);
  },false,true);
  for(let i=0;i<16;i++){
    const outer=i<8,phi=i*PI/4+(outer?0:PI/8);
    surface(6,9,(u,v)=>{
      const x=2*u-1,r=(outer?.032:.017)+v*(outer?.174:.121);
      const w=(outer?.39:.43)*pow(sin(v*PI),.62)*(1.25-.6*v);
      const h=(outer?.012:.037)+.021*sin(v*PI)*(1-.53*abs(x))+.011*v**3;
      return rosette(phi+x*w,r,h,outer?0xe87d12:0xffc656,5,x,v);
    },true);
  }
  surface(24,7,(u,v)=>rosette(u*TAU,.042*v,.036+.061*sqrt(1-v*v),0xffda66,6,u,v),true,true);
  const geometry=new BufferGeometry();
  for(const [name,arr,n] of [['position',xyz,3],['site',site,4],['finger',rig,1],['pigment',rgb,3]])
    geometry.setAttribute(name,new Float32BufferAttribute(arr,n));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// Integrate the centre line of each finger through its three phalanges.
// Smooth hinges retain the thickness of the skin across the two joints.
const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 site;
attribute vec3 pigment;
attribute float finger;
uniform vec4 spec[5],joint[5];
varying vec3 vEye,vN,vGold;
varying vec4 vSite;
varying float vHeight;
mat2 rotation(float x){
  float c=cos(x),s=sin(x);
  return mat2(c,s,-s,c);
}
float hinge(float t){
  float x=max(0.,t+.044);
  return t>.044?t:x*x/.176;
}
void main(){
  vec3 p=position,n=normal;
  if(finger>.5){
    int i=int(finger-.5);
    vec4 f=spec[i],j=joint[i];
    float t=(p.y-f.y)/f.z;
    float a=hinge(t-.412),b=hinge(t-.692);
    float angle=j.y+(j.z-j.y)*smoothstep(.368,.456,t)
      +(j.w-j.z)*smoothstep(.648,.736,t);
    vec2 axis=rotation(j.y)*vec2(t-a,0.)+
      rotation(j.z)*vec2(a-b,0.)+rotation(j.w)*vec2(b,0.);
    p.yz=axis*f.z+rotation(angle)*vec2(0.,p.z);
    p.xy=rotation(-j.x)*vec2(p.x-f.x,p.y)+f.xy;
    n.yz=rotation(angle)*n.yz;
    n.xy=rotation(-j.x)*n.xy;
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  vEye=-view.xyz;
  vN=normalMatrix*n;
  vGold=pigment;
  vSite=site;
  vHeight=p.y;
  gl_Position=projectionMatrix*view;
  #include <logdepthbuf_vertex>
}
`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec4 state;
varying vec3 vEye,vN,vGold;
varying vec4 vSite;
varying float vHeight;
float line(float d,float width,float aa){
  return 1.-smoothstep(max(.0,width-aa),width+aa,abs(d));
}
void main(){
  float opacity=state.x*smoothstep(.19,.87,vEye.z);
  if(opacity<.012)discard;
  #include <logdepthbuf_fragment>
  vec3 V=normalize(vEye),N=normalize(vN);
  if(dot(N,V)<0.)N=-N;
  vec3 R=reflect(-V,N);
  float x=vSite.x,y=vSite.y,kind=vSite.w;
  float face=smoothstep(.0,.54,vSite.z);
  vec2 aa=max(fwidth(vSite.xy)*.74,vec2(.0001));
  vec3 tint=vGold;
  float groove=0.,emboss=0.;
  float flash=1.-smoothstep(.0,.38,abs(vHeight-state.y));
  float rough=.51;
  if(kind<.5){
    // The heart, head, life and bracelet creases are cut into the
    // interpolated surface. They cannot detach or show through the hand.
    float band=smoothstep(-.47,-.35,x)*(1.-smoothstep(.34,.47,x));
    float a=y+.099-.29*pow(abs(x-.063),2.);
    float b=y+.219+.377*x+.055*x*x;
    float c=x+.151+1.26*pow(abs(y+.517),2.);
    float d=y+.812-.43*x*x;
    groove=band*(line(a,.0056,aa.y)+line(b,.0061,aa.y));
    groove+=line(c,.007,aa.x)*smoothstep(-.76,-.63,y)*(1.-smoothstep(-.11,.03,y));
    groove+=band*line(d,.0065,aa.y);
    groove*=face;
    emboss=band*(line(a-.013,.0036,aa.y)+line(b-.013,.004,aa.y))*face;
    tint*=.94+.06*sin(17.*x+2.*sin(y*7.));
  }else if(kind<1.5){
    float t=y-.029*x*x;
    groove=face*(line(t-.403,.008,aa.y)+.64*line(t-.449,.005,aa.y)+line(t-.691,.008,aa.y));
    float oval=length(vec2(x,(y-.852)*7.8));
    float ridges=.5+.5*cos(61.*oval+.35*x);
    groove+=.27*ridges*face*(1.-smoothstep(.31,.68,oval))*
      (1.-smoothstep(.018,.081,max(aa.x,aa.y*7.8)));
    emboss=.54*face*(line(t-.416,.004,aa.y)+line(t-.704,.004,aa.y));
    tint*=1.-.14*abs(x);
  }else if(kind<2.5){
    rough=.12;
    groove=.62*line(y-.133+.095*x*x,.031,aa.y);
    emboss=.64*smoothstep(.86,.94,y)+.21*(1.-smoothstep(.0,.17,y));
    tint*=1.-.27*smoothstep(.79,1.,abs(x));
  }else if(kind<4.5){
    rough=.17;
  }else if(kind<5.5){
    rough=.25;
    groove=.64*smoothstep(.71,.96,abs(x));
    emboss=.41*line(x,.064,aa.x)+.18*line(abs(x)-.845,.06,aa.x);
  }else{
    rough=.13;
    emboss=.39+.54*state.w;
  }
  float edge=pow(max(0.,1.-abs(dot(V,N))),2.8);
  float rim=pow(max(0.,1.-abs(R.y-.41)*.81),9.);
  float key=max(0.,dot(N,normalize(vec3(-.61,.74,.43))));
  float glint=pow(max(0.,dot(R,normalize(vec3(-.52,.77,.41)))),mix(148.,26.,rough));
  float second=pow(max(0.,dot(R,normalize(vec3(.88,.21,.17)))),28.);
  vec3 metal=tint*(.37+.67*key+.14*max(0.,N.y)+.54*rim+.59*second);
  metal*=1.-.69*clamp(groove,0.,1.);
  metal+=vec3(1.,.72,.31)*(emboss+.45*edge+1.24*glint);
  metal+=vec3(1.,.42,.058)*(.082+.21*state.z+.42*flash*flash+.27*state.w*edge);
  gl_FragColor=vec4(metal,opacity);
  #include <colorspace_fragment>
}
`;

function forge(scene){
  common??=sculpt();owners++;
  const joints=profile.map(()=>new Vector4());
  const state=new Vector4();
  const material=new ShaderMaterial({
    uniforms:{joint:{value:joints},spec:{value:profile.map(p=>new Vector4(...p.slice(0,4)))},state:{value:state}},
    vertexShader,fragmentShader,transparent:true,side:DoubleSide,depthWrite:true,fog:false,toneMapped:false
  });
  material.forceSinglePass=true;
  const mesh=new Mesh(common,material);
  mesh.name='如来神掌 · 金身莲印';mesh.renderOrder=10;
  mesh.frustumCulled=false;mesh.visible=false;mesh.raycast=()=>{};
  mesh.matrixAutoUpdate=false;
  scene.add(mesh);
  function pose(u,after,opacity,origin,across,up,normal,size,depth,power){
    mesh.visible=true;
    mesh.matrix.makeBasis(across,up,normal);
    mesh.matrix.scale(scale.set(size,size,size*depth));
    mesh.matrix.setPosition(origin);mesh.matrixWorldNeedsUpdate=true;
    state.set(opacity,-1.42+3.32*smooth((u-.051)/.54),power,smooth((u-.172)/.36));
    for(let k=0;k<5;k++){
      const spec=profile[k],thumb=k===4;
      const open=smooth((u-.072-spec[5])/.354);
      const flex=1-open+.119*sin(PI*smooth((u-.49)/.412));
      const spread=spec[4]*(.34+.66*open)+(thumb?.065:-.017)*flex;
      const lift=.043*(1-smooth((u-.71)/.27));
      const recoil=after>0?-.134*sin(after*26)*exp(-after*13):0;
      joints[k].set(spread,flex*(thumb?.32:.217)+lift+recoil*.52,
        flex*(thumb?.46:.598)+lift*1.84+recoil,flex*(thumb?.633:.976)+lift*2.8+recoil*1.22);
    }
  }
  const scale=V();
  return {mesh,pose,dispose(){
    mesh.removeFromParent();material.dispose();
    if(!--owners){common.dispose();common=null}
  }};
}

export function goldenPalm({beam,ring,tint,glow,polar,add,camera,scene,models,right:screenX,up:screenY}){
  const copies=[];
  let active=0;
  models.push({
    id:'rulai',
    reset(){for(let i=0;i<active;i++)copies[i].mesh.visible=false;active=0},
    dispose(){for(const copy of copies)copy.dispose();copies.length=active=0},
    snapshot(){return active?{draws:active,triangles:common.index.count/3}:null}
  });
  const origin=V(),across=V(),up=V(),normal=V(),along=V(),side=V();
  const a=V(),b=V(),c=V(),d=V(),e=V(),f=V();
  const place=(out,x,y,z,size)=>out.copy(origin).addScaledVector(across,x*size)
    .addScaledVector(up,y*size).addScaledVector(normal,z*size);
  const view=V(),center=V();
  function flare(w,h,hue,alpha,shape){
    if(alpha<.001)return;
    a.copy(center).addScaledVector(screenX,-w).addScaledVector(screenY,-h);
    b.copy(center).addScaledVector(screenX,w).addScaledVector(screenY,-h);
    c.copy(center).addScaledVector(screenX,w).addScaledVector(screenY,h);
    d.copy(center).addScaledVector(screenX,-w).addScaledVector(screenY,h);
    glow.quad(a,b,c,d,hue,alpha,alpha,shape);
  }
  function aureole(u,size,opacity){
    // Put the warm falloff behind the depth-writing palm, leaving the
    // engravings readable. The brief catchlight belongs to the raised bud.
    view.subVectors(camera.position,origin).normalize();
    place(center,0,-.12,0,size).addScaledVector(view,-.57*size);
    flare(1.87*size,2.1*size,gold,opacity*.29,stroke.bloom);
    const flash=opacity*bell((u-.451)/.073)*max(0,view.dot(normal));
    if(flash<.001)return;
    place(center,.067,-.442,.263,size).addScaledVector(view,.016*size);
    flare(.29*size,.29*size,gold,.38*flash,stroke.bloom);
    flare(.52*size,.079*size,core,.91*flash,stroke.glint);
    flare(.041*size,.24*size,linen,.84*flash,stroke.glint);
  }
  function leadingVapour(u,turn,opacity,size){
    // Paired silk wakes trail the edges of the cuff. Their outer tips
    // arrive late as the heel rolls over and the palm descends.
    for(let i=0;i<4;i++){
      const s=i%2?1:-1,k=i>>1,phase=k*2.1;
      const fade=opacity*(.67-.24*k)*(1-smooth((u-.86)/.137));
      for(let j=0;j<=21;j++){
        const v=j/21,arc=sin(PI*v),theta=4.3*u-v*3.97+phase;
        const w=.016+.123*arc*arc;
        const x=s*(.36+arc*(.42+.263*k)+.079*sin(theta));
        const y=-1.042+2.275*v+.13*cos(theta)*arc,z=.066+.226*sin(theta);
        place(a,x,y,z,size);place(b,x+s*w,y-.06,z-.073,size);
        const h=turn*size*v*(.923+k*.28);
        a.y+=h;b.y+=h;
        a.addScaledVector(along,-size*v*.395);
        b.addScaledVector(along,-size*v*.395);
        if(j){
          glow.quad(c,d,b,a,k?amber:gold,.31*fade*arc,.19*fade*arc);
          beam(c,a,size*(.005+.009*arc),k?gold:light,fade*arc,.88*fade*arc);
        }
        c.copy(a);d.copy(b);
      }
    }
  }
  function impact(q,skill,after,interval,tail){
    const travel=saturate(after/interval),release=saturate((after-interval)/tail);
    const fade=1-smooth(release),hot=1-smooth(after/.185);
    const radius=skill.radius+(skill.ripple-skill.radius)*(1-(1-travel)**2);
    const press=1-(1-saturate(after/.132))**3;
    if(press<1){
      ring(q,.15+(skill.radius-.15)*press,.085+.166*hot,.094,core,.82*hot);
      ring(q,.13+skill.radius*press,.27+.45*hot,.083,gold,.37*hot,0,TAU,glow);
    }
    // Only the leading edge marks the outer strike. A second pulse lifts
    // the spent gold leaf and the pleated petals out of the inner seal.
    const secondary=sin(PI*sqrt(release))*fade;
    ring(q,radius,.047+.044*secondary,.058,light,fade*.85);
    ring(q,radius+.077,.36+.47*secondary,.064,gold,.34*fade,0,TAU,glow);
    // The floral boss leaves its own imprint inside the outer petals.
    // It is spent gold by the time the outer annulus deals damage.
    const mark=fade*smooth(after/.212);
    if(mark>.001){
      for(let i=0;i<8;i++){
        const angle=i*PI/4,r=radius*.165;
        polar(a,q,angle,.03,.067);
        polar(b,q,angle-.38,r*.53,.079);
        polar(c,q,angle,r,.074);
        polar(d,q,angle+.38,r*.53,.079);
        tint.quad(a,b,c,d,amber,.24*mark,.38*mark);
        beam(a,c,.027,gold,.67*mark,.04*mark,false);
        beam(b,c,.021,light,.12*mark,.58*mark,false);
        beam(d,c,.021,light,.12*mark,.58*mark,false);
      }
    }
    for(let i=0;i<16;i++){
      const odd=i%2,theta=TAU*i/16+.072*release;
      const open=smooth((after-.012*(i%3))/.222);
      const len=radius*(odd?.688:.954)*(.34+.66*open);
      const base=radius*(odd?.113:.161);
      const h=(.49+.49*odd)*open+(.64+.33*odd)*secondary;
      const width=(odd?.303:.213)*(.55+.45*open);
      const alpha=fade*(.32+.68*open);
      polar(a,q,theta,base,.066);c.copy(a);e.copy(a);
      for(let j=1;j<=9;j++){
        const v=j/9,r=base+(len-base)*v,fan=sin(PI*v);
        const angle=width*pow(fan,.78)*(1.32-.64*v);
        const y=.066+h*v*v*(1-.24*open)+.066*open*fan;
        polar(b,q,theta-angle,r,y);
        polar(d,q,theta+angle,r,y);
        polar(f,q,theta,r,y+fan*(.137+.092*odd+.088*secondary));
        tint.quad(a,b,f,e,odd?amber:gold,.46*alpha*(1-.34*v),.245*alpha);
        tint.quad(e,f,d,c,odd?gold:light,.195*alpha,.349*alpha);
        beam(a,b,.024+.011*open,odd?gold:light,.39*alpha,.89*alpha);
        beam(c,d,.019,light,.78*alpha,.42*alpha);
        beam(e,f,.016+.012*fan,linen,.33*alpha,.57*alpha,false);
        a.copy(b);c.copy(d);e.copy(f);
      }
    }
    // Two emission times. Each flake tumbles in the air with its own
    // drag and follows a gravity arc starting on the contact surface.
    for(let i=0;i<52;i++){
      const second=i>=30,age=after-(second?interval:0)-(i%4)*.008;
      const lifetime=(second?.36:.473)+.041*(i%7);
      if(age<0||age>=lifetime)continue;
      const v=age/lifetime,theta=2.399963*i+.092*v;
      const x=second?skill.ripple-.604:.452;
      const speed=second?.812+.13*(i%4):1.45+.379*(i%9);
      const r=x+speed*(1-(1-v)**2),y=.102+4.905*age*(lifetime-age);
      const spin=TAU*v*1.928+i*.919,w=(.046+.015*(i%4))*(1-v*.66);
      polar(a,q,theta,r,y);
      polar(b,q,theta-.33*w/r,r+w*.62,y+w*.78*cos(spin));
      polar(c,q,theta+.22*w/r,r+w*1.33,y+w*sin(spin));
      polar(d,q,theta+.51*w/r,r+w*.76,y-w*.49*cos(spin));
      tint.quad(a,b,c,d,i%3?gold:linen,fade*(1-v),fade);
      beam(a,c,.018,light,fade*.58,fade*(1-v));
    }
  }
  return function cast(skill,p,q,cue){
    const delay=cue?.delay??skill.delay;
    const last=cue?.pulses?.[1]?.delay??delay+skill.interval;
    const interval=last-delay,total=cue?.duration??last+.61;
    const tail=max(.001,total-last);
    const path=q.clone().sub(p).setY(0);
    if(path.lengthSq()<1e-6)path.z=-1;
    path.normalize();
    const distance=p.distanceTo(q),height=min(4.38,max(2.56,distance*.235));
    const peak=min(2.154,1.213+.085*distance);
    add(total,frame=>{
      const t=frame*total,u=saturate(t/delay),after=max(0,t-delay);
      const rise=smooth((u-.044)/.557),turn=smooth((u-.531)/.444);
      const dive=pow(saturate((u-.636)/.364),2.28);
      const press=smooth(after/.071),fade=1-smooth((after-.094)/.397);
      // Face the observer as the fingers unfurl, then roll the palm
      // DOWN. The fingers follow the heel into the mark on the ground.
      along.copy(path);side.set(-along.z,0,along.x);
      const pitch=.042-turn*(PI*.5+.042)+.057*turn*(1-press);
      const roll=-.172*(1-turn)*sin(PI*rise)+.064*sin(u*5.18)*(1-turn);
      up.copy(along).multiplyScalar(sin(pitch));up.y=cos(pitch);
      normal.copy(along).multiplyScalar(-cos(pitch));normal.y=sin(pitch);
      across.copy(side).multiplyScalar(cos(roll)).addScaledVector(up,sin(roll));
      up.multiplyScalar(cos(roll)).addScaledVector(side,-sin(roll));
      const approach=smooth((u+.006)/.781);
      origin.copy(p).lerp(q,.102+.898*approach);
      origin.y+=1.15*(1-approach)+height*rise*(1-dive);
      const cameraDistance=camera.position.distanceTo(origin);
      const projection=min(1,max(.39,cameraDistance/(peak*3.1)));
      const size=(.196+(peak-.196)*rise)*projection*(1+.034*sin(PI*press)+.016*press);
      const opacity=smooth(u/.106)*fade*(.43+.57*smooth((cameraDistance-.16)/1.29));
      const depth=1-.71*press+.08*sin(after*24)*exp(-after*10);
      origin.y+=.097+size*turn*(.215*depth+.043*(1-press));
      if(u<1){
        leadingVapour(u,turn,opacity,size);
        ring(q,skill.radius,.047,.049,gold,.63*rise);
        ring(q,skill.core,.031,.057,light,.63*rise);
      }
      if(opacity>.005){
        const copy=copies[active]??=forge(scene);active++;
        copy.pose(u,after,opacity,origin,across,up,normal,size,depth,turn*(1-press));
        if(u<1)aureole(u,size,opacity*(1-smooth((u-.72)/.28)));
      }
      if(u>=1)impact(q,skill,after,interval,tail);
    });
  };
}
