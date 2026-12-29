import * as T from 'three';
import {A,clamp,pull,FORK_TICKS,STEP} from './physics';
import {prepArt,group,vec,shade,oval,glow,soft,pad} from './art';
import {meadow} from './meadow';
import {sling} from './props';
import {ToyShelf,specials} from './goodies';
import {Backdrop} from './chapters';
import {chicken,hamster,miniChick} from './animals';

const lerp=T.MathUtils.lerp;
const ease=x=>x*x*(3-2*x);
function lighting(root,shadows){
 const sky=new T.HemisphereLight(0xfffcf7,0xffdfcb,1.54);
 const sun=new T.DirectionalLight(0xfff1d9,2.48);sun.position.set(-7.7,10,7);
 const rim=new T.DirectionalLight(0xfff5d6,1.27);rim.position.set(2,3.5,-7);
 const fill=new T.DirectionalLight(0xe4f6ff,.44);fill.position.set(3,3,6);
 root.add(sky,sun,rim,fill);
 if(shadows) {
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);
  Object.assign(sun.shadow.camera,{left:-10,right:10,top:8,bottom:-8,near:.4,far:32});
  sun.shadow.normalBias=.022;sun.shadow.bias=-.00024;
  sun.shadow.intensity=.88;sun.shadow.radius=4.6;
 }
 return {sky,sun,rim,fill};
}
const origin=vec(A.x,A.y);
// Idle targets don't move. Cache the sight line until a shot or camera change.
const cast=new T.Ray(),bounds=new T.Box3(),sight=new T.Vector3(),hitAt=new T.Vector3(),end=new T.Vector3(),invRot=new T.Quaternion();
function behindBox(camera,target,boxes){
 sight.copy(target.position);sight.y+=.24;
 for(const b of boxes){
  if(b.removed||!b.half)continue;
  invRot.copy(b.quaternion).invert();
  cast.origin.copy(camera.position).sub(b.position).applyQuaternion(invRot);
  end.copy(sight).sub(b.position).applyQuaternion(invRot);
  cast.direction.copy(end).sub(cast.origin).normalize();
  bounds.min.copy(b.half).negate();bounds.max.copy(b.half);
  if(cast.intersectBox(bounds,hitAt)&&cast.origin.distanceTo(hitAt)+.12<cast.origin.distanceTo(end))return true;
 }
 return false;
}
export class Field{
 constructor(board,back,images){
  this.canvas=board;this.back=back;
  const renderer=this.renderer=new T.WebGLRenderer({canvas:board,alpha:true,antialias:true,powerPreference:'low-power',stencil:false});
  renderer.setClearColor(0,0);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=this.scene=new T.Scene();
  this.camera=new T.PerspectiveCamera(32,1,.25,96);
  prepArt(images);
  const lights=lighting(scene,true);
  this.turf=meadow(scene);this.sling=sling(scene);
  this.hero=chicken(scene);
  this.buddies=[miniChick(scene,-1),miniChick(scene,1)];
  this.friends=[hamster(scene),hamster(scene,true)];
  this.drop=shade(scene,A.x,0,2.5,1.85,.38);
  this.backdrop=new Backdrop(images,scene,this.turf,lights);
  this.specials=specials(scene);
  this.set=new ToyShelf(scene,(root,w,extra)=>extra?shade(root,0,0,.83,.73,.64,.04):shade(root,0,0,w*1.65,w*1.28,.55,.021,pad));
  this.mode=0;this.cameraTilt=0;this.wobble=0;
  this.lens={x:0,y:0};this.bird=origin.clone();this.shake=0;this.tilt=0;
  this.landing=-4;this.charge=pull(0,0);this.peek=0;this.happyAt=null;
  this.lastShadow=-5;this.scare=0;
  this.headshot=new T.Scene();lighting(this.headshot,false);
  this.portrait=new T.OrthographicCamera(-1.27,1.27,1.39,-1.15,.1,22);
  this.portrait.position.set(0,.78,7);this.portrait.lookAt(0,.12,0);
 }
 portraitTo(canvas,mode='idle',time=1){
  const r=this.renderer,hero=this.hero;
  const n=Math.min(canvas.width,r.domElement.width,r.domElement.height),angles=hero.root.rotation.clone();
  const size=n/r.getPixelRatio(),p=hero.root.position.clone();
  this.headshot.add(hero.root);hero.root.rotation.set(0,0,0);hero.root.position.set(0,0,0);hero.root.visible=true;
  hero.update(time,mode);
  r.setViewport(0,0,size,size);r.setScissor(0,0,size,size);r.setScissorTest(true);
  r.render(this.headshot,this.portrait);
  const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
  c.drawImage(r.domElement,0,r.domElement.height-n,n,n,0,0,canvas.width,canvas.height);
  r.setScissorTest(false);r.setViewport(0,0,this.width,this.height);
  this.scene.add(hero.root);hero.root.position.copy(p);hero.root.rotation.copy(angles);
 }
 resize(w,h){
  this.width=w;this.height=h;this.aspect=w/h;
  const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(2890000/(w*h)));
  this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);
  this.camera.aspect=w/h;this.align(0,0,null,true);this.lastShadow=-5;
 }
 stage(match){
  this.match=match;this.charge=pull(0,0);this.happyAt=null;this.landing=-4;
  this.bird.copy(origin);this.resetLens();
  const i=match.level;
  this.highest=Math.max(...match.design.layout.map(o=>o.y+(o.float?1.82:o.h?o.h*.5:1)));
  this.set.load(match);
  this.backdrop.load(match.design.chapter);this.lastShadow=-5;
  const limit=Math.max(...match.design.layout.map(o=>o.x+(o.w*.5||.4)));
  this.friends.forEach(({root},j)=>{
   const far=limit>5.49;
   const spot=j===0?[Math.min(6.34,limit+.71),.2,.89]:
    far?[match.design.gate?.79:-.14,-1.62,.79]:[Math.min(6.44,limit+1.75),-.75,.8];
   const [x,z,k]=[[[4.65,.23,1.08],[5.86,-.69,.87]],[[5.1,.21,1],[6.18,-.92,.84]],[[6.29,.29,.84],[1.16,-1.28,.83]]][i]?.[j]||spot;
   root.scale.setScalar(k);root.position.set(x,0,z);
   root.userData.home={x,z};
  });
 }
 resetLens(){this.lift=0;this.lens.x=this.lens.y=0;this.scare=0;this.happyAt=null;this.peek=0;this.sway=0;this.impactShake=0}
 align(t,dt,aim,snap=false){
  const a=this.aspect,portrait=ease(clamp((1.14-a)/.52,0,1));
  const tilt=this.cameraTilt;
  const dist=22.4-portrait*2.4;
  const yaw=lerp(-.094+tilt*.50,-.537+.662*tilt,portrait);
  const pitch=lerp(.228+tilt*.221,.445-tilt*.128,portrait);
  // Keep both ends of the lane within the shot as the camera orbits.
  const span=13.86*Math.cos(yaw)+1.11+1.27*Math.max(0,yaw);
  // Reserve the space below the counter for tall towers and hanging crops.
  const headroom=clamp(.564-(565-this.height)*.00036,.476,.55);
  const extent=Math.max(7.18,(this.highest||0)/headroom);
  const base=Math.max(lerp(15.6+tilt*.69,span,portrait),a*extent);
  const lift=this.lift||0;
  const width=base*(1-this.lens.y*.035)+Math.min(Math.max(0,31-base),a*lift*1.15);
  const y=lerp(Math.min(2.74,(base/a)*.257),2.13,portrait)+lift*.49;
  this.topLine=y-lift*.49+base/a*.346;
  const dx=portrait*(-.71+.79*tilt)+this.lens.x,dy=y+this.lens.y*.18;
  this.hero.root.rotation.set(-portrait*(pitch-.13)*.69,yaw*portrait*.88,0,'YXZ');
  this.friends.forEach(h=>h.root.rotation.y=portrait*yaw*.47);
  this.sling.base.position.x=A.x-.14+.686*portrait;
  this.sling.base.rotation.y=-.426*portrait;
  const cam=this.camera;
  cam.fov=T.MathUtils.radToDeg(2*Math.atan(width/a/2/dist));
  cam.position.set(dx+Math.sin(yaw)*Math.cos(pitch)*dist,dy+Math.sin(pitch)*dist,Math.cos(yaw)*Math.cos(pitch)*dist);
  cam.lookAt(dx,dy,0);
  cam.updateProjectionMatrix();
  // A taller composition leaves room below the launcher for a thumb.
  cam.projectionMatrix.elements[9]+=.085*portrait;
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld(true);
  const backWidth=Math.max(this.width*1.18,this.height*1.19),backHeight=Math.max(.904*this.height,this.width*.422);
  this.back.style.width=backWidth+'px';this.back.style.height=backHeight+'px';
  this.back.style.transform=`translate3d(${(this.width-backWidth)*.5+this.width*(tilt*.010-.004*this.lens.x+.069)}px,${this.height*(-.007-tilt*.09)-Math.max(0,backHeight-this.height*.87)*.48}px,0)`;
  this.px=this.width/width;this.portraitAmount=portrait;this.yaw=yaw;
  this.backdrop.place(this.width,this.height,tilt,this.lens.x);
  if(a<.95){
   const ratio=Math.max(1,this.height*.48/this.width);
   this.back.style.width=Math.round(this.width*ratio*1.1)+'px';
   this.back.style.height=Math.round(this.height*1.036)+'px';
   this.back.style.transform='translate3d('+Math.round(this.width*(1-ratio*1.1)*.5)+'px,'+Math.floor(-this.height*.017)+'px,0)';
  }
 }
 project(p,y,z=0){
  const a=(typeof p==='number'?vec(p,y,z):vec(p.x,p.y,p.z||0)).project(this.camera);
  return {x:(a.x+1)*this.width*.5,y:(1-a.y)*this.height*.5};
 }
 unproject(x,y){
  const camera=this.camera;
  const ray=vec(x/this.width*2-1,1-2*y/this.height,.3).unproject(camera).sub(camera.position);
  return vec().copy(camera.position).addScaledVector(ray,-camera.position.z/ray.z);
 }
 contact(event,p,t){
  if(event==='land'){this.landing=t;}
  if(event==='bounce'){this.landing=-4;const spring=this.set.pieces.find(a=>a.b.skin==='spring'&&Math.abs(a.b.position.x-p.x)<.1);if(spring)spring.bounce=t}
  if(event==='impact'||event==='burst'||event==='blast'||event==='pierce'){
   if(p.x>-.8)this.scare=1;
   if(p.speed>4)this.impactShake=.6;
  }
  if(event==='happy')this.happyAt=this.bird.clone();
  if(event==='ready'){this.happyAt=null;this.landing=-4}
 }
 render(match,t,dt,drag,stomp=null){
  const state=match.status,active=state==='flight'||state==='happy';
  const landing=t-this.landing;
  const c=match.chick,hero=this.hero;
  this.lens.x=lerp(this.lens.x,active?clamp(this.bird.x*.115,-.24,.68):0,1-Math.exp(-dt*4));
  this.lens.y=lerp(this.lens.y,active?1:0,1-Math.exp(-dt*4));
  // A powered lob can rise well above the roof. Look a fraction of a
  // second ahead during flight. Keep the camera fixed while pulling.
  let rise=0;
  if(state==='flight')for(const b of match.flock)if(!b.removed){
   rise=Math.max(rise,b.position.y+.15*b.velocity.y+b.rad+.295-this.topLine);
  }
  if(!drag)this.lift=lerp(this.lift,rise,1-Math.exp(-dt*(rise>this.lift?9:5)));
  if(!drag)this.cameraTilt=lerp(this.cameraTilt,this.mode,1-Math.exp(-dt*6.6));
  if(Math.abs(this.cameraTilt-this.mode)<.0008)this.cameraTilt=this.mode;
  if(!drag)this.align(t,dt,drag);
  const cache=this.marks;
  if(state==='idle'&&(!cache||cache.match!==match||cache.flight!==match.flight||
    cache.eye.distanceToSquared(this.camera.position)>.004)){
   for(const ear of match.corn)if(!ear.removed)ear.obscured=behindBox(this.camera,ear,match.bodies);
   this.marks={eye:this.camera.position.clone(),match,flight:match.flight};
  }
  const home=state==='idle',cheer=state==='happy'||state==='won';
  const pos=this.bird;
  hero.root.visible=home||!c?.removed||cheer;
  if(home)pos.copy(drag||origin);
  else if(cheer){
   const a=this.happyAt||this.bird;
   const d=ease(clamp((match.celebrate-.075)*2.8,0,1));
   pos.set(lerp(a.x,clamp(a.x,-3.46,4.68),d),lerp(a.y,1.12,d)+Math.sin(Math.PI*d)*.88,lerp(a.z,1.53,d));
  }else if(c)pos.copy(c.position);
  hero.root.position.copy(pos);
  const shake=clamp(1-landing*1.46,0,1);
  const pose=cheer?'happy':drag?'aim':home?'idle':landing<.76||pos.y<.86||match.resting?'land':'air';
  this.tilt=lerp(this.tilt,c?clamp(Math.atan2(c.velocity.y,Math.max(4,c.velocity.x))*.44,-.54,.76):0,1-Math.exp(-dt*10));
  hero.update(t,pose,this.tilt,drag?.power||0,cheer?0:shake,stomp);
  const scale=cheer?clamp(1-3.2*match.celebrate,0,1):clamp((match.shotTime-FORK_TICKS*STEP)*10+.21,0,1);
  for(let i=0;i<2;i++)this.buddies[i](match.flock[i+1],t,this.yaw,scale);
  this.specials(t,match,this.yaw,hero.root,this.cameraTilt);
  this.sling.update(home?(drag||origin):null,match.shotTime);
  this.drop.visible=hero.root.visible;this.drop.position.set(pos.x,.015,pos.z);
  this.drop.scale.set(1.85+pos.y*.29,1.47+pos.y*.23,1);
  this.drop.material.opacity=.51/(1+Math.max(0,pos.y-.75)*.88);
  for(const {obj,spot,extra,b,w,index,float,bounce} of this.set.pieces){
   if(float)float.visible=!b.removed;
   obj.visible=spot.visible=!b.removed;if(extra)extra.visible=false;
   if(b.removed)continue;
   const p=b.position;
   obj.position.copy(p);spot.position.set(p.x,.022,p.z);
   if(b.kind==='corn'){
    obj.position.y+=.19+.057*Math.sin(3.3*t+index*.9);
    obj.rotation.set(-.1,this.yaw*.88+.16*Math.sin(t*1.6+index),-.275+.077*Math.cos(t*2.36+index),'YXZ');
    if(match.design.gate&&!b.float&&p.y<.9)obj.position.z+=.34*this.portraitAmount;
    if(float){
     float.position.set(p.x+.127,p.y+.79+.057*Math.sin(3.3*t+index),p.z);
     float.rotation.z=Math.sin(1.88*t+index)*.195;
    }
    spot.material.opacity=.53/(.8+p.y);
    for(const other of this.set.pieces){
     if(!extra||!other.b.half||other.b.removed)continue;
     const c=other.b.position,h=other.b.half;
     if(Math.abs(c.y+h.y-p.y+.46)<.081&&Math.abs(c.x-p.x)<h.x&&Math.abs(c.z-p.z)<h.z){
      extra.position.set(p.x,c.y+h.y+.035,p.z);extra.visible=true;
     }
    }
   }else{
    obj.quaternion.copy(b.quaternion);
    if(b.skin==='spring')obj.scale.y=1+Math.sin((t-bounce)*28)*Math.max(0,1-(t-bounce)*1.8)*.62;
    spot.material.opacity=.63/(1+Math.max(0,p.y-(b.rad||b.half.y))*1.66);
   }
  }
  this.scare=Math.max(0,this.scare-dt*1.8);
  for(const [i,friend] of this.friends.entries()){
   const o=friend.root,home=o.userData.home;
   const zHome=home.z+this.portraitAmount*(match.design.gate?(i?0:1.03):i?1.59:.77);
   const nearby=match.bodies.some(b=>!b.removed&&b.kind!=='corn'&&Math.abs(b.position.x-home.x)<(b.half?.x||.7)+.49&&Math.abs(b.position.z-home.z)<1.34&&b.position.y<2);
   o.position.z=lerp(o.position.z,nearby?zHome-1.84:zHome,1-Math.exp(-dt*5));
   friend.update(t+i*.5,Math.sin(Math.PI*this.scare));
  }
  const r=this.renderer;
  if(active||drag||t-this.lastShadow>.114||this.lastShadow<0){r.shadowMap.needsUpdate=true;this.lastShadow=t}
  r.render(this.scene,this.camera);
 }
}

