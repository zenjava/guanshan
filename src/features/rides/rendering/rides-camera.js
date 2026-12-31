import {Vector3,MathUtils} from 'three';
import {setRideView} from './rides-view.js';

const {sin,cos,hypot,atan2,PI}=Math;
const {clamp,lerp,smoothstep}=MathUtils;
const approach=(v,target,k,dt)=>lerp(v,target,1-Math.exp(-k*dt));
const angle=(a,b,k,dt)=>a+atan2(sin(b-a),cos(b-a))*(1-Math.exp(-k*dt));

export function rideCamera(camera,canvas,walker,ground,enabled,gesture){
  const pivot=new Vector3(),dir=new Vector3(),focus=new Vector3();
  // The static walkable world cannot change between exact repeats of the
  // same ray. A short cache also covers assist probes on a parked mount.
  const rayOrigin=new Vector3(),rays=new Float64Array(5*6);
  let rayCount=0;
  const pointers=new Map();
  const scale=()=>Math.max(.68,Math.min(1,canvas.clientWidth/950));
  let yaw=0,pitch=0,yawWish=0,pitchWish=.28,scaleWish=1,range=0,rest=0;
  let dragAngle=0,selecting=false,fresh=true,tuned=false,baseYaw=0,basePitch=0,assist=0,jetSight=false;
  const reset=()=>{
    scaleWish=1;
    jetSight=false;
    pitchWish=basePitch;
    dragAngle=rest=0;
  };
  function begin(s,st,menu,rejoin){
    rayCount=0;
    selecting=menu;
    baseYaw=menu?atan2(s.preview[0],s.preview[2])+PI:st.id==='dragon'?.35:0;
    basePitch=menu?atan2(s.preview[1],hypot(s.preview[0],s.preview[2])):st.id==='dragon'?.36:st.id==='jet'?.187:st.id==='tank'?.318:.289;
    reset();
    yaw=yawWish=st.heading+baseYaw;
    pitch=basePitch;
    range=menu?s.preview[4]:s.range;
    if(rejoin){
      yaw=yawWish=rejoin.yaw;
      dragAngle=yaw-st.heading-baseYaw;
      pitch=pitchWish=clamp(rejoin.pitch,-.38,1.37);
      const boom=s.range*(1+clamp(1-camera.aspect,0,.62)*.67);
      scaleWish=clamp(13.4*(camera.aspect<.81?1.18:1)*rejoin.zoom/boom,.47,2.48);
      rest=1.1;
    }
    pointers.clear();
    assist=0;tuned=false;fresh=true;
  }
  function point(yaw,pitch){
    return dir.set(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));
  }
  function room(boom){
    if(!rayOrigin.equals(pivot)){
      rayOrigin.copy(pivot);
      rayCount=0;
    }
    for(let i=0;i<rayCount;i+=5){
      if(rays[i]===dir.x&&rays[i+1]===dir.y&&rays[i+2]===dir.z&&rays[i+3]===boom)return rays[i+4];
    }
    let d=walker.clearance(pivot,dir,boom+.2,true)-.18;
    // Outside the detailed village, ray clearance covers terrain but not the
    // footprint interiors. Include roofs when backing up beside another house.
    for(let i=1;i<=12;i++){
      const q=boom*i/12;
      if(q>d)break;
      const x=pivot.x+dir.x*q,z=pivot.z+dir.z*q;
      if(ground.occludes(x,z,pivot.y+dir.y*q-.1)){
        d=Math.max(.4,q-boom/12-.15);break;
      }
    }
    const result=Math.max(.36,Math.min(d,boom));
    if(rayCount===rays.length)rayCount=0;
    rays[rayCount++]=dir.x;rays[rayCount++]=dir.y;rays[rayCount++]=dir.z;
    rays[rayCount++]=boom;rays[rayCount++]=result;
    return result;
  }
  function frame(dt,s,st){
    const speed=smoothstep(Math.abs(st.speed),1,st.flying&&st.id==='dragon'?62:s.top);
    const portrait=clamp(1-camera.aspect,.0,.62);
    const span=st.id==='dragon'?1.43:st.id==='tank'?1.22:st.id==='jet'?1.23:1.04;
    const boom=(selecting?s.preview[4]*Math.max(1,span/camera.aspect):s.range*(1+portrait*(st.id==='jet'?1.05:.67)+.13*speed+(jetSight?.51:0)))*scaleWish;
    const height=selecting?s.preview[3]:st.id==='tank'?2.28:s.look;
    const bias=st.flying?.1*st.climb/20:0;
    const centre=selecting?(st.id==='dragon'?-1.35:st.id==='tank'?.82:0):0;
    focus.set(st.position.x+sin(st.heading)*centre,st.position.y+height+bias,st.position.z+cos(st.heading)*centre);
    if(fresh)pivot.copy(focus);
    pivot.x=focus.x;pivot.z=focus.z;
    pivot.y=approach(pivot.y,focus.y,st.flying?28:18,dt);
    pivot.y=Math.max(pivot.y,focus.y-.5);
    if(selecting&&!tuned){
      // Keep the opening shot from looking through the arcade. Find a similar
      // angle with more headroom, then hand the orbit over to the user.
      let best=-Infinity,shot=baseYaw,tilt=basePitch;
      for(const a of [baseYaw,-baseYaw,baseYaw+.45,baseYaw-.45,PI,0]){
        for(const h of [basePitch,.43,.63]){
          point(st.heading+a,h);
          const score=room(boom)/boom-.13*Math.abs(h-basePitch)-(a===baseYaw?0:.035);
          if(score>best){best=score;shot=a;tilt=h}
          if(score>.998)break;
        }
        if(best>.998)break;
      }
      yaw=st.heading+(baseYaw=shot);pitch=pitchWish=basePitch=tilt;
      tuned=true;
    }
    if(!selecting&&rest<=0&&!pointers.size&&Math.abs(st.speed)>.7){
      jetSight=false;
      dragAngle=angle(dragAngle,0,3.7,dt);
      pitchWish=approach(pitchWish,basePitch,2.5,dt);
    }
    rest-=dt;
    yawWish=st.heading+baseYaw+dragAngle;
    yaw=angle(yaw,yawWish,pointers.size?29:12,dt);
    const hill=selecting?0:st.flying?st.pitch*.44:clamp(st.pitch*.42,-.35,.25);
    pitch=approach(pitch,clamp(pitchWish-hill,-.38,1.37),pointers.size?29:11,dt);
    point(yaw,pitch);
    let limit=room(boom),lift=0;
    if(!selecting&&!pointers.size&&limit<boom*.68){
      const normal=pitch;
      let best=normal;
      for(let k=1;k<=3;k++){
        const h=lerp(normal,1.17,k/3);
        point(yaw,h);
        const q=room(boom);
        if(q>limit+.16){best=h;limit=q}
        if(limit>=boom-.03)break;
      }
      lift=best-normal;
      // An unsuccessful probe must not leave the eye pointing at the last
      // candidate with the clearance of the original ray.
      if(!lift)point(yaw,normal);
    }
    if(lift||assist>.0002){
      // Ease the boom back down after an obstruction. Never blend an eye
      // position through a roof: trim the range to the current ray first.
      assist=fresh?lift:approach(assist,lift,lift>assist?18:4,dt);
      point(yaw,Math.min(1.38,pitch+assist));
      limit=room(boom);
    }
    range=fresh?limit:Math.min(limit,approach(range,limit,6,dt));
    camera.position.copy(pivot).addScaledVector(dir,range);
    camera.up.set(0,1,0);
    camera.lookAt(pivot);
    // Compose above the selection bar without sinking the collision ray's
    // pivot below the ground on a narrow display or when zooming far out.
    if(selecting)camera.rotateX(-.048);
    const fov=selecting?42:s.fov+speed*8;
    camera.fov=fresh?fov:approach(camera.fov,fov,7,dt);
    camera.near=.095;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    setRideView(camera,range,selecting);
    fresh=false;
  }
  const gap=()=>{
    const [a,b]=pointers.values();
    return Math.max(8,hypot(a.clientX-b.clientX,a.clientY-b.clientY));
  };
  const zoom=factor=>{scaleWish=clamp(scaleWish*factor,selecting?.23:.47,2.48)};
  function face(st,point,immediate=false){
    const dx=point.x-st.position.x,dz=point.z-st.position.z;
    const a=atan2(dx,dz);
    dragAngle=a-st.heading-baseYaw;
    const tank=st.id==='tank';
    // Keep the reticle above the canopy, even when looking towards the
    // ground from a hover. Manual orbit takes back the normal chase lens.
    jetSight=st.id==='jet';
    pitchWish=clamp(atan2(st.position.y+(tank?2.28:1.75)-point.y,hypot(dx,dz))+(tank?.319:jetSight?.329:.14),-.24,jetSight?1.35:.95);
    if(immediate){yaw=a;pitch=pitchWish}
    rest=2;
  }
  const watch=(name,fn)=>canvas.addEventListener(name,e=>{
    if(!enabled())return;
    e.preventDefault();
    e.stopImmediatePropagation();
    fn(e);
  },{capture:true,passive:false});
  let tap;
  watch('pointerdown',e=>{
    if(e.button!==0)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
    tap=pointers.size===1?e:null;
  });
  watch('pointermove',e=>{
    const p=pointers.get(e.pointerId);
    if(!p)return;
    if(tap&&hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)>5){
      tap=null;
      if(!selecting)gesture?.('look');
    }
    if(pointers.size>1){
      const before=gap();pointers.set(e.pointerId,e);zoom(before/gap());
    }else{
      const delta=(e.clientX-p.clientX)*.0058/scale();
      dragAngle-=delta;
      jetSight=false;
      pitchWish=clamp(pitchWish+(e.clientY-p.clientY)*.0045/scale(),-.31,1.34);
      pointers.set(e.pointerId,e);
    }
    rest=1.1;
  });
  for(const evt of ['pointerup','pointercancel','lostpointercapture'])watch(evt,e=>{
    if(!pointers.delete(e.pointerId))return;
    if(!selecting&&evt==='pointerup'&&tap?.pointerId===e.pointerId&&e.pointerType!=='touch'&&
        e.timeStamp-tap.timeStamp<500&&hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<=5)gesture?.('fire');
    tap=null;
  });
  watch('wheel',e=>zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?.03:.0011),-.35,.35))));
  watch('dblclick',reset);
  function clear(){
    setRideView(null);
    for(const id of pointers.keys())if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
    pointers.clear();
  }
  function frameEscape(side){
    dragAngle=-side*1.12;
    pitchWish=.38;
    scaleWish=.47;
    rest=3;
  }
  return {begin,frame,clear,face,frameEscape};
}
