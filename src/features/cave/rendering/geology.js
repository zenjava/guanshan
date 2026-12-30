import * as T from 'three';
import {landmarks} from './chambers.js';
import {kit,painted,tint,randFor} from '../../../world/atlas/rendering/statues/mesh.js';
import {tiles} from '../../../world/graphics/surfaces.js';
import {survey,TAU,extent,SHAFT,trailX,trailY,halls,sideStep,waterY,springDrops,descentTime} from '../domain/survey.js';
import {mineral,spring,dripping} from './mineral.js';
const {cos,sin,abs,hypot,max,min,PI}=Math;
const {lerp:L}=T.MathUtils;
const surveyMesh=(xyz,indices)=>{
  const g=new T.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new T.BufferAttribute(xyz,3));
  g.computeVertexNormals();
  return g;
};
const tintLamp=()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
let glow;
function flareMap(){
  if(glow)return glow;
  const c=document.createElement('canvas');c.width=c.height=128;
  const ctx=c.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  for(const [u,a] of [[0,1],[.1,.86],[.28,.31],[.5,.13],[.8,.026],[1,0]])g.addColorStop(u,'rgba(255,255,255,'+a+')');
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  glow=new T.CanvasTexture(c);return glow;
}
function haze(parent,x,y,z,size,color,intensity=.6){
  const m=new T.SpriteMaterial({color,map:flareMap(),transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,opacity:intensity});
  const s=new T.Sprite(m);s.position.set(x,y,z);s.scale.setScalar(size);
  parent.add(s);
}
const hull=0x493e34,bronze=0x8f6136,steel=0x3a3733;
function lantern(parts,light,group,x,h,z,scale=1){
  const n=8,d=.137*scale;
  parts.pole([x,h-.23*scale,z],[x,h+.22*scale,z],d*.95,steel,n);
  light.pole([x,h-.18*scale,z],[x,h+.15*scale,z],d,0xffd484,n);
  for(const t of [-.205,.171])parts.pole([x,h+t*scale,z],[x,h+(t+.035)*scale,z],d*1.19,bronze,n);
  parts.pole([x,h+.21*scale,z],[x,h+.31*scale,z],d*1.37,steel,n,d*.52);
  for(let j=0;j<4;j++){
    const a=j*PI/2;
    parts.pole([x+d*sin(a),h-.21*scale,z+d*cos(a)],[x+d*sin(a),h+.18*scale,z+d*cos(a)],.014*scale,bronze,5);
  }
  haze(group,x,h,z,scale*2.15,0xff9e32,.7);
}
function boardwalk(group,l,rng){
  const wood=kit(),metal=kit(),light=kit(),end=halls[l].walk+2.1;
  const start=SHAFT-.85,count=Math.ceil((end-start)/.267),step=(end-start)/count;
  for(let j=0;j<count;j++){
    const s=start+(j+.5)*step,x=trailX(l,s);
    const tilt=Math.atan((trailY(s+.08)-trailY(s-.08))/.16);
    const y=trailY(s)-.081;
    wood.block(x,y,-s,3.44,.156,step/cos(tilt)-.006,tint(0xf8c68a,.79+rng()*.48),[tilt,0,0],.53);
    if(j%2===0)for(const sign of [-1,1]){
      const a=x+sign*1.31;
      metal.pole([a,y+.07,-s],[a,y+.083,-s],.024,steel,5);
    }
  }
  for(const sign of [-1,1]){
    // Continuous longitudinal girders and cross ties support the deck
    // even where the rope rail opens over the side steps.
    for(let s=start;s<end-1e-5;s+=.9){
      const next=min(s+.9,end);
      const u=trailX(l,s)+sign*1.31,v=trailX(l,next)+sign*1.31;
      wood.pole([u,trailY(s)-.232,-s],[v,trailY(next)-.232,-next],.145,0x9a755c,6);
    }
    for(let s=SHAFT+.08;s<end-.4;s+=2){
      const x=trailX(l,s),y=trailY(s);
      wood.pole([x+sign*1.53,y-.63,-s],[x+sign*.72,y-.214,-s],.071,0x99653e,6);
      if(sign>0)wood.block(x,y-.26,-s,3.27,.21,.156,0xb88d5b,0,.57);
    }
    // Three low timber treads lead through each break in the handrail.
    for(let s=SHAFT+5.08;s<end;s+=12){
      if(!sideStep(l,s))continue;
      const tilt=Math.atan((trailX(l,s-.9)-trailX(l,s+.9))/1.8);
      for(let i=0;i<3;i++){
        const x=trailX(l,s)+sign*(1.885+i*.33);
        const y=trailY(s)*(.75-.25*i);
        wood.block(x,y-.084,-s,.34,.168,1.93,tint(0xe4b686,1.06-.11*i),tilt,.5);
      }
    }
    let last=null;
    for(let j=0,s=SHAFT+.08;s<end-.4;j++,s+=2){
      const x=trailX(l,s)+sign*1.61,y=trailY(s);
      wood.block(x,y+.103,-s,.147,1.87,.151,tint(0xe4a664,.97),0,.62);
      metal.block(x,y+.95,-s,.17,.09,.17,bronze);
      if(j%3===0)lantern(metal,light,group,x,y+1.19,-s);
      // Two open crossings allow free access to the beach on either side.
      if(last&&j%6!==3){
        const [a,h,b]=last;
        wood.pole([a,h-.213,b],[x,y-.213,-s],.158,0xbb8656,6);
        for(const lift of [.54,.925])metal.path([[a,h+lift,b],[(a+x)/2,(h+y)/2+lift-.076,(b-s)/2],[x,y+lift,-s]],.02,0xb69671,5,5);
      }
      last=[x,y,-s];
    }
  }
  wood.make(painted({map:tiles.wood,normalMap:tiles['wood-n'],roughness:.79}),'勘探栈道 · 油木',group);
  metal.make(painted({metalness:.44,roughness:.58}),'铜扣与护绳',group);
  light.make(tintLamp(),'勘探灯',group);
}
export function liftCar(scene){
  const group=new T.Group();group.name='井筒升降台';scene.add(group);
  const wood=kit(),metal=kit(),light=kit();
  const n=41;
  for(let i=0;i<n;i++){
    const x=(i-(n-1)*.5)*SHAFT*2/n,r=Math.sqrt(SHAFT*SHAFT-x*x);
    wood.block(x,-.127,0,SHAFT*2/n-.006,.25,2*r,tint(0xddad7e,.89+.14*cos(i*1.85)),0,.46);
  }
  for(const r of [SHAFT-.23,SHAFT-.49])metal.ring(0,-.052,0,r,.069,bronze,[PI/2,0,0],80,6);
  metal.pole([0,-.5,0],[0,-.147,0],SHAFT,steel,64);
  for(const sign of [-1,1]){
    const x=sign*3.29,z=-5.03;
    metal.block(x,1.81,z,.28,3.62,.28,hull);
    for(const h of [.19,.83,3.15,3.56])metal.block(x,h,z,.334,.12,.334,bronze);
    lantern(metal,light,group,x-sign*.34,1.79,z,1.26);
    metal.block(x-sign*.22,1.44,z,.66,.08,.31,bronze);
    // The upper ends of the braces sit beneath the guide beams.
    metal.block(sign*4.69,3.695,0,.579,.24,7.25,hull);
    for(const d of [-1,1]){
      metal.block(sign*4.69,3.696,d*3.394,.611,.275,.194,bronze);
      if(d<0)metal.pole([x,3.506,z],[sign*4.69,3.703,-3.551],.151,hull,6);
    }
    for(const t of [-1,1]){
      const a=sign*4.91,b=t*3.52;
      metal.block(a,1.82,b,.36,3.74,.35,steel);
      metal.pole([a,0,b],[a,16,b],.061,bronze,8);
      metal.pole([a,2.9,b],[a-sign*.43,3.68,b],.098,bronze,6);
      metal.block(a,1.65,b,.394,.12,.39,bronze);
    }
  }
  wood.make(painted({map:tiles.wood,normalMap:tiles['wood-n']}),'井架 · 平台',group);
  metal.make(painted({metalness:.39,roughness:.64}),'井架 · 缆索',group);
  light.make(tintLamp(),'矿灯',group);
  return group;
}

