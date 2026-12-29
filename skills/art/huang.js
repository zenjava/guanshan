import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Matrix4,
  Mesh, ShaderMaterial, Vector3, Vector4 } from 'three';
import { sourceHeight, targetHeight } from '../accents.js';
import { profile } from '../strokes.js';

const { PI, sin, cos, min, max, exp } = Math, TAU = 2*PI;
const vec=()=>new Vector3(), clamp=x=>max(0,min(1,x));
const smooth=x=>(x=clamp(x),x*x*(3-2*x));
const sun=new Color('#ffce57'), ivory=new Color('#fffbe0'), red=new Color('#ff4a26');

// Blade apex is the local origin. The spine, engraving, chasing, wound
// dragon, lacquered grip and silk belong to the same indexed mesh.
function forge(){
  const pos=[], rgb=[], detail=[], indices=[], color=new Color();
  function loft(cols,rows,point,paint,kind=0,seed=0){
    const start=pos.length/3;
    for(let j=0;j<=rows;j++){
      const v=j/rows;
      for(let i=0;i<=cols;i++){
        const u=i/cols;
        pos.push(...point(u,v,i,j));
        color.set(typeof paint==='function'?paint(u,v,i,j):paint);
        rgb.push(color.r,color.g,color.b);
        detail.push(kind,u,v,seed);
        if(!i||!j)continue;
        const k=start+j*(cols+1)+i;
        indices.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1);
      }
    }
  }
  function turn(rows,n=20){
    loft(n,rows.length-1,(u,v,i,j)=>{
      const [z,r]=rows[j];return [r*cos(u*TAU),r*sin(u*TAU),z];
    },(u,v,i,j)=>rows[j][2]);
  }
  function bead(x,y,z,w,d,h,tone,n=10,m=6,kind=0){
    loft(n,m,(u,v)=>{
      const r=sin(v*PI);return [x+w*r*cos(u*TAU),y+d*r*sin(u*TAU),z+h*cos(v*PI)];
    },tone,kind);
  }
  const gilt='#ffbd39',rim='#ffe8a0',amber='#a3510f',oxide='#522109',jade='#008e7b';
  // A pair of deep fullers on both faces, finely rolled shoulders, light
  // picked up along each ground edge, and a separate raised centre rib.
  const rows=[[0,.0004,.0002],[-.062,.023,.008],[-.466,.164,.046],[-.78,.229,.066],
    [-.918,.218,.072],[-1.056,.158,.068],[-1.14,.093,.057],[-1.21,.083,.052]];
  const section=[[0,1,rim],[.084,.93,gilt],[.13,.65,amber],[.28,.46,'#c5791d'],
    [.36,.57,gilt],[.83,.24,'#ffc450'],[.86,.26,'#fffacf'],[1,0,'#fff9e2']];
  for(const face of [-1,1])for(const edge of [-1,1]){
    loft(section.length-1,rows.length-1,(u,v,i,j)=>{
      const [z,w,h]=rows[j],[x,y]=section[i];return [edge*x*w,face*y*h,z];
    },(u,v,i)=>section[i][2],1);
    // Split barbs curl back into the ferrule, tracing a flame-shaped guard.
    loft(8,18,(u,v)=>{
      const r=.001+.039*(1-v)**.49*(.62+.64*sin(PI*v)),w=.076+.221*sin(v*1.92);
      return [edge*(w+r*cos(u*TAU)),face*(.026+r*sin(u*TAU)), -1.238+.39*v**1.54];
    },(u,v)=>v>.67?rim:u<.44?gilt:amber);
  }
  turn([[-1.121,.04,amber],[-1.153,.111,rim],[-1.181,.126,gilt],[-1.203,.09,oxide],
    [-1.222,.156,rim],[-1.264,.157,amber],[-1.286,.118,'#651f05'],[-1.327,.113,gilt],
    [-1.36,.118,rim],[-1.39,.103,amber],[-1.42,.086,oxide],[-2.892,.086,'#441604'],
    [-2.911,.095,rim],[-2.948,.088,amber],[-2.966,.067,'#4f0d0a'],[-3.808,.067,'#731402'],
    [-3.827,.084,rim],[-3.86,.09,gilt],[-3.89,.061,oxide],[-4.13,.061,amber],
    [-4.2,.101,gilt],[-4.226,.105,rim],[-4.288,.078,amber],[-4.55,0,rim]]);
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    bead(.156*cos(a),.156*sin(a),-1.24,.015,.015,.024,i%2?jade:rim,8,4);
  }
  for(let i=0;i<15;i++){
    const z=-2.974-i*.054;
    loft(18,2,(u,v)=>[.071*cos(u*TAU),.071*sin(u*TAU),z-.054*u-.014*v],v=>v?amber:gilt);
  }
  // A continuous chased serpent along the dark shank. Each embossed scale
  // overlaps the previous course. Protruding eyes flank the blade socket.
  const angle=v=>v*TAU*1.85+.23;
  const dragon=(u,v,r)=>{
    const a=angle(v),theta=u*TAU;
    const radius=.083+r*cos(theta),axial=.52*r*sin(theta);
    return [radius*cos(a)+axial*sin(a),radius*sin(a)-axial*cos(a),
      -1.38-v*1.48-.85*r*sin(theta)];
  };
  loft(12,82,(u,v)=>dragon(u,v,.052*(1-v**3)),(u,v)=>u>.83||u<.17?gilt:amber);
  for(let j=0;j<38;j++)for(let k=-1;k<=1;k++){
    const f=(j+.45*(k!==0))/39;
    loft(4,3,(u,v)=>dragon((k+.98*(u-.5))*.126,f+.034*v*(.72+.28*sin(PI*u)),
      (.053+.012*sin(PI*u)*sin(.77*PI*v))*(1-f**3)),(u,v)=>v===1?rim:v<.1?amber:gilt);
  }
  bead(.112,.027,-1.433,.081,.09,.145,gilt,16,11);
  bead(.12,.034,-1.356,.087,.083,.072,rim);
  for(const s of [-1,1]){
    bead(.17,.025+s*.061,-1.397,.026,.022,.031,oxide);
    bead(.185,.025+s*.062,-1.391,.018,.018,.021,'#6effbf',10,6,3);
    loft(8,10,(u,v)=>{
      const r=.023*(1-v);
      return [.147+.115*v+r*cos(TAU*u),.024+s*(.071+.088*v)+r*sin(TAU*u),-1.436-.203*v*v];
    },(u,v)=>v>.43?rim:gilt);
  }
  // Warp and weft are attached at v=0. Individual locks have different
  // lengths; only their free portions bend in the vertex shader.
  const dye=['#ef2111','#cd0e0a','#ff3c13','#a80911','#ff6621','#e3000a'];
  for(let i=0;i<42;i++){
    const a=i*2.399963, seed=.5+.5*sin(i*8.39);
    loft(2,19,(u,v)=>{
      const r=.114+.14*sin(v*1.72)+.145*seed*v;
      const w=(u-.5)*(.029+.039*seed)*(.62+.77*sin(PI*v))*(1-v**3);
      return [r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),-1.284-v*(.86+.72*seed)];
    },(u,v)=>u===.5?dye[i%6]:dye[(i+3)%6],2,a);
  }
  const g=new BufferGeometry();
  for(const [name,array,count] of [['position',pos,3],['pigment',rgb,3],['carving',detail,4]]){
    g.setAttribute(name,new Float32BufferAttribute(array,count));
  }
  g.setIndex(indices);g.computeVertexNormals();return g;
}
const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 pigment;
attribute vec4 carving;
uniform vec4 action;
varying vec3 tint;
varying vec3 eye;
varying vec3 n;
varying vec3 surfaceKey;
void main(){
  vec3 p=position;
  float t=action.x, load=action.y, recoil=action.z;
  if(abs(carving.x-2.)<.1){
    float v=carving.z, a=carving.w, k=v*v;
    float wind=sin(15.*t-6.*v+.83*sin(a))*v;
    float sweep=sin(22.*t-9.*v+a)*v;
    // The free ends trail the socket under acceleration and spread when
    // the shaft brakes. Recover projected length as the fibres bend.
    vec2 spoke=vec2(cos(a),sin(a));
    vec2 crosswind=vec2(-spoke.y,spoke.x);
    vec2 travel=spoke*v*(recoil*(.25+.07*sin(a))-.14*load)
          +crosswind*(.082*wind+.039*sweep)
          +vec2(.094*wind,-(.36-.27*load)*k+.052*sweep);
    p.xy+=travel;p.z+=.45*dot(travel,travel)/max(.14,-position.z-1.284);
  }
  vec4 view=modelViewMatrix*vec4(p,1.);
  n=normalMatrix*normal;
  eye=-view.xyz;tint=pigment;
  surfaceKey=vec3(carving.x,carving.y,p.z);
  gl_Position=projectionMatrix*view;
  #include <logdepthbuf_vertex>
}`;
const fragmentShader=`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec4 action;
varying vec3 tint;
varying vec3 eye;
varying vec3 n;
varying vec3 surfaceKey;
void main(){
  float alpha=action.w*smoothstep(.43,1.62,eye.z);
  if(alpha<.016)discard;
  #include <logdepthbuf_fragment>
  vec3 v=normalize(eye),N=n*inversesqrt(max(dot(n,n),.00001));
  if(dot(N,v)<0.)N=-N;
  float edge=1.-clamp(dot(N,v),0.,1.);
  float diffuse=max(0.,dot(N,vec3(-.45,.82,.35)));
  float key=pow(max(0.,dot(reflect(-v,N),normalize(vec3(-.45,.68,.55)))),36.);
  float glint=pow(.5+.5*cos(3.2*surfaceKey.z-18.*action.x),14.);
  vec3 c=tint*(.47+.61*diffuse+.35*edge+.51*glint)
        +vec3(1.,.73,.38)*(key+.12*edge*edge+.04*action.z);
  if(surfaceKey.x>.5&&surfaceKey.x<1.5){
    float pattern=49.*surfaceKey.z+2.2*sin(surfaceKey.y*9.+2.*surfaceKey.z);
    float alias=1.-smoothstep(.55,2.3,fwidth(pattern));
    c+=vec3(1.,.83,.46)*(.16+.38*glint+.058*alias*sin(pattern));
  }else if(surfaceKey.x>1.5&&surfaceKey.x<2.5){
    c=tint*(.73+.51*diffuse+.44*glint)+vec3(.36,.043,.01)*edge;
  }else if(surfaceKey.x>2.5)c=tint*1.9;
  gl_FragColor=vec4(c,alpha);
  #include <colorspace_fragment>
}`;

export default function huang({add,beam,polar,glow,scene,models}){
  let geometry,used=0;
  const copies=[];
  function instance(){
    geometry??=forge();
    const action=new Vector4();
    const mat=new ShaderMaterial({vertexShader,fragmentShader,uniforms:{action:{value:action}},
      side:DoubleSide,transparent:true,depthWrite:true,toneMapped:false,fog:false});
    mat.forceSinglePass=true;
    const mesh=new Mesh(geometry,mat);
    mesh.name='黄飞虎 · 蟠龙金枪';mesh.frustumCulled=false;mesh.visible=false;
    mesh.raycast=()=>{};mesh.matrixAutoUpdate=false;mesh.renderOrder=10;scene.add(mesh);
    return {mesh,action};
  }
  models.push({id:'huang',
    reset(){while(used)copies[--used].mesh.visible=false},
    dispose(){
      for(const {mesh} of copies){mesh.removeFromParent();mesh.material.dispose()}
      geometry?.dispose();geometry=null;copies.length=used=0;
    }
  });
  const a=vec(),b=vec(),c=vec(),d=vec(),tip=vec(),wide=vec(),face=vec(),axis=vec();
  const worldUp=new Vector3(0,1,0),basis=new Matrix4();
  return (skill,from,to,cue,zones)=>{
    const line=zones?.[0], disc=zones?.[1], ground=disc?.origin??to;
    const source=(line?.origin??from).clone(),target=(line?.end??to).clone();
    source.y+=sourceHeight.huang;target.y+=targetHeight.huang;
    const z=target.clone().sub(source),distance=z.length();
    if(distance<1e-6)z.set(0,0,-1);else z.multiplyScalar(1/distance);
    const x=vec().crossVectors(worldUp,z);
    if(x.lengthSq()<1e-6)x.set(1,0,0);else x.normalize();
    const y=vec().crossVectors(z,x).normalize();
    const radius=disc?.radius??cue.pulses[1]?.radius??skill.splash;
    const span=min(1,.38+distance*.14);
    const point=(out,u,v,w)=>out.copy(tip).addScaledVector(wide,u).addScaledVector(face,v).addScaledVector(axis,w);
    add(cue.duration,()=>{
      const {age,charge,travel,delay,fade}=cue;
      const dt=age-delay, blast=age-cue.last;
      const strength=smooth(age/.038)*fade;
      const recoil=dt>0?exp(-dt*10)*sin(32*dt):0;
      const fly=travel*travel*(1.89-.89*travel);
      const drive=travel*(2-travel)*(1-smooth(dt/.142));
      const body=strength*(1-smooth((blast+.005)/.224));
      if(body>.004){
        const scale=span*(.57+.43*smooth(travel*2.5));
        const roll=.38+.28*charge+.92*fly+.21*recoil+max(0,dt)*.83;
        wide.copy(x).multiplyScalar(cos(roll)).addScaledVector(y,sin(roll)).multiplyScalar(scale);
        face.copy(y).multiplyScalar(cos(roll)).addScaledVector(x,-sin(roll)).multiplyScalar(scale);
        axis.copy(z).multiplyScalar(scale);
        // Sharp deceleration at the real contact. No stretching of the
        // weapon during the hold between thrust and shock.
        tip.lerpVectors(source,target,fly).addScaledVector(z,
          (1-fly)*(.47-.58*charge)*span+.22*recoil);
        const copy=copies[used]??=instance();used++;
        const {mesh,action}=copy;
        mesh.matrix.copy(basis.makeBasis(wide,face,axis)).setPosition(tip);
        mesh.matrixWorldNeedsUpdate=true;mesh.visible=true;
        action.set(age,drive,recoil,body);
        // Only the shoulders and tip pick up the luminous cutting line.
        for(let side=-1;side<=1;side+=2){
          point(a,.234*side,0,-.78);point(b,.112*side,0,-1.117);
          beam(a,tip,.028*scale,ivory,body*.42,body*.92);
          beam(a,b,.023*scale,sun,body*.72,body*.19);
        }
        // The wake follows the thrust axis and collapses back into the
        // blade after penetration, before the second pulse is released.
        const wake=body*drive;
        if(wake>.001){
          for(let j=0;j<4;j++){
            for(let k=0;k<=26;k++){
              const u=k/26,theta=j*PI*.5-2.9*u+age*16,r=.08+sin(u*PI)*(.47+.06*j);
              const length=(distance*fly/scale+1.25)*u;
              point(b,r*cos(theta),r*sin(theta),-length);
              if(k)beam(a,b,(.021+.047*(1-u))*scale,j===3?red:sun,wake*(1-u)*.74);
              a.copy(b);
            }
          }
        }
        // While the socket rings, feed the delayed impact from the butt
        // of the spear to its point. No false second fuse in hostile mode.
        if(dt>0&&blast<0){
          const fire=dt/(cue.last-delay);
          for(let j=0;j<3;j++){
            for(let k=0;k<=14;k++){
              const tail=k/14,v=clamp(fire-.26*tail),theta=j*TAU/3+11*v;
              const r=(.13+.27*sin(PI*v))*(1-smooth((v-.85)/.15));
              point(b,r*cos(theta),r*sin(theta),-4.22*(1-v));
              if(k&&v>0)beam(a,b,scale*(.018+.023*(1-tail)),j?sun:ivory,
                body*(1-tail)*smooth(dt/.038));
              a.copy(b);
            }
          }
        }
      }
      if(blast<0||fade<.003)return;
      const front=clamp(blast/.36),reach=radius*(1-(1-front)**3);
      const power=fade*(1-smooth(blast/.53));
      // Broken petals of a radial pressure wall, tightly limited to the
      // second strike's radius. NPCs have a smaller, simultaneous impact.
      if(power>.003){
        for(let i=0;i<16;i++){
          const phi=i*TAU/16, peak=.28+.53*(.5+.5*sin(13*i));
          for(let j=0;j<=6;j++){
            const u=j/6,theta=phi+.36*u;
            const lift=peak*sin(PI*u)*sin(PI*front)*(1-front);
            polar(b,ground,theta,reach,.052);
            polar(d,ground,theta+.014,max(0,reach-.19-.33*lift),.078+lift);
            if(j){
              glow.quad(a,b,d,c,sun,power*.46,power*.018,profile.ribbon);
              beam(c,d,.028,ivory,power*.86,power*.51,false);
            }
            a.copy(b);c.copy(d);
          }
        }
        for(let i=0;i<42;i++){
          const t=blast-.007*(i%9);if(t<=0)continue;
          const phi=i*2.399963, speed=radius*(.58+1.13*(.5+.5*sin(i*7.12)));
          const lift=1.53+2.15*(.5+.5*sin(i*2.32));
          const h=.19+t*(lift-4.905*t);if(h<.018)continue;
          const previous=max(0,t-.037);
          polar(a,ground,phi,previous*speed,.19+previous*(lift-4.905*previous));
          polar(b,ground,phi,t*speed,h);
          beam(a,b,.022+.009*(i%3),i%5?sun:red,0,power*.95);
        }
      }
    });
  };
}
