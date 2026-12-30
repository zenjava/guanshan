import * as T from 'three';
import {buildVisitor,walkingOutfit} from '../../player/rendering/walker-visitor.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createRideModel} from '../../rides/rendering/ride-dragon.js';
import {createRider} from '../../rides/rendering/rides-rider.js';

const {sin,cos,PI}=Math;
const Y=new T.Vector3(0,1,0),X=new T.Vector3(1,0,0),v=new T.Vector3(),q=new T.Vector3();
function kit(){
  const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,32,20);
  const cylinder=new T.CylinderGeometry(1,1,1,14);
  const materials=new Map();
  function add(parent,geo,color,x,y,z,a=1,b=1,c=1){
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({
      color,roughness:.36,metalness:color===0x17292e?.26:.08,
    }));
    const m=new T.Mesh(geo,materials.get(color));
    m.position.set(x,y,z);m.scale.set(a,b,c);
    parent.add(m);return m;
  }
  const oval=(p,c,...args)=>add(p,ball,c,...args);
  const box=(p,c,...args)=>add(p,cube,c,...args);
  function pipe(p,c,x,y,z,u,b,w,r){
    v.set(x,y,z);q.set(u,b,w);q.sub(v);
    const m=add(p,cylinder,c,(x+u)/2,(y+b)/2,(z+w)/2,r,q.length(),r);
    m.quaternion.setFromUnitVectors(Y,q.normalize());return m;
  }
  return {add,oval,box,pipe};
}
// A rigid section needs one batch per finish, regardless of the number of
// vents and fasteners. Rotating thrusters remain independent assemblies.
function weld(group){
  const bins=new Map();
  for(const part of [...group.children]){
    if(!part.isMesh)continue;
    part.updateMatrix();
    if(!bins.has(part.material))bins.set(part.material,[]);
    bins.get(part.material).push(part.geometry.clone().applyMatrix4(part.matrix));
    part.removeFromParent();
  }
  for(const [finish,geometries] of bins){
    group.add(new T.Mesh(mergeGeometries(geometries,false),finish));
    for(const g of geometries)g.dispose();
  }
}
function submarine(){
  const {oval,pipe,box,add}=kit();
  const root=new T.Group();
  root.name='青潭 · 探索号潜艇';
  const yellow=0xe7a528,dark=0x17292e,grey=0x879897,glass=0x153d47;
  const ink=0x0a171f,ivory=0xe3e5cd,orange=0xe5642b,steel=0x475761;
  // Two matching half shells share a clean seam at the equator.
  add(root,new T.SphereGeometry(1,56,20,0,2*PI,PI*.5,PI*.5),dark,0,.01,0,1.16,1.2,2.94);
  const body=add(root,new T.SphereGeometry(1,56,20,0,2*PI,0,PI*.5),yellow,0,.01,0,1.16,1.11,2.94);
  body.material.roughness=.46;
  const seam=add(root,new T.TorusGeometry(1,.025,8,80),steel,0,.01,0,1.163,2.94,.94);
  seam.rotation.x=PI*.5;
  const dome=oval(root,glass,0,.22,1.43,.93,.9,1.43);
  dome.material.roughness=.09;dome.material.metalness=.31;
  const circular=(x,y,z,r,sw,color)=>add(root,new T.TorusGeometry(r,sw,9,38),color,x,y,z);
  circular(0,.21,2.23,.764,.046,dark);
  circular(0,.21,2.26,.721,.015,grey);
  const belt=(z,w,c)=>{
    const profile=Math.sqrt(1-(z/2.94)**2);
    const ring=circular(0,-.027,z,1,w,c);
    ring.scale.set(profile*1.159,profile*1.159,1);
  };
  for(const z of [-1.385,0,1.355]){
    belt(z,.043,dark);belt(z-.03,.018,grey);
  }
  belt(-1.96,.065,ivory);belt(-2.07,.087,orange);
  for(let i=0;i<20;i++){
    const a=PI*i/10;
    pipe(root,grey,.754*cos(a),.21+.754*sin(a),2.26,.754*cos(a),.21+.754*sin(a),2.29,.017);
  }
  pipe(root,dark,0,.85,-.5,0,1.16,-.5,.53);
  pipe(root,yellow,0,1.15,-.5,0,1.22,-.5,.48);
  circular(0,1.237,-.5,.36,.022,grey).rotation.x=PI*.5;
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    pipe(root,dark,.41*sin(a),1.21,-.5+.41*cos(a),.41*sin(a),1.241,-.5+.41*cos(a),.024);
  }
  for(const s of [-1,1]){
    pipe(root,grey,.54*s,.86,-1.32,.54*s,1.139,-1.22,.028);
    pipe(root,grey,.54*s,1.139,-1.22,.54*s,1.139,.94,.028);
    pipe(root,grey,.54*s,1.139,.94,.54*s,.842,1.14,.028);
    pipe(root,steel,.54*s,1.139,-.096,.54*s,.89,-.096,.023);
  }
  pipe(root,grey,0,1.21,-.5,0,1.76,-.5,.055);
  pipe(root,grey,0,1.74,-.5,0,1.74,-.21,.064);
  oval(root,dark,0,1.74,-.22,.067,.067,.071);
  const propellers=[];
  for(const s of [-1,1]){
    box(root,yellow,s*1.225,.031,-1.644,.82,.109,.61).rotation.y=s*.22;
    box(root,dark,s*.73,-1.175,-.08,.14,.118,3.27);
    for(const a of [-1,1]){
      pipe(root,grey,s*.65,-.55,a*1.01,s*.73,-1.17,a*1.13,.057);
      pipe(root,dark,s*.94,.035,a*.71,s*1.146,.035,a*.71,.324);
      pipe(root,glass,s*1.13,.035,a*.71,s*1.18,.035,a*.71,.247);
      const ring=circular(s*1.187,.035,a*.71,.258,.034,grey);
      ring.rotation.y=PI*.5;
      for(let j=0;j<10;j++){
        const w=j*PI*.2,y=.035+.298*sin(w),z=a*.71+.298*cos(w);
        pipe(root,ivory,s*1.14,y,z,s*1.17,y,z,.016);
      }
    }
    for(let i=0;i<8;i++){
      const z=-1.09+i*.102;
      const x=1.16*Math.sqrt(1-(z/2.94)**2-(.57/1.11)**2);
      box(root,ink,s*x,.58,z,.051,.182,.056).rotation.z=-s*.53;
    }
    pipe(root,dark,.73*s,-1.175,1.52,.73*s,-.99,1.84,.072);
    pipe(root,grey,.73*s,-1.175,1.49,.73*s,-1.175,-1.65,.071);
    pipe(root,steel,.73*s,-1.175,-1.65,.73*s,-1.02,-1.82,.07);
    const x=s*1.43;
    pipe(root,dark,x,0,-1.15,x,0,-2.55,.31);
    pipe(root,yellow,x,0,-1.22,x,0,-2.36,.325);
    circular(x,0,-2.57,.388,.066,dark);
    circular(x,0,-2.33,.324,.034,steel);
    circular(x,0,-2.575,.421,.02,grey);
    circular(x,0,-2.136,.322,.022,ivory);
    circular(x,0,-1.401,.321,.027,steel);
    pipe(root,ink,x,0,-2.49,x,0,-2.58,.315);
    for(let i=0;i<12;i++){
      const a=i*PI/6,b=x+.392*sin(a),c=.392*cos(a);
      pipe(root,grey,b,c,-2.614,b,c,-2.646,.018);
    }
    const rotor=new T.Group();
    root.add(rotor);rotor.position.set(x,0,-2.626);
    for(let i=0;i<7;i++){
      const a=i*2*PI/7;
      oval(rotor,grey,sin(a)*.19,cos(a)*.19,0,.059,.132,.024).rotation.set(.16,.12,-a+s*.26);
    }
    oval(rotor,steel,0,0,-.04,.111,.111,.1);
    circular(x,0,-2.634,.309,.013,steel);
    oval(rotor,grey,0,0,-.126,.054,.054,.031);
    weld(rotor);
    propellers.push(rotor);
    pipe(root,dark,s*.8,-.43,1.48,s*.8,-.43,2.17,.172);
    const lamp=oval(root,0xfff9df,s*.8,-.43,2.17,.145,.145,.051);
    lamp.material.emissive.setHex(0xfff6d2);lamp.material.emissiveIntensity=2;
    const lampTip=oval(root,s>0?0x2ceed2:0xff552c,s*1.436,0,-1.11,.155,.155,.068);
    lampTip.material.emissive.copy(lampTip.material.color);
  }
  pipe(root,dark,0,.788,-1.65,0,.955,-1.65,.126);
  const brake=oval(root,0xf2552e,0,.973,-1.65,.101,.126,.101);
  brake.material.emissive.setHex(0xd5320a);
  pipe(root,steel,0,-.13,-2.62,0,-.13,-3.06,.36);
  pipe(root,ink,0,-.13,-3.038,0,-.13,-3.079,.28);
  circular(0,-.13,-3.076,.314,.019,grey);
  for(let i=-3;i<=3;i++){
    const width=.5*Math.sqrt(1-(i*.068/.27)**2);
    box(root,steel,0,-.13+i*.068,-3.092,width,.017,.03);
  }
  for(const s of [-1,1]){
    const led=box(root,0x8de7eb,s*.56,.38,-2.073,.196,.042,.083);
    led.material.emissive.setHex(0x8cdbfe);led.material.emissiveIntensity=1.61;
    led.rotation.y=-.74*s;
  }
  weld(root);
  return {root,pose(dt,t,speed){
    for(let i=0;i<2;i++)propellers[i].rotation.z+=dt*(4+speed*1.36)*(i?1:-1);
    brake.material.emissiveIntensity=sin(t*5)>.76?2.8:.15;
  }};
}
function swimmer(){
  const {box,oval,pipe}=kit();
  const root=new T.Group(),rig=buildVisitor(r=>walkingOutfit({...r,webbing:r.bag})),pivot=new T.Group(),pack=new T.Group();
  const {mesh,limbs,chest,head,torso,neck,hips,bag}=rig;
  root.name='青潭 · 泅渡与潜水';
  root.add(pivot);pivot.add(mesh);mesh.position.y=-.94;
  mesh.frustumCulled=false;
  chest.add(pack);
  const navy=0x10262d,amber=0xe79b37;
  for(const s of [-1,1]){
    pipe(pack,navy,s*.085,-.31,-.23,s*.085,.071,-.23,.081);
    pipe(pack,amber,s*.085,-.245,-.23,s*.085,.004,-.23,.084);
    oval(pack,navy,s*.085,.076,-.23,.078,.046,.076);
    pipe(pack,0xa9bab7,s*.085,.07,-.23,s*.085,.13,-.23,.023);
    for(const h of [-.211,-.058])pipe(pack,navy,s*.085,h,-.23,s*.085,h+.021,-.23,.088);
    pipe(pack,navy,.079*s,.038,-.17,.119*s,.136,-.019,.027);
    pipe(pack,navy,.119*s,.136,-.019,.115*s,.051,.083,.024);
    pipe(pack,navy,.115*s,.051,.083,.147*s,-.116,.055,.025);
    pipe(pack,navy,.147*s,-.116,.055,.147*s,-.237,-.038,.024);
    pipe(pack,navy,.147*s,-.237,-.038,.112*s,-.238,-.201,.024);
  }
  pipe(pack,navy,.122,.043,.084,-.122,.043,.084,.016);
  weld(pack);
  const mask=new T.Group();head.add(mask);
  box(mask,navy,0,.104,.098,.228,.093,.081);
  for(const s of [-1,1])box(mask,0x6aa39f,s*.051,.105,.143,.087,.068,.028);
  oval(mask,navy,0,.012,.135,.044,.038,.041);
  const fins=limbs.map(({foot})=>box(foot,0x173d43,0,-.069,.216,.142,.038,.398));
  const pole=new T.Group();limbs[0].hand.add(pole);
  pipe(pole,0x78502b,0,.192,0,0,-.23,0,.018);
  const pieces=[];
  for(let i=0;i<10;i++){
    const piece=new T.Group();piece.position.y=i?-.254:-.21;
    (pieces[i-1]||pole).add(piece);
    pipe(piece,i%3===0?0xb05929:0x222a27,0,0,0,0,-.257,0,.011-.00068*i);
    pieces.push(piece);
  }
  const tip=new T.Object3D();tip.position.y=-.255;pieces.at(-1).add(tip);
  pipe(pole,navy,-.05,-.082,.051,.035,-.082,.051,.049);
  const local=new T.Quaternion(),turn=new T.Quaternion(),angleOfRod=new T.Quaternion();
  let stroke=0;
  return {root,tip,get stroke(){return stroke},pose(dt,t,speed,mode,angling){
    const shore=mode==='fishing'||mode==='lake',diving=mode==='dive';
    mask.visible=pack.visible=diving;pole.visible=mode==='fishing';
    bag.scale.setScalar(shore?1:.001);
    for(const fin of fins)fin.visible=diving;
    const effort=Math.min(1,speed/1.86);
    stroke=(stroke+dt*(1.74+effort*2.9))%(PI*20);
    const pulse=stroke;
    pivot.rotation.x=shore?0:diving?1.49:.64+.68*effort;
    pivot.rotation.z=shore?0:sin(pulse)*(.097+.122*effort);
    hips.rotation.y=shore?0:.14*cos(pulse);
    torso.rotation.x=shore?.064:.056;
    chest.rotation.set(shore?.014:-.096,shore?.108:sin(pulse)*.19,0);
    neck.rotation.x=shore?.054:-.46;head.rotation.x=shore?.068:-.23;
    for(const {s,leg,shin,foot,arm,elbow,hand,fingers,tips} of limbs){
      const angle=pulse+(s===1?0:PI);
      leg.rotation.set(shore?-.089:sin(angle*2.7)*.28-.136,0,s*(shore?.123:.092));
      shin.rotation.x=shore?.135:.21+.23*cos(angle*2.7);
      foot.rotation.x=shore?-.046:1.19+.13*sin(angle);
      if(shore){
        arm.rotation.set(pole.visible?-.76+.08*s:-.14,0,s*(pole.visible?-.24:.12));
        elbow.rotation.set(pole.visible?-.91:-.122,0,.036*s);
      }else if(diving){
        arm.rotation.set(-1.91-.54*cos(angle),.18*s,s*(.42+.29*sin(angle)));
        elbow.rotation.set(-.52-.37*sin(angle),0,-s*.5);
      }else{
        const cycle=.36+2.18*effort;
        arm.rotation.set(-.72-.64*effort+cos(angle)*cycle,-s*.24,s*(.65+.55*sin(angle)));
        elbow.rotation.set(-.42-.64*Math.max(0,sin(angle)),0,s*.08);
      }
      hand.rotation.x=-.068;fingers.rotation.x=pole.visible?-.66:-.11;tips.rotation.x=fingers.rotation.x;
    }
    if(pole.visible){
      mesh.updateMatrixWorld(true);pole.parent.getWorldQuaternion(local).invert();
      turn.setFromAxisAngle(Y,root.rotation.y);
      turn.multiply(angleOfRod.setFromAxisAngle(X,-1.86-angling.tilt));
      pole.quaternion.copy(local).multiply(turn);
      for(let i=0;i<10;i++)pieces[i].rotation.x=(i+1)*.016*angling.bend;
    }
  }};
}
function waterDragon(){
  const model=createRideModel(),driver=createRider();
  driver.fit(model,'dragon');
  const root=model.group;
  root.name='青潭 · 驭水神龙';
  const state={flying:true,speed:0,steer:0,time:0,climb:0,accel:0,distance:0,pitch:0,roll:0};
  return {root,pose(dt,t,speed){
    state.time+=dt;state.distance+=dt*speed;state.speed=speed;
    state.roll=root.rotation.z;state.pitch=-root.rotation.x;state.climb=sin(state.pitch)*speed;
    model.update(dt,state);driver.update(state);
  }};
}
export function lakeActors(){
  const built=new Map();
  let current;
  function use(mode,parent){
    const kind=mode==='dragon-dive'?'dragon':mode==='submarine'?'submarine':'swimmer';
    if(!built.has(kind))built.set(kind,kind==='dragon'?waterDragon():kind==='submarine'?submarine():swimmer());
    const actor=built.get(kind);
    if(current!==actor)current?.root.removeFromParent();
    if(parent!==actor.root.parent)parent.add(actor.root);
    current=actor;
    return current;
  }
  return {use,hide(){current?.root.removeFromParent();current=null}};
}