function specimen(group,l,x,y,z){
  const stone=kit(),gem=kit(),glow=kit(),color=halls[l].tone,rng=randFor(9912+l);
  stone.rock(x,y+.32,z,.88,.61,.72,0x8a785c,.3,2);
  stone.pole([x,y+.645,z],[x,y+.78,z],.554,0x473825,20,.512);
  stone.ring(x,y+.742,z,.54,.022,0xebbc61,[PI/2,0,0],30,6);
  const shape=halls[l].kind;
  if(shape==='flower'){
    for(let j=0;j<27;j++){
      const a=j*2.399,s=.4+(.68*j/27),r=(j/27)**.54*.46;
      gem.oval(x+r*sin(a),y+1.21-.29*j/27,z+r*cos(a),.096,.294,.068,
        tint(0xa5fde3,.89+.42*rng()),[cos(a)*s,0,-sin(a)*s],9);
    }
    glow.oval(x,y+1.46,z,.17,.146,.145,0xcaffde);
  }else if(shape==='pearl'){
    for(let i=0;i<13;i++){
      const a=i*2.399,r=Math.sqrt(i/13)*.45;
      gem.oval(x+r*sin(a),y+.876,z+r*cos(a),.094,.095,.094,0xc7e2e3,0,12);
    }
    gem.oval(x,y+1.18,z,.266,.26,.262,0xfff9c2,0,26);
  }else if(shape==='drape'){
    gem.sheet(42,14,(u,t)=>{
      const a=u*TAU*2;
      return [x+(u-.5)*.77,y+.75+t*(.69+.132*cos(a+.5)),z+.16*sin(a*2+t)];
    },0xc9eeff);
  }else crystal(gem,x,y+.76,z,.612,color,rng);
  stone.make(painted({metalness:.25}),'岩座',group);
  const items=new T.Group();group.add(items);
  gem.make(painted({emissive:color,emissiveIntensity:.48,metalness:.08,roughness:.18}),'矿物标本',items);
  glow.make(tintLamp(),'结晶',items);
  haze(items,x,y+1.26,z+.22,3.4,color,.43);
  const dots=kit();
  for(let j=0;j<11;j++){
    const a=j*TAU/11;
    dots.oval(.74*sin(a),.15+j*.128,.74*cos(a),.023,.043,.026,color,0,6);
  }
  const halo=dots.make(tintLamp(),'晶尘',items);
  halo.position.set(x,y+.65,z);
  return {items,halo};
}

