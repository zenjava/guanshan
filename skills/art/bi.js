import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  InstancedMesh, Matrix4, ShaderMaterial, Vector3, Vector4,
} from 'three';

const {sin,cos,sqrt,abs,min,max,PI,exp,atan2}=Math, tau=2*PI;
const V=()=>new Vector3(), color=hex=>new Color(hex);
const smooth=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
const ivory=color('#fff9cb'),citron=color('#ffcb5c'),water=color('#9dffd1');
const gold=0xffb543,shadow=0x863b11,lip=0xffed99,ivoryGold=0xffdc71;
const celadon=0x7dedb3,malachite=0x126556,ink=0x271916;

// One mirrored pair per casting. The body rides the blunt spine of the
// blade, arcs over the opposing blade and coils back round the finger bow.
// The cutting edge stays rigid throughout the swing.
function forge(){
  const pos=[],rgb=[],code=[],indices=[],swatches=new Map();
  function grid(nx,ny,point,hue,k=0){
    for(let j=0;j<=ny;j++){
      const v=j/ny;
      for(let i=0;i<=nx;i++){
        const u=i/nx,p=point(u,v),h=typeof hue==='number'?hue:hue(u,v);
        if(!swatches.has(h))swatches.set(h,color(h));
        const c=swatches.get(h),a=pos.length/3;
        pos.push(...p);rgb.push(c.r,c.g,c.b);code.push(k,u,v);
        if(i&&j)indices.push(a-nx-2,a-nx-1,a,a,a-1,a-nx-2);
      }
    }
  }
  function oval([x,y,z],[w,h,d],hue,k=0,yaw=0,roll=0,n=14,m=9){
    grid(n,m,(u,v)=>{
      const a=tau*u,b=PI*v,q=w*sin(b)*cos(a),r=h*cos(b),depth=d*sin(b)*sin(a);
      const t=q*cos(roll)-r*sin(roll);
      return [x+t*cos(yaw)+depth*sin(yaw), y+q*sin(roll)+r*cos(roll), z+depth*cos(yaw)-t*sin(yaw)];
    },hue,k);
  }
  function wire(path,radii,hue,k=0,steps=14,sides=7){
    const curve=new CatmullRomCurve3(path.map(p=>V().fromArray(p)));
    const pt=V(),tan=V(),x=V(),y=V();
    let r;
    grid(sides,steps,(u,v)=>{
      if(u===0){
        curve.getPoint(v,pt);curve.getTangent(v,tan);
        if(v===0)x.set(0,1,0);
        if(abs(x.dot(tan))>.996)x.set(1,0,0);
        y.crossVectors(tan,x).normalize();x.crossVectors(y,tan).normalize();
        const f=v*(radii.length-1),i=min(radii.length-2,Math.floor(f));
        r=radii[i]+(f-i)*(radii[i+1]-radii[i]);
      }
      const a=cos(tau*u)*r,b=sin(tau*u)*r;
      return [pt.x+x.x*a+y.x*b,pt.y+x.y*a+y.y*b,pt.z+x.z*a+y.z*b];
    },hue,k);
  }
  // Ground facets of the sabre. Separate bevels keep the cutting line
  // bright when the seam turns away from the main light.
  const facets=[
    [-1,0,0xfffadd],[-.84,.39,0xffdb70],[-.74,.47,0xf0fff3],
    [-.23,.82,0xa1eac8],[.07,1,0x267e6e],[.15,1.1,0xffeb9d],
    [.33,1,0xb87620],[.86,.54,0xffc34f],[1,0,shadow]
  ];
  for(const side of [-1,1]){
    grid(facets.length-1,32,(u,v)=>{
      const [w,h]=facets[Math.round(u*(facets.length-1))];
      const z=-1.34+v*4.19,width=.027+.28*sin(PI*v)**.64;
      return [.048+.092*sin(v*PI)+w*width-.155*v**6,side*h*width*.164,z];
    },u=>facets[Math.round(u*(facets.length-1))][2],1);
  }
  const hoop=(a,r,h)=>[.17+sin(a)*(.505+r),h,-1.835+cos(a)*(.709+r)];
  for(const [radius,thick,hue] of [[0,.092,gold],[-.075,.041,lip],[.081,.033,malachite]]){
    grid(9,42,(u,v)=>hoop(v*tau,radius+cos(u*tau)*thick,sin(u*tau)*thick),hue,1);
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12;
    oval(hoop(a,0,.074),[.048,.041,.048],i%3?ivoryGold:celadon,1,0,0,7,5);
  }
  // Tapered skin, individually crowned overlapping scales, dorsal crest.
  function surface(t,a,relief=0){
    const t0=min(1,max(0,t)),turn=PI*t0;
    const z=-2.65+4.71*t;
    const r=(.006+.181*smooth(t0*2.35))*(.74+.26*t0);
    // The tail follows the outer bow so the two open handles remain
    // legible from above as the bodies sweep back over the fastener.
    const bow=smooth((z+2.65)/.59)*(1-smooth((z+1.59)/.53));
    const x=.15+.225*sin(turn*2.1+.3)*sin(turn)+.348*bow;
    const y=.235+.149*sin(3*turn+.28)*sin(turn);
    return [x+sin(a)*(r+relief),y+cos(a)*(.9*r+relief),z];
  }
  grid(22,66,(u,v)=>surface(v,u*tau),u=>cos(tau*u)<-.54?ivoryGold:shadow,2);
  const arc=tau/11;
  for(let row=0;row<28;row++){
    const pitch=1/30,base=1-row*pitch,offset=(row%2)*.5;
    for(let j=-4;j<=3;j++){
      const angle=arc*(j+offset);
      grid(4,3,(u,v)=>{
        const x=2*u-1,t=base-pitch*v*(1.4-.52*x*x);
        const rise=.005+.012*(1-x*x)*sin(v*PI)+.012*v;
        return surface(t,angle+arc*x*(.4+.18*sqrt(v)),rise*smooth(t*3));
      },(u,v)=>v>.96?lip:u===0||u===1?0x99460e:
        j===0&&row%3?celadon:(j+row)%3?0xe7981e:gold,3);
    }
    if(row%2===0&&row>1){
      const [x,y,z]=surface(base,0),size=.4+.6*base;
      wire([[x,y,z],[x,y+.104*size,z-.07],[x,y+.148*size,z-.222]],
        [.047*size,.034*size,.001],(u,v)=>v>.65?lip:malachite,2,6,6);
    }
  }
  // The broad forehead tapers through a narrow nasal bridge into two
  // flared alae. A separate jaw closes under the fangs on contact.
  const face=(x,y,z)=>[.15+x,.235+y,2.06+z];
  const shell=[
    [-.24,.07,.07,-.08],[-.185,.188,.177,-.145],[-.09,.241,.23,-.18],
    [.018,.256,.248,-.156],[.108,.232,.208,-.112],[.201,.161,.125,-.09],
    [.308,.133,.065,-.085],[.386,.157,.086,-.086],[.456,.124,.068,-.085],
    [.497,.025,.006,-.04],
  ];
  grid(32,shell.length-1,(u,v)=>{
    const [z,w,top,bottom]=shell[Math.round(v*(shell.length-1))];
    return face(w*sin(tau*u),(top+bottom)*.5+(top-bottom)*.5*cos(tau*u),z);
  },(u,v)=>cos(tau*u)<-.72?shadow:v<.46?gold:0xf6ad39,4);
  oval(face(0,-.111,.194),[.171,.067,.244],0x551c16,4);
  oval(face(0,-.124,.227),[.157,.055,.242],ivoryGold,5);
  oval(face(0,-.084,.286),[.108,.018,.159],0xb95732,5);
  for(const sign of [-1,1]){
    const f=(x,y,z)=>face(sign*x,y,z);
    // Branched antlers, fluted eyebrows, layered cheek fins.
    wire([f(.116,.125,-.04),f(.184,.293,-.142),f(.182,.375,-.28),f(.247,.531,-.421)],
      [.076,.06,.038,.001],(u,v)=>v<.3?gold:lip,4,15,9);
    wire([f(.18,.32,-.198),f(.248,.371,-.207),f(.279,.463,-.232)],
      [.035,.022,.001],ivoryGold,4,8,7);
    for(let j=0;j<3;j++){
      const lift=.143-j*.109;
      wire([f(.17,lift-.03,.059),f(.292,lift,-.085),f(.338,lift+.052,-.193),f(.36,lift+.098-j*.077,-.492)],
        [.04,.066,.041,.001],(u,v)=>v>.8?lip:j===1?malachite:gold,6,12,7);
    }
    wire([f(.072,.105,.24),f(.174,.165,.151),f(.255,.163,.006),f(.318,.239,-.183)],
      [.006,.047,.039,.001],(u,v)=>v>.62?ivoryGold:gold,4,12,8);
    const orbit=f(.192,.079,.144);
    oval(orbit,[.111,.079,.047],ink,4,sign*.8,sign*.218);
    // Parametric almond. The iris is evaluated on its own corneal surface.
    grid(24,14,(u,v)=>{
      const dx=2*u-1,dy=(2*v-1)*sqrt(max(0,1-dx*dx));
      const x=dx*.097,y=dy*.061+.018*dx,h=.049+.021*(1-dx*dx-dy*dy);
      return [orbit[0]+sign*(.6967*x+.7174*h),orbit[1]+y,orbit[2]+.6967*h-.7174*x];
    },0xffda69,7);
    oval(f(.079,.053,.402),[.061,.046,.068],lip,4,sign*.37);
    oval(f(.083,.077,.444),[.039,.03,.019],0x361601,8,sign*.41);
    wire([f(.101,-.058,.38),f(.11,-.101,.394),f(.121,-.151,.37)],
      [.023,.016,.002],0xfff5cd,4,7,7);
    for(let n=0;n<2;n++){
      wire([f(.09,-.036,.401),f(.234,-.047,.41),f(.39,.006-n*.161,.317),
        f(.482,.046-n*.183,.096),f(.503,-.059-n*.229,-.165),f(.619,.109-n*.229,-.522)],
        [.014,.017,.011,.009,.006,.001],n===0?lip:celadon,6,24,6);
    }
  }
  const g=new BufferGeometry();
  for(const [id,array] of [['position',pos],['pigment',rgb],['feature',code]])
    g.setAttribute(id,new Float32BufferAttribute(array,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// clock = time, signed seconds since impact, opacity, bite. All articulation
// is analytical so scrubbing a cut never changes the pose of a whisker.
const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 pigment;
attribute vec3 feature;
uniform vec4 clock;
varying vec3 metal, motif, N, eye;
varying vec2 expression;
varying float alpha;
void main(){
  float s=gl_InstanceID==0?-1.:1.;
  float t=clock.x,after=clock.y;
  float dt=after+.009*s;
  float lid=smoothstep(-.062,-.014,dt)*(1.-smoothstep(.006,.082,dt));
  float inhale=.5+.5*cos(14.*after+1.64);
  expression=vec2(lid,1.09-.53*clock.w+.06*inhale);
  vec3 p=position,n=normal;
  float k=feature.x;
  if(k>1.5){
    float neck=min(p.z,2.06);
    float trail=(2.06-neck)*.195;
    float slip=13.*t-7.2*trail+.46*s;
    float dip=.078*sin(slip)+.072*(1.-clock.w);
    float sway=.078*cos(slip*.89);
    // One creature vaults the other on the far side of the gemstone.
    float vault=(.2+.212*s)*exp(-1.08*neck*neck);
    p.y+=.19+vault+dip;
    p.x+=sway;
    if(k<3.5){
      n.z-=(n.y*(-2.16*neck*vault+.109*cos(slip))-n.x*.098*sin(.89*slip));
    }else{
      if(abs(k-5.)<.5) p.y-=max(0.,p.z-2.1)*(.085+.14*(1.-clock.w));
      if(abs(k-6.)<.5){
        float w=feature.z*feature.z;
        p.xy+=w*vec2(.053*cos(18.*t-4.*w),.102*sin(15.*t-4.*w+.7*s));
        p.x+=.093*w*clock.w;
      }
      if(k>7.5){
        p.y+=.015*(inhale-.51)*cos(3.14159*feature.z);
      }
      // Heads look into the closing wedge, then turn slightly outward.
      float yaw=-.23-.36*clock.w+.16*smoothstep(0.,.21,after);
      mat2 turn=mat2(cos(yaw),-sin(yaw),sin(yaw),cos(yaw));
      vec2 base=vec2(.15+sway,2.06);
      p.xz=turn*(p.xz-base)+base;
      n.xz=turn*n.xz;
    }
  }
  p.x*=s;
  n.x*=s;
  vec4 view=modelViewMatrix*instanceMatrix*vec4(p,1.);
  N=normalMatrix*mat3(instanceMatrix)*n;
  eye=-view.xyz;motif=feature;
  metal=pigment;
  if(s<0.&&abs(k-3.)<.5)metal=mix(metal,vec3(.005,.253,.174),.39);
  if(k<1.5&&p.z<-.6)metal*=vec3(1.,.86,.78);
  alpha=clock.z*smoothstep(.25,1.12,-view.z);
  gl_Position=projectionMatrix*view;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec4 clock;
varying vec3 metal, motif, N, eye;
varying vec2 expression;
varying float alpha;
void main(){
  if(alpha<.012)discard;
  #include <logdepthbuf_fragment>
  vec3 v=normalize(eye);
  vec3 n=normalize(N);
  if(dot(n,v)<0.) n=-n;
  float d=clamp(dot(n,v),0.,1.);
  vec3 refl=reflect(-v,n);
  float rim=pow(1.-d,2.6);
  float gloss=pow(max(0.,dot(refl,normalize(vec3(-.42,.76,.62)))),45.);
  float sky=pow(max(0.,1.-abs(.47-refl.y)),8.);
  float fill=max(0.,dot(n,vec3(-.33,.84,.37)));
  vec3 c=metal*(.47+.68*fill+.62*sky)+sqrt(metal)*(.74*rim+1.7*gloss+.087+.16*clock.w);
  float k=motif.x;
  if(k<1.5){
    float sweep=motif.z-.62-2.7*clock.y;
    c+=vec3(1.,.92,.53)*exp(-62.*sweep*sweep)*.69;
  }else if(abs(k-3.)<.5){
    float x=2.*motif.y-1.;
    float engraving=cos(18.*x+4.*motif.z)*(1.-smoothstep(.025,.25,fwidth(x)));
    c*=.84+.084*engraving+.22*motif.z;
    c+=vec3(.37,.21,.039)*smoothstep(.79,1.,motif.z);
  }else if(abs(k-7.)<.5){
    float x=2.*motif.y-1.,h=2.*motif.z-1.;
    vec2 uv=vec2(1.41*x+.17+.10*clock.w,h*sqrt(max(0.,1.-x*x)));
    float r=length(uv);
    float a=atan(uv.y,uv.x+.0001);
    float iris=.42+.21*sin(31.*a+2.*r)+.22*cos(13.*a-5.*r);
    float w=clamp(fwidth(r),.022,.19);
    vec3 lens=mix(vec3(1.,.48,.024)*(1.+iris-.33*uv.y),vec3(.053,.016,.008),smoothstep(.79-w,.89+w,r));
    float pupil=length(vec2(uv.x/(.285*expression.y),uv.y/.765));
    lens=mix(vec3(.003,.002,.009),lens,smoothstep(.96-w,1.+w,pupil));
    lens+=vec3(2.,1.87,1.52)*(1.-smoothstep(.091,.164,length(uv-vec2(-.144,.28))));
    lens+=vec3(1.31,1.,.67)*(1.-smoothstep(.019,.076,length(uv-vec2(.12,.18))));
    float edge=abs(h+.28*expression.x)-(1.-expression.x);
    c=mix(lens,c*.75,smoothstep(-.026,.05,edge));
    c*=.27+.73*smoothstep(0.,.093,abs(edge));
  }
  gl_FragColor=vec4(c,alpha);
  #include <colorspace_fragment>
}`;

function pair(scene,geometry){
  const clock=new Vector4();
  const mat=new ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{clock:{value:clock}},transparent:true,
    side:DoubleSide,depthWrite:true,toneMapped:false,fog:false
  });
  mat.forceSinglePass=true;
  const mesh=new InstancedMesh(geometry,mat,2);
  mesh.frustumCulled=false;mesh.visible=false;
  mesh.name='金蛟剪 · 双蛟';mesh.renderOrder=10;mesh.raycast=()=>{};
  scene.add(mesh);
  return {mesh,clock};
}

export default function bi({add,beam,ring,polar,tint,glow,right,up,scene,models}){
  let active=0,geometry;
  const copies=[],matrix=new Matrix4(),stretch=V();
  const a=V(),b=V(),p=V(),q=V(),c=V(),d=V(),hinge=V();
  models.push({
    id:'bi',
    reset(){while(active)copies[--active].mesh.visible=false},
    dispose(){
      for(const {mesh} of copies){
        mesh.removeFromParent();mesh.material.dispose();mesh.dispose();
      }
      geometry?.dispose();geometry=null;
      copies.length=active=0;
    }
  });
  function glowAt(center,w,h,alpha,hue){
    a.copy(center).addScaledVector(right,-w).addScaledVector(up,-h);
    b.copy(center).addScaledVector(right,w).addScaledVector(up,-h);
    c.copy(center).addScaledVector(right,w).addScaledVector(up,h);
    d.copy(center).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(a,b,c,d,hue,alpha,alpha,3);
  }
  // A faceted jade rivet joins the two blades. Stepped settings above and
  // below the blades keep the crossing unambiguous even at eye level.
  function rivet(at,alpha,t){
    for(let i=0;i<20;i++){
      const u=i*tau/20+t,v=u+tau/20;
      polar(a,at,u,.218,-.116);polar(b,at,v,.218,-.116);
      polar(c,at,v,.218,.094);polar(d,at,u,.218,.094);
      tint.quad(a,b,c,d,i%2?citron:ivory,alpha);
      polar(p,at,u,.12,.186);polar(q,at,v,.12,.186);
      tint.gouraud(d,c,q,p,citron,citron,ivory,water,alpha);
      polar(a,at,0,0,.216);
      tint.gouraud(p,q,a,a,water,water,ivory,ivory,alpha);
    }
  }
  return function cast(skill,from,to,cue,zones){
    geometry??=forge();
    const facing=atan2(to.x-from.x,to.z-from.z);
    const arms=[-1,1].map((s,i)=>{
      const line=zones?.[i];
      const rad=line?atan2(line.end.x-line.origin.x,line.end.z-line.origin.z):facing+.57*s;
      const center=line?V().lerpVectors(line.origin,line.end,.5):to.clone();
      return {rad:rad+PI,center,s,r:line?line.length*.5:skill.radius};
    });
    add(cue.duration,()=>{
      const t=cue.age,dt=t-cue.delay,u=cue.travel;
      const alpha=smooth(t/.062)*cue.fade;
      if(alpha<.01)return;
      const frame=copies[active]??=pair(scene,geometry);active++;
      const {mesh,clock}=frame;
      const bite=smooth((dt+.162)/.155)*(1-smooth((dt-.012)/.19));
      const after=max(0,dt);
      // Accelerate into the exact contact angle. A damped return catches
      // just past the pivot without a second contact or another damage cue.
      const spread=dt<0?.782*(1-u*u*u)+.095*(1-cue.charge):
        -.111*sin(36*after)*exp(-16*after)+.18*smooth(after/.54);
      const height=1.02+.37*(1-u*u)+.26*(1-cue.charge)+.68*smooth(after/.66);
      clock.set(t,dt,alpha,bite);
      mesh.visible=true;
      for(let i=0;i<2;i++){
        const {center,s,r,rad}=arms[i],yaw=rad+s*spread;
        matrix.makeRotationY(yaw).scale(stretch.set(1,1,r/2.85));
        matrix.setPosition(center.x,center.y+height+s*.047,center.z);
        mesh.setMatrixAt(i,matrix);
        const life=alpha*(.14+.51*bite);
        // A tapering silk wake samples prior angular positions rather than
        // stretching a flat fan across the danger zone.
        for(let j=0;j<10;j++){
          const f=j/10,g=(j+1)/10;
          const swing=s*(.042+.3*bite);
          const h=height+s*.047;
          polar(a,center,yaw+f*swing,r*(1-.4*f),h+.083*f);
          polar(b,center,yaw+g*swing,r*(1-.4*g),h+.083*g);
          polar(c,center,yaw+g*swing,r*(.67-.15*g),h+.083*g);
          polar(d,center,yaw+f*swing,r*(.67-.15*f),h+.083*f);
          glow.quad(a,b,c,d,s===1?citron:water,.46*life*(1-f),.46*life*(1-g),2);
          beam(a,b,.034,ivory,life*(1-f),life*(1-g));
        }
        if(dt>=0){
          const fade=alpha*exp(-6*dt);
          polar(p,center,rad,r,.078);polar(q,center,rad,-r,.078);
          beam(p,q,.11,s===1?citron:water,.83*fade);
          for(let j=0;j<20;j++){
            const life=dt-(j%5)*.013;
            if(life<=0)continue;
            const side=j%2?1:-1,angle=rad+.19*sin(j*8.15);
            const speed=side*(.7+.24*(j%7))*r;
            const vy=1.4+1.13*sin(6.14*j+1.51);
            const previous=max(0,life-.041);
            const y=height+life*(vy-4.905*life);
            if(y<.06||abs(speed*life)>r)continue;
            polar(p,center,angle,speed*life,y);
            polar(q,center,angle,speed*previous,height+previous*(vy-4.905*previous));
            beam(p,q,.027,j%3===0?water:ivory,fade,0);
          }
        }
      }
      mesh.instanceMatrix.needsUpdate=true;
      hinge.copy(arms[0].center);hinge.y+=height;
      rivet(hinge,alpha,t);
      glowAt(hinge,.54+.59*bite,.43+.58*bite,alpha*(.38+.38*bite),water);
      glowAt(hinge,1.44,.075,cue.impact,ivory);
      if(!zones?.length){
        const strength=alpha*(.28+.55*bite);
        // Inner gold crescents delimit the stronger bite of this book.
        // The NPC has line-shaped zones instead and never sees this decal.
        for(let i=0;i<2;i++){
          const start=facing+i*PI;
          ring(to,skill.core,.048,.051,citron,strength,start-.93,.86+1.27*bite);
          ring(to,skill.radius,.033,.046,water,strength,start-.99,.8+1.13*bite);
        }
      }
    });
  };
}
