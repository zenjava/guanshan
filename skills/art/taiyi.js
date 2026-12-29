import {Color, DataTexture, DoubleSide, Float32BufferAttribute, FloatType, InstancedBufferGeometry,
  Mesh, NearestFilter, RGBAFormat, ShaderMaterial, Vector3, Vector4} from 'three';

const {sin,cos,max,min,PI,sqrt,pow,abs}=Math, tau=2*PI, steps=36;
const V=()=>new Vector3(), C=h=>new Color(h);
const ivory=C('#fff3ad'), gold=C('#ffbd3f'), saffron=C('#ff781a'), ruby=C('#ea3618');
const sat=t=>max(0,min(1,t)), ease=t=>(t=sat(t),t*t*(3-2*t));

// One miniature fire wyrm in bind pose. +Z points through the nose. The
// profile continues through the cheeks, muzzle and jaw, with a separate
// joint below the ear. The taper on the filaments doubles as a wind weight.
function sculpt(){
  const mesh=new InstancedBufferGeometry(),xyz=[],rgb=[],rig=[],faces=[],tone=C(0);
  const gold=0xffbb42,bronze=0xa03a14,red=0xd64a17,bone=0xffebaa,black=0x230d14;
  function surface(n,m,fn){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const idx=xyz.length/3;
      const [x,y,z,c,kind=0,lift=0,frame=0]=fn(i*tau/n,j/m,j);
      xyz.push(x,y,z);tone.setHex(c);rgb.push(tone.r,tone.g,tone.b);
      rig.push(frame,kind,lift);
      if(i&&j)faces.push(idx-n-2,idx-n-1,idx-1,idx-n-1,idx,idx-1);
    }
  }
  function cord(points,color,n=6,kind=0){
    const normal=V(),binormal=V(),p=V(),tangent=V(),prev=V(),next=V();
    surface(n,points.length-1,(a,t,j)=>{
      const [x,y,z,r]=points[j];
      if(a===0){
        prev.fromArray(points[max(j-1,0)]);next.fromArray(points[min(j+1,points.length-1)]);
        tangent.subVectors(next,prev).normalize();
        if(!j)normal.set(1,0,0);
        if(abs(tangent.dot(normal))>.98)normal.set(0,1,0);
        binormal.crossVectors(tangent,normal).normalize();
        normal.crossVectors(binormal,tangent).normalize();
      }
      p.set(x,y,z).addScaledVector(normal,r*cos(a)).addScaledVector(binormal,r*sin(a));
      return [p.x,p.y,p.z,typeof color==='number'?color:color[j],kind,t*t];
    });
  }
  // z, half width, upper and lower contour
  const skull=[[-.39,.038,.10,-.11],[-.25,.33,.32,-.23],[-.06,.41,.39,-.25],
    [.13,.443,.356,-.24],[.27,.386,.297,-.177],[.4,.277,.18,-.12],
    [.54,.223,.096,-.11],[.713,.269,.139,-.104],[.8,.191,.111,-.089],[.85,.008,.028,-.022]];
  const jaw=[[-.095,.052,-.124,-.209],[.09,.296,-.125,-.287],[.31,.285,-.154,-.337],
    [.57,.213,-.199,-.363],[.713,.164,-.209,-.34],[.783,.015,-.237,-.268]];
  function profile(rows,hinged){
    surface(18,rows.length-1,(a,t,j)=>{
      const [z,w,top,bottom]=rows[j];
      const y=cos(a);
      const shade=hinged?(y>.36?0x541020:gold):y<-.57?bronze:y>.32?gold:0xee7421;
      return [w*sin(a),bottom+(top-bottom)*(.5+.5*y),z,shade,hinged?1:0];
    });
  }
  profile(skull,false);profile(jaw,true);
  cord([[0,.33,-.17,.065],[0,.51,-.37,.151],[.035,.61,-.66,.082],[0,.742,-.89,.002]],
    [red,gold,0xff7815,bone],8,2);
  for(const s of [-1,1]){
    const sweep=(path,tones,n,k)=>cord(path.map(([x,y,z,r])=>[s*x,y,z,r]),tones,n,k);
    sweep([[.223,.231,.035,.103],[.307,.438,-.019,.085],[.329,.534,-.155,.064],
      [.405,.668,-.328,.044],[.394,.79,-.399,.003]],[bronze,gold,0xe57419,gold,bone],8);
    sweep([[.333,.529,-.16,.052],[.281,.707,-.133,.029],[.303,.795,-.139,.001]],[bronze,gold,bone]);
    // Flared cheek fins and two thin, springy barbels.
    for(let j=0;j<3;j++){
      const k=j*.18;
      sweep([[.318,.184-k,.14,.067],[.471,.205-k,-.055,.141-j*.02],
        [.585,.31-k*1.25,-.295,.077],[.571,.342-k*1.4,-.55,.04],
        [.652,.475-k*1.57,-.72,.001]],[bronze,0xf97312,red,0xf55513,gold],7,2);
    }
    sweep([[.147,.001,.667,.036],[.354,.038,.627,.031],[.523,.106,.551,.022],
      [.801,.048,.22,.015],[.932,-.111,-.15,.012],[1.084,-.064,-.343,.009],
      [1.117,.071,-.373,.001]],bone,5,2);
    // Recessed socket, amber iris, dark slit and a reflected point light.
    function lens(cx,cy,w,h,d,color,k){
      surface(12,6,(a,v)=>{
        const t=v*PI,x=cx+w*sin(t)*cos(a),z=d+.028*cos(t);
        return [s*(.347+.768*x+.64*z),.127+cy+h*sin(t)*sin(a)+.22*x,.312-.64*x+.768*z,color,k];
      });
    }
    lens(0,0,.146,.092,.002,black,3);
    lens(-.006,0,.106,.064,.022,0xffd64b,4);
    lens(-.028,0,.026,.062,.037,black,3);
    lens(-.028+s*.024,.026,.017,.016,.051,0xffffea,4);
    sweep([[.107,.172,.481,.03],[.26,.209,.439,.058],[.365,.246,.337,.066],
      [.423,.307,.159,.046],[.547,.432,-.014,.001]],[bronze,0xe27412,gold,bone,gold],7);
    sweep([[.111,.074,.724,.064],[.142,.11,.761,.062],[.166,.121,.781,.046],
      [.143,.093,.758,.029]],[red,gold,bronze,black],9);
    sweep([[.341,-.136,.31,.021],[.255,-.102,.484,.033],[.251,-.097,.686,.022],
      [.157,-.069,.778,.025],[.002,-.057,.832,.021]],gold);
    for(const z of [.503,.69]){
      sweep([[.17,-.067,z,.036],[.171,-.13,z,.032],[.145,-.21,z-.028,.002]],bone,5);
    }
    sweep([[.156,-.232,.703,.027],[.153,-.186,.718,.022],[.142,-.145,.723,.002]],bone,5,1);
  }
  // Keep the silhouettes round. The fragment shader reveals scalloped
  // repousse scales up close and filters them away below one pixel.
  surface(17,steps,(a,t,j)=>[sin(a),.93*cos(a),-j*.62,cos(a)<-.61?gold:red,5,0,j]);
  for(let j=2;j<steps-2;j+=2){
    surface(6,2,(a,t,k)=>{
      const r=(1-t)*.27;
      return [r*sin(a),.74+1.19*t+r*cos(a),-(j+k)*.62,[bronze,gold,bone][k],6,t,j+k];
    });
  }
  mesh.setIndex(faces);
  for(const [k,a] of Object.entries({position:xyz,tone:rgb,rig}))mesh.setAttribute(k,new Float32BufferAttribute(a,3));
  mesh.computeVertexNormals();
  mesh.instanceCount=9;
  return mesh;
}