function crystal(gem,x,y,z,h,color,rng){
  const n=9;
  for(let i=0;i<n;i++){
    const a=i*2.399,r=.16*h*Math.sqrt(i);
    const length=h*(.67+rng()*.91),width=(.102+rng()*.15)*h;
    const origin=[x+r*sin(a),y-.13*h,z+r*cos(a)];
    const end=[x+r*1.74*sin(a),y+length,z+r*1.74*cos(a)];
    const tip=[x+r*1.95*sin(a),y+length+.41*h,z+r*1.95*cos(a)];
    gem.pole(origin,end,width,tint(color,.67+rng()*.42),6,width*.85);
    gem.pole(end,tip,width*.85,tint(color,1.06+rng()*.48),6,.005);
  }
}

function formations(group,l,survey,f,solid,rng){
  const edge=kit(),gems=kit(),room=halls[l];
  let serial=0;
  function spire(x,z,r,h,roof,full=false,near=false){
    const y=roof?survey.vault(x,z):survey.rock(x,z);
    const sign=roof?-1:1,start=y-sign*min(.84,r*.46);
    const seed=rng()*300,shade=.52+rng()*.53;
    const rx=.79+rng()*.58,rz=.67+rng()*.51;
    const axis=(rng()-.5)*.68;
    const n=near?22:8,rows=near?15:6;
    const wet=(!roof&&serial++%8===3);
    const hue=tint(wet?room.tone:room.wall,shade*(.81+.17*rng()));
    const tones=Array.from({length:rows+1},(_,k)=>{
      const v=k/rows;
      return hue.clone().multiplyScalar(.61+.41*v+.11*cos(v*h*1.7+seed)+.08*sin(v*h*7.3));
    });
    edge.sheet(n,rows,(u,v)=>{
      const a=u*TAU;
      const ledge=(.46+.54*cos(h*v*1.27+seed))**2;
      const flare=full?(1.23-.67*sin(PI*v))*(.93+.19*ledge):
        .014+(1-v)**(roof?.68:1.12)*(.88+.24*ledge);
      const ripple=1+.18*sin(4*a+seed+v*1.13)+.085*sin(7*a+2*v+seed)
        +.079*cos(13*a+seed)+.093*sin(v*h*4.13+cos(a*2.))
        +.086*sin(8*a-.146*v*h+seed)*cos(v*h*.216);
      const size=r*flare*ripple;
      return [x+rx*sin(a)*size+axis*r*v,start+sign*h*v,z+rz*cos(a)*size+.18*r*v];
    },(u,v)=>tones[Math.round(v*rows)],roof,[1,1]);
    if(!roof)solid.push({x,z,r:r*max(rx,rz)*.86,h,y});
  }
  function stalactites(x,z,r,h,full=false,near=true){
    const gap=survey.vault(x,z)-survey.rock(x,z);
    spire(x,z,r,full?gap+min(1.31,r*.87):h,false,full,near);
    const m=near?6:2;
    for(let j=0;j<m;j++){
      const a=rng()*TAU,rj=(.28+rng()*.46)*r;
      const xx=x+rj*sin(a),zz=z+rj*cos(a);
      spire(xx,zz,r*(.24+rng()*.19),h*(.42+rng()*.62),false,false,false);
    }
  }
  // Frame the pool with a pair of weathered pillars, asymmetrically
  // offset to keep the walkway, sample and the far arch in sight.
  for(const [x,z,r,h] of [
    [-8.9,-12.3,2.37,11.7],[11.6,-15.1,3.02,15.7],[-13.6,-23.7,4.87,16.1],
    [8.77,-26.4,1.97,9.1],[-5.96,-29.1,2.2,4.8],[6.52,-9.92,1.36,2.28],
    [19.66,-30.01,4.72,17.5],[-19.8,-34.2,4.75,24.4],[16.1,5.68,3.9,7.9],[-13,7.1,2.14,8.3]
  ])stalactites(x,z,r,h,h>15);
  for(let j=0;j<180;j++){
    const a=rng()*TAU,r=18+Math.pow(rng(),1.33)*304;
    const x=sin(a)*r,z=cos(a)*r;
    if(-z<room.walk+12&&abs(x)<18)continue;
    if(r+14>=extent(x,z))continue;
    const width=1.96+rng()*min(6.2,r*.05);
    stalactites(x,z,width,width*(1.47+rng()*2.4),rng()<.23,false);
  }
  // Match each drop's ballistic start to the tip above its own splash.
  for(const [x,z] of springDrops){
    const h=waterY+4.905*descentTime**2;
    const top=survey.vault(x,z)+.25;
    edge.sheet(12,9,(u,v)=>{
      const a=u*TAU,r=(.011+v**1.25*.52)*(1+.09*cos(4*a)+.11*sin(7*a));
      return [x+r*sin(a),L(h,top,v),z+r*cos(a)];
    },room.wall);
  }
  for(let j=0;j<360;j++){
    const a=rng()*TAU,r=9+rng()**1.91*187;
    const x=sin(a)*r,z=cos(a)*r;
    const width=.29+rng()*min(4,r*.061);
    const len=min(2.1+width*(2.6+6*rng()),survey.vault(x,z)-survey.rock(x,z)-6);
    spire(x,z,width,len,true,false,r<22);
  }
  for(let i=0;i<59;i++){
    const x=9.81+sin(.5*i)*3.16-.22*i,z=-16.-i*.71;
    const y=survey.vault(x,z);
    const deep=(l===2?1.82:1.);
    spire(x,z,.52+rng()*.62,min(y-5,(4.9+2.7*sin(i*.63)+rng()*4.49)*deep),true,false,false);
  }
  // Vertical calcite organ pipes meet along a natural transverse arch.
  const depth=room.walk+15+5*l;
  for(let j=-13;j<=13;j++){
    const x=j*1.15,z=-depth+2.9*cos(.29*j);
    const y=survey.rock(x,z),height=survey.vault(x,z)-y;
    const aperture=13.64*(1-l*.043);
    const gap=3+13.4*Math.sqrt(max(0,1-x*x/(aperture*aperture)));
    spire(x,z,1.49+rng()*.812,height-gap,true,false,true);
    if(abs(x)>aperture)stalactites(x,z,1.68,8.22,false,false);
  }
  // Aggregate broken boulders, including near-water scree.
  for(let j=0;j<730;j++){
    const a=rng()*TAU,r=8+rng()**1.87*136,x=sin(a)*r,z=cos(a)*r;
    if(abs(x-trailX(l,-z))<3.65&&-z<room.walk+7.3)continue;
    const width=.09+rng()**2.2*min(4,r*.114),h=width*(.23+.84*rng());
    const y=survey.rock(x,z);
    edge.rock(x,y-.12*h,z,width,h,width*(.58+rng()*.31),tint(room.wall,.38+.77*rng()),
      [rng()*.52,rng()*TAU,rng()*.73],r<22?1:0);
    if(h>.46)solid.push({x,z,r:width*.85,h,y});
  }
  // Each sector has a different abundance and habit of crystals.
  const count=l===3?25:10;
  for(let i=0;i<count;i++){
    const x=(i%2?-1:1)*(4.6+rng()*10),z=-7-rng()*43;
    const h=(.32+rng()**1.9)*(l===3?2.09:.74),y=survey.rock(x,z);
    if(l===4){
      for(let j=0;j<12;j++){
        const angle=rng()*TAU,rad=rng()*1.16,size=.035+.121*rng();
        gems.oval(x+rad*sin(angle),y+.13,z+rad*cos(angle),size,size,size,
          tint(0x96e7f4,.41+rng()*.72),0,7);
      }
    }else crystal(gems,x,y,z,h,room.tone,rng);
    if(h>.46)solid.push({x,z,r:.57*h,h:h*1.7,y});
    if(i<5)haze(group,x,y+h*.86,z,h*5,room.tone,.21);
  }
  edge.make(mineral(f,true),'流石、钟乳与石笋',group);
  gems.make(painted({emissive:room.tone,emissiveIntensity:.18,metalness:.145,roughness:.19}),'矿脉 · '+room.item,group);
}

