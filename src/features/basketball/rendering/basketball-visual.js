import * as T from 'three';
import { courtLayout as court, courtToWorld } from '../domain/court-layout.js';
import { netStrands } from './court.js';
import { createBasketballRig } from './basketball-rig.js';

// Map the channels on a sphere, so the eight panels also meet at the poles.
// Both colour and relief are generated once, only after entering the court.
function leather(){
  const w=512,h=256,albedo=new Uint8Array(w*h*4),bump=new Uint8Array(w*h*4);
  let seed=370983;
  for(let j=0,k=0;j<h;j++){
    const a=(j+.5)*Math.PI/h, y=-Math.cos(a), r=Math.sin(a);
    for(let i=0;i<w;i++,k+=4){
      const b=(i+.5)*Math.PI*2/w,x=-r*Math.cos(b),z=r*Math.sin(b);
      const seam=Math.min(Math.abs(x),Math.abs(y),Math.abs(Math.abs(z)-.41-.34*x*x));
      const blend=T.MathUtils.smoothstep(seam,.012,.028);
      const u=(i+(j%2)*.66)*.39,v=j*.43;
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const grain=Math.cos(6.283*u)*Math.cos(6.283*v)*.5+seed/4294967296;
      const stain=.95+.03*Math.sin(28*x+17*z)+.04*Math.cos(34*y-25*x)+.085*grain;
      albedo[k]=25+196*blend*stain;
      albedo[k+1]=19+75*blend*stain;
      albedo[k+2]=17+14*blend*stain;
      bump[k]=bump[k+1]=bump[k+2]=24+blend*(108+grain*51);
      bump[k+3]=albedo[k+3]=255;
    }
  }
  const texture=data=>{
    const tex=new T.DataTexture(data,w,h);
    tex.wrapS=T.RepeatWrapping;
    tex.magFilter=T.LinearFilter;
    tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;
    tex.needsUpdate=true;
    return tex;
  };
  const map=texture(albedo);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:texture(bump),bumpScale:.0013,roughness:.71});
}

function netMotion(){
  const rim=courtToWorld(court.hoops.plusX.center);
  const net=netStrands.map(({position,start,count})=>({
    position, offset:3*start, rest:position.array.slice(3*start,3*(start+count)),
  }));
  let last=0;
  return amount=>{
    if(last===amount||!net.length)return;
    last=amount;
    for(const {position,offset,rest} of net){
      const p=position.array;
      if(amount===0){p.set(rest,offset);continue}
      for(let i=0;i<rest.length;i+=3){
        const x=rest[i],y=rest[i+1],z=rest[i+2];
        const t=Math.max(0,Math.min(1,(rim.y-y)/.384));
        const pull=amount*t,flare=pull*(.48-.24*t);
        p[offset+i]=x+(x-rim.x)*flare+.038*pull;
        p[offset+i+1]=y-.096*pull;
        p[offset+i+2]=z+(z-rim.z)*flare-.012*pull;
      }
    }
    // All strands are interleaved only with the rim, which never moves.
    const first=net[0],end=net.at(-1);
    first.position.addUpdateRange(first.offset,end.offset+end.rest.length-first.offset);
    first.position.needsUpdate=true;
  };
}

function softShadow(){
  const c=document.createElement('canvas');
  c.width=c.height=64;
  const g=c.getContext('2d'), falloff=g.createRadialGradient(32,32,1,32,32,32);
  falloff.addColorStop(0,'#000d');falloff.addColorStop(.48,'#0007');falloff.addColorStop(1,'#0000');
  g.fillStyle=falloff;g.fillRect(0,0,64,64);
  return new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(c),transparent:true,depthWrite:false,color:0x142321,
  }));
}

export function createCourtVisual(scene){
  const root=new T.Group(),ball=new T.Mesh(new T.SphereGeometry(court.ballRadius,48,32),leather());
  const floor=softShadow(),net=netMotion(),players={};
  root.name='观山球场 · 比赛与回放';
  root.position.set(court.center[0],court.floorY,court.center[1]);
  root.rotation.y=court.yaw;
  ball.castShadow=ball.receiveShadow=true;
  floor.rotation.x=-Math.PI/2;
  root.add(ball,floor);
  scene.add(root);
  function character(id){
    const rig=createBasketballRig(id);
    const marker=new T.Mesh(new T.RingGeometry(.418,.446,60,1,Math.PI*.34,Math.PI*1.83),
      new T.MeshBasicMaterial({color:id==='player'?0x80eaff:0xffaf63,transparent:true,opacity:.91,depthWrite:false}));
    marker.rotation.x=-Math.PI/2;
    root.add(rig.group,marker);
    return players[id]={rig,marker};
  }
  function render(frame){
    if(!frame){net(0);root.visible=false;return}
    root.visible=true;
    const poses=frame.actors||frame.poses;
    for(const id of ['player','ai']){
      const pose=poses[id];
      if(!pose&&!players[id])continue;
      const {rig,marker}=players[id]||character(id);
      rig.group.visible=!!pose;
      marker.visible=!!pose&&!frame.replay;
      if(!pose)continue;
      rig.writePose(pose);
      marker.position.set(pose.root.x,.024,pose.root.z);
      marker.rotation.z=pose.heading-Math.PI/2;
    }
    const {p,q}=frame.ball;
    ball.position.copy(p);ball.quaternion.copy(q);
    const height=Math.max(p.y-court.ballRadius,0);
    floor.visible=Math.abs(p.x)<17.42&&Math.abs(p.z)<9.25;
    floor.position.set(p.x,.022,p.z);
    floor.scale.setScalar(.315+height*.18);
    floor.material.opacity=.69/(1+2.2*height);
    net(frame.ball.net||0);
  }
  function dispose(){
    net(0);
    root.removeFromParent();
    for(const {rig,marker} of Object.values(players)){
      rig.dispose();marker.geometry.dispose();marker.material.dispose();
    }
    for(const obj of [ball,floor]){
      obj.geometry.dispose();
      obj.material.map?.dispose();obj.material.bumpMap?.dispose();obj.material.dispose();
    }
  }
  return {render,dispose};
}