const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 tone;
attribute vec3 rig;
uniform sampler2D path;
uniform vec4 sceneTime;
varying vec3 N,V;
varying vec4 lacquer;
varying vec4 scaleUV;
void main(){
  int slot=gl_InstanceID*37+int(rig.x);
  vec4 root=texelFetch(path,ivec2(0,slot),0);
  vec4 tangent=texelFetch(path,ivec2(1,slot),0);
  vec4 side=texelFetch(path,ivec2(2,slot),0);
  mat3 frame=mat3(side.xyz,cross(tangent.xyz,side.xyz),tangent.xyz);
  vec3 p=position,n=normal;
  float kind=rig.y;
  float bite=tangent.w;
  float t=sceneTime.x;
  float skin=0.,heat=0.;
  if(kind>4.5){
    p.z=0.;p*=root.w;
    if(kind<5.5){skin=1.;n=vec3(position.xy,0.);}
    else heat=.18+.48*rig.z;
  }else{
    if(kind>.5&&kind<1.5){
      float phi=.028+.24*bite;
      mat2 m=mat2(cos(phi),sin(phi),-sin(phi),cos(phi));
      vec2 hinge=vec2(-.157,.083);
      p.yz=hinge+m*(p.yz-hinge);
      n.yz=m*n.yz;
    }
    if(kind>1.5&&kind<2.5){
      p.xy+=rig.z*vec2(.095*sin(12.*t-4.*rig.z+float(gl_InstanceID)),.129*sin(17.*t-4.1*rig.z));
      heat=.24*rig.z;
    }
    if(kind>3.5)heat=.54+.42*bite;
    p*=sceneTime.y;
  }
  vec4 mv=modelViewMatrix*vec4(root.xyz+frame*p,1.);
  N=normalMatrix*(frame*n);
  V=-mv.xyz;
  scaleUV=vec4(position.xy,rig.x,skin);
  lacquer=vec4(tone+vec3(1.,.323,.062)*heat,side.w*smoothstep(.38,1.3,-mv.z));
  gl_Position=projectionMatrix*mv;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 N,V;
varying vec4 lacquer;
varying vec4 scaleUV;
void main(){
  if(lacquer.a<.015)discard;
  #include <logdepthbuf_fragment>
  vec3 n=normalize(N),eye=normalize(V);
  if(dot(n,eye)<0.)n=-n;
  vec3 base=lacquer.rgb;
  if(scaleUV.w>.5){
    float a=atan(scaleUV.x,scaleUV.y)*1.59155;
    float f=1.-smoothstep(.27,.89,fwidth(scaleUV.z)+fwidth(a));
    if(scaleUV.y<-.60){
      float h=fract(scaleUV.z*.74+.126*scaleUV.x*scaleUV.x);
      base*=1.-f*.52*smoothstep(.76,1.,h);
    }else{
      float t=scaleUV.z*.66;
      float x=fract(a+.5*floor(t))-.5;
      float y=fract(t);
      float d=y+.91*x*x;
      if(d>1.){x=fract(x+1.)-.5;d=y-1.+.91*x*x;}
      base*=1.-f*(.38*smoothstep(.84,.99,d)+.29*abs(x));
      base+=vec3(.72,.36,.034)*f*smoothstep(.63,.93,d);
    }
  }
  float edge=pow(1.-clamp(dot(n,eye),0.,1.),2.1);
  float lit=max(0.,dot(n,vec3(-.37,.72,.57)));
  float glint=pow(max(0.,dot(reflect(-eye,n),vec3(-.49,.67,.555))),22.);
  vec3 c=base*(.50+.81*lit)+vec3(1.,.393,.071)*(.59*edge+.75*glint)*min(1.,base.r*2.);
  gl_FragColor=vec4(c,lacquer.a);
  #include <colorspace_fragment>
}`;

function furnace(scene,geometry){
  const pixels=new Float32Array(3*(steps+1)*9*4);
  const path=new DataTexture(pixels,3,(steps+1)*9,RGBAFormat,FloatType);
  path.minFilter=path.magFilter=NearestFilter;
  const sceneTime=new Vector4();
  const material=new ShaderMaterial({vertexShader,fragmentShader,uniforms:{path:{value:path},sceneTime:{value:sceneTime}},
    transparent:true,depthWrite:true,side:DoubleSide,toneMapped:false,fog:false});
  material.forceSinglePass=true;
  const mesh=new Mesh(geometry,material);
  mesh.name='九龙神火罩 · 赤螭';mesh.visible=false;mesh.frustumCulled=false;
  mesh.renderOrder=10;mesh.raycast=()=>{};
  scene.add(mesh);
  return {mesh,pixels,sceneTime,path,dispose(){mesh.removeFromParent();path.dispose();material.dispose()}};
}

// One mesh per simultaneous cage, regardless of how many targets it spans.
// CPU spine samples are shared with the fire so jets never slip off the lips.
export default function taiyi({add,beam,ring,polar,tint,glow,right,up,scene,models}){
  const copies=[],curve=Array.from({length:steps+1},V);
  let active=0,geometry;
  models.push({id:'taiyi',
    reset(){for(let i=0;i<active;i++)copies[i].mesh.visible=false;active=0},
    dispose(){for(const copy of copies)copy.dispose();geometry?.dispose();geometry=null;copies.length=active=0},
  });
  const dir=V(),side=V(),lift=V(),goal=V(),aim=V(),nose=V(),tip=V(),tail=V(),base=V();
  const a=V(),b=V(),c=V(),d=V();
  function light(p,r,color,alpha){
    if(alpha<.002)return;
    a.copy(p).addScaledVector(right,-r).addScaledVector(up,-r);
    b.copy(p).addScaledVector(right,r).addScaledVector(up,-r);
    c.copy(p).addScaledVector(right,r).addScaledVector(up,r);
    d.copy(p).addScaledVector(right,-r).addScaledVector(up,r);
    glow.quad(a,b,c,d,color,alpha,alpha,3);
  }
  function breath(dt,i,w,opacity){
    if(dt<=-.13||dt>.21)return;
    const lead=ease((dt+.13)/.13),trail=ease((dt-.037)/.173);
    const heat=ease((dt+.13)/.064)*(1-trail)*opacity;
    light(nose,w*.78,saffron,heat*.85);
    for(let strand=0;strand<3;strand++){
      const swirl=2.0944*strand+i*1.37-dt*15;
      for(let j=0;j<=13;j++){
        const q=j/13,t=trail+(lead-trail)*q;
        const phase=swirl+9*t,spread=w*sin(t*PI)*(.079+.149*strand);
        tip.lerpVectors(nose,goal,t).addScaledVector(side,spread*cos(phase)).addScaledVector(lift,spread*sin(phase));
        if(j){
          const intensity=(strand?.66:.86)*heat;
          const width=(strand?.081:.168)*w*(1+.58*sin(t*PI))*sqrt(1-.84*q*q);
          beam(tail,tip,width,strand===0?ivory:strand===1?gold:ruby,intensity,intensity,strand!==2);
        }
        tail.copy(tip);
      }
    }
    if(dt>=0){
      const p=sat(dt/.21);
      light(goal,w*(1.05+1.68*p),gold,.84*(1-p)*opacity);
      for(let j=0;j<5;j++){
        const angle=i*1.74+j*2.4,speed=(3.17+1.55*sin(i+3*j))*w;
        const t=max(0,dt-.038);
        const rise=1.9+.79*sin(i+2*j);
        polar(tail,goal,angle,speed*t,t*(rise-4.905*t));
        polar(tip,goal,angle,speed*dt,dt*(rise-4.905*dt));
        beam(tail,tip,.049*w,j%2?ivory:saffron,opacity*(1-p),0);
      }
    }
  }
  // Flames break away from the spine. Hot gas rises while the trailing
  // edge is drawn behind the rotation instead of pointing down the body.
  function plume(root,phi,w,t,phase,strength){
    const h=(.28+.12*sin(12*t+phase))*w;
    const dx=cos(phi)*w,dz=-sin(phi)*w;
    a.copy(root); b.copy(root); b.x-=dx*.21;b.z-=dz*.21;
    const k=.16+.09*cos(13*t+phase);
    c.copy(b);c.x-=dx*k;c.z-=dz*k;c.y+=h;
    d.copy(c);d.x+=dx*.11;d.z+=dz*.11;d.y+=h*.18;
    tint.quad(a,b,c,d,saffron,strength*.88,strength*.55);
    tip.copy(c);tip.y+=h*.76;tip.x-=dx*.12;tip.z-=dz*.12;
    tint.quad(d,c,tip,tip,ruby,strength*.61,0);
    glow.quad(a,b,c,d,gold,strength*.52,0,2);
  }
  return (skill,from,to,cue,zones)=>{
    const split=zones?.length||0,count=split||1;
    const heading=Math.atan2(to.x-from.x,to.z-from.z);
    add(cue.duration,()=>{
      const t=cue.age;
      const birth=ease(t/.099),release=ease((t-cue.last-.116)/.49);
      const visibility=birth*(1-release);
      if(visibility<.002)return;
      geometry??=sculpt();
      const copy=copies[active]??=furnace(scene,geometry);active++;
      const {mesh,pixels,sceneTime,path}=copy;
      const unit=(split?.352:.544)*(.6+.4*birth)*(1-.48*release);
      const rise=ease(t/max(.09,cue.delay-.12));
      sceneTime.set(t,unit,0,0);
      for(let k=0;k<count;k++){
        const center=zones?.[k]?.origin??to,radius=zones?.[k]?.radius??skill.radius;
        // A narrow fireline marks the actual footprint. It never shrinks
        // towards the centre while there is still another damage pulse due.
        ring(center,radius,.033,.075,gold,visibility*(.66+.28*cue.impact));
        ring(center,radius,.165,.065,ruby,visibility*.44,0,tau,glow);
      }
      for(let i=0;i<9;i++){
        const group=i%count,zone=zones?.[group];
        const center=zone?.origin??to,radius=zone?.radius??skill.radius;
        const dt=t-cue.pulses[i%cue.pulses.length].delay;
        const bite=ease((dt+.217)/.121)*(1-ease((dt-.005)/.172));
        const phi=heading+tau*(Math.floor(i/count)/(9/count)+group*.114)+.86*t+.38*rise+.39*release;
        const peak=(split?.46+radius*.96:3.83)*(.46+.54*rise)*(1+.043*sin(i*2.31+6*t));
        // The dorsal ridge describes a twisted dome. At the throat the
        // tangent rolls inward and then down in a swan-neck arc.
        for(let j=0;j<=steps;j++){
          const u=j/steps,h=1-u;
          const bend=pow(h,9);
          const r=radius*(.989-.615*h*h+.037*h*sin(11*h-t*8+i)-.059*bite*bend+.31*release*h);
          const theta=phi+1.59*h-.132*bend+.063*sin(10*h-6*t+i);
          const y=.072+peak*(.964*h+.132*sin(h*2.47)-.142*bend-.066*bite*bend)
            +.07*h*sin(13*h-10*t+i)+release*(.41+1.21*h);
          polar(curve[j],center,theta,r,y);
        }
        const drop=phi+1.48;
        polar(goal,center,drop,radius*.082,.142);
        aim.subVectors(goal,curve[0]).normalize();
        for(let j=0;j<=steps;j++){
          const u=j/steps,p=curve[j];
          dir.subVectors(curve[max(0,j-1)],curve[min(j+1,steps)]).normalize();
          if(j<7)dir.lerp(aim,ease(1-j/7)*(.52+.453*bite)).normalize();
          // Keep a right-handed frame as the head turns down towards the
          // embers. The slight bank travels down the neck after each bite.
          side.set(dir.z,0,-dir.x);
          if(side.lengthSq()<1e-8)side.set(cos(drop),0,-sin(drop));
          side.normalize().applyAxisAngle(dir,.17*sin(8*u-7*t+i));
          lift.crossVectors(dir,side);
          const width=unit*(.014+.291*sqrt(max(0,1-u*u)))*(.91+.077*sin(12*u-14*t+i));
          const alpha=visibility*(1-ease((u-.871)/.13));
          const o=((steps+1)*i+j)*12;
          p.toArray(pixels,o);dir.toArray(pixels,o+4);side.toArray(pixels,o+8);
          pixels[o+3]=width;pixels[o+7]=bite;pixels[o+11]=alpha;
          if(!j){
            nose.copy(p).addScaledVector(dir,.766*unit).addScaledVector(lift,-(.163+.113*bite)*unit);
            breath(dt,i,unit,visibility);
            light(p,.91*unit,saffron,visibility*(.21+.22*bite));
          }else if(j%3===1){
            base.copy(p).addScaledVector(lift,width);
            plume(base,phi+1.59*(1-u),unit,t,j*4.2+i,alpha);
            light(p,width*3.63,j%2?ruby:saffron,.268*alpha);
          }
        }
        // Wind-borne motes and a small lick of fire at each root. None
        // persist after the cage is extinguished or the timeline is reset.
        for(let j=0;j<8;j++){
          const f=(t*1.34+i*.775+j*.414)%1;
          const angle=phi+.21*sin(i*3.16+j)+.163*f;
          const r=radius*(.92+.081*sin(7.33*j+i)+.029*f);
          const height=unit*(.137+f*(1.19+.72*cos(i*3.1+j)));
          polar(base,center,angle,r,height);
          polar(tip,center,angle-.021,r,height+.184*unit);
          beam(base,tip,unit*.044,j%3?gold:ivory,visibility*sin(PI*f),0,false);
        }
      }
      path.needsUpdate=true;mesh.visible=true;
    });
  };
}