export function hall(l,f){
  const room=halls[l],world=survey(l,surveyMesh),rng=randFor(6369+l*7851);
  const group=new T.Group(),solid=[],surface=mineral(f);
  group.name=room.name;group.position.y=-room.depth;
  for(const g of [world.floor,world.ceiling,world.walls])group.add(new T.Mesh(g,surface));
  group.add(spring(f),dripping(f));
  formations(group,l,world,f,solid,rng);
  landmarks(group,f,world,l,solid);
  boardwalk(group,l,rng);
  const z=-room.walk,x=trailX(l,-z),y=world.floorAt(x,z);
  const specimenData=specimen(group,l,x,y,z);
  const goal=new T.Vector3(x,y+1.3,z);
  solid.push({x,z,r:.62,h:1.56,y});
  // Coarse 16 m sectors keep contact checks local even in the outer halls.
  const grid=new Map(),cell=(x,z)=>Math.floor(x/16)*128+Math.floor(z/16);
  for(const obstacle of solid){
    const {x,z,r}=obstacle;
    for(let u=Math.floor((x-r-2)/16);u<=Math.floor((x+r+2)/16);u++)
    for(let v=Math.floor((z-r-2)/16);v<=Math.floor((z+r+2)/16);v++){
      const key=128*u+v;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(obstacle);
    }
  }
  return {group,goal,world,...specimenData,
    resolve(p){
      const list=grid.get(cell(p.x,p.z));
      if(list)for(const o of list){
        const dx=p.x-o.x,dz=p.z-o.z,d=hypot(dx,dz),r=o.r+.296;
        if(d<r&&d>.0001){p.x=o.x+dx*r/d;p.z=o.z+dz*r/d}
      }
      const d=hypot(p.x,p.z),r=extent(p.x,p.z)-1.32;
      if(d>r){p.x*=r/d;p.z*=r/d}
    },
    blocked(x,y,z){
      if(hypot(x,z)>extent(x,z)-.76||y<world.floorAt(x,z)+.22||y>world.vault(x,z)-.49)return true;
      return grid.get(cell(x,z))?.some(o=>y<o.h+o.y+.19&&hypot(x-o.x,z-o.z)<o.r+.26)||false;
    }
  };
}

export function shaft(scene){
  const rig=new T.Group();scene.add(rig);rig.userData.fillers=[];
  // On an express ride the interval at every skipped landing must
  // remain sealed, even though its heavy chamber mesh isn't loaded.
  for(let l=1;l<halls.length-1;l++){
    const geom=new T.CylinderGeometry(SHAFT,SHAFT,22.01,48,1,true);
    const wall=new T.Mesh(geom,new T.MeshStandardMaterial({map:tiles.rock,color:0x77848b,side:T.BackSide}));
    wall.position.y=11-halls[l].depth;
    rig.userData.fillers.push(wall);rig.add(wall);
  }
  const skin=kit(),guides=kit(),lanes=kit();
  // The lift cylinder sits between the ceiling of the lower hall and
  // the floor of the next. Omit platforms between stops.
  for(let i=0;i<halls.length-1;i++){
    const hi=-halls[i].depth,lo=-halls[i+1].depth+22;
    skin.sheet(48,Math.round((hi-lo)/6),(u,t)=>{
      const a=u*TAU,y=L(lo,hi,t),r=SHAFT+.11*.5*(1+sin(y*.621+a*7));
      return [r*sin(a),y,r*cos(a)];
    },0x788087,true,[8,(hi-lo)/6]);
    for(let j=0;j<6;j++){
      const a=TAU*(j+.5)/6,x=6.34*sin(a),z=6.34*cos(a);
      guides.pole([x,lo,z],[x,hi,z],.086,bronze,6);
      for(let k=hi-8;k>lo;k-=31){
        const d=1+(k-lo)/(hi-lo),cold=j%2===0;
        lanes.pole([x*.984,k,z*.984],[x*.984,k-1.85*d,z*.984],.112,cold?0x85dbcc:0xffad62,6);
      }
    }
    for(let y=hi-12;y>lo;y-=23)guides.ring(0,y,0,6.39,.097,bronze,[PI/2,0,0],32,5);
  }
  skin.make(painted({map:tiles.rock,normalMap:tiles['rock-n']}),'竖井内壁',rig);
  guides.make(painted({roughness:.63,metalness:.26}),'升降导轨',rig);
  lanes.make(tintLamp(),'井壁灯带',rig);
  return rig;
}
