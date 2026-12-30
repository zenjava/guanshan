import * as T from 'three';
import { sculpt, sides, tau, v, lerp, smoothstep, clamp, knee } from './ride-beast-mesh.js';
import { saddle } from './ride-beast-saddle.js';
import { dragonHead } from './ride-beast-crown.js';
import { mountSkin } from './ride-beast-render.js';
import { registerMountBounds } from './ride-shadow.js';

// Cloud scroll, claws and antler silhouettes informed by the Nine Dragon
// Screen in Beijing and Chen Rong's 1244 scroll. All meshes and maps are
// generated here and the mount has no network dependencies.
// https://www.dpm.org.cn/explore/building/236477.html
// https://www.mfa.org/media/video/9121
const { PI, cos, sin, sqrt, abs, floor, exp }=Math;
const jade=0x267a65, teal=0x14483e, pearl=0xc5af79, gilt=0xd1a35e;
const crest=0xc97429, roots=0x853e1d, ivory=0xe4c38b;
const tip=t=>.024+.976*(1-smoothstep(t,.03,1));
const length=40, saddleIndex=28, step=.25;
const center=z=>1.247+.789*smoothstep(z,1.089,3.07)-.733*smoothstep(-z,1.852,7.32)
  +.085*exp(-((z+1.48)**2)/.36)-.084*exp(-((z+3.06)**2)/.86);
const radius=z=>(.396+.044*cos(z*1.667)*smoothstep(abs(z),.57,1.34)
  +.089*exp(-((abs(z)-1.409)**2)/.157))*
  lerp(1,.119,smoothstep(-z,1.12,7.5))*lerp(1,.785,smoothstep(z,1.74,2.62));
const hue=(a,b,t)=>new T.Color(a).lerp(new T.Color(b),t);

function scales() {
  // A periodic 4 × 6 sheet. Each successive row overlaps at a half-scale
  // offset, with a shallow central keel, a lower bezel and a pearly rim.
  const n=192, pigment=new Uint8Array(4*n*n), relief=new Uint8Array(pigment.length);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++) {
    const x=i/n*4,y=j/n*6;
    let u,h,row;
    for(let b=0;b<=1;b++) {
      row=floor(y)-b;
      const t=x+row*.5;
      u=2*(t-floor(t)-.5);
      h=y-row-.69*(1-sqrt(1-u*u));
      if(h>=0)break;
    }
    const seam=smoothstep(h,0,.166), rim=seam*(1-smoothstep(h,.148,.331));
    const sheen=exp(-.71*u*u)*(1-.403*h);
    const grain=.032*sin(65*u+4*cos(7*h))+.057*cos(37*h-1.76*abs(u));
    const fleck=.107*cos(row*PI+floor(x+row*.5)*PI*.5);
    const gloss=clamp(.025+seam*(.304+.59*sheen+grain+fleck)+.463*rim,0,1.08);
    const m=4*(i+j*n);
    pigment[m]=clamp(186*gloss+78*rim,0,255);
    pigment[m+1]=clamp(236*gloss+17*rim,0,255);
    pigment[m+2]=clamp(245*gloss-11*rim,0,255);
    pigment[m+3]=255;
    const height=clamp(255*seam*(.23+.85*sheen+.039*cos(u*PI*2)+grain),0,255);
    relief[m]=relief[m+1]=relief[m+2]=height;relief[m+3]=255;
  }
  function map(data) {
    const t=new T.DataTexture(data,n,n);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.generateMipmaps=true;
    t.anisotropy=4;
    t.minFilter=T.LinearMipmapLinearFilter;
    t.magFilter=T.LinearFilter;
    t.needsUpdate=true;
    return t;
  }
  return {map:map(pigment),bumpMap:map(relief),bumpScale:.029,roughness:.39,metalness:.159};
}

function body(kit,bones) {
  const {grid,vertex,strand}=kit;
  const bind=(x,y,z)=>{
    const q=clamp(saddleIndex+z/step,0,length);
    const k=Math.min(length-1,floor(q));
    return [bones[k],bones[k+1],q-k];
  };
  // Finer scales on the taper of the tail. Rings on the ventral shield
  // catch glancing light as the dragon banks away from the camera.
  const sections=168, count=32;
  grid(count,sections,0,(u,t)=>{
    const z=t*10-7, theta=tau*u, side=cos(theta), up=sin(theta);
    const r=radius(z), c=center(z);
    const skin=bind(0,0,z);
    const x=side*r*(1-.069*up),y=c+up*r*(1+.036*cos(2*theta));
    const ao=.951+.113*up+.125*sin(3*z+.3*side)+.081*cos(z*21+6*up);
    const color=hue(0x8dad6e,0x1c786a,smoothstep(up,-.718,.3));
    color.lerp(new T.Color(0x0b3b48),smoothstep(up,.32,.94)*.82);
    vertex(skin,color,x,y,z,u*6,z*(1.377+.04*abs(z)),ao);
  });
  const strip=(a,z,r)=>[r*sin(a),center(z)-r*cos(a)*.988,z];
  grid(9,sections,1,(u,t)=>{
    const z=t*10-7, angle=1.763*(u-.5);
    const r=radius(z);
    const fold=sin(tau*t*45+cos(angle*3));
    vertex(bind,hue(0x734c21,pearl,.618+.349*fold),...strip(angle,z,r*1.087+.008*fold),u,t,.752+.19*cos(angle*3));
  },false);
  for(const s of sides) {
    const row=[];
    for(let k=0;k<=50;k++) {
      const z=k*.2-7;
      row.push(strip(s*.876,z,radius(z)*1.091));
    }
    strand(bind,gilt,row,.011,{shape:t=>.36+.64*smoothstep(t,0,.43),steps:60,mat:2});
    // Low, overlapping scapular plates project from the scaled skin.
    // Their uneven free edges pick up the sun as the spine turns.
    for(let j=0;j<2;j++)for(let k=0;k<60;k++){
      const origin=2.778-k*.146+j*.071;
      const angle=.565+j*.285+.057*cos(k*.93);
      const color=hue(0x124f46,0x3b8a6d,.22+.18*sin(k*1.926));
      grid(4,2,1,(u,t)=>{
        const a=angle+(u-.5)*.486*(.589+.411*t);
        const z=origin-.173*(1-t)*(1-.74*(u-.5)**2);
        const r=radius(z)*(1.029+.031*sin(PI*u)-.085*t*t);
        const p=[s*r*cos(a)*(1-.069*sin(a)),center(z)+r*sin(a)*(1+.036*cos(2*a)),z];
        vertex(bind,t===0?hue(color,0xb3a662,.285):color,...p,u,t,.676+.308*sin(u*PI));
      },false,s<0);
    }
  }
  // Overlapping gold-edged dorsal sails. The saddle has a clear mounting
  // area between the neck and the first dorsal spine.
  for(let i=0;i<52;i++) {
    const z=2.935-i*.179;
    if(z<.935&&z>-.546)continue;
    const h=radius(z), y=center(z)+h*.925;
    const h1=h*(.679+.193*sin(3.61*z)+.136*cos(i*1.981));
    const anchor=bind(0,0,z);
    const path=[[0,y-.056,z+.059],[0,y+.063,z-.067],[.02*cos(i),y+.69*h1,z-.207],
      [.059*sin(i),y+h1,z-.373-.09*cos(i*.979)]];
    strand(anchor,i%3?crest:roots,path,.055,{depth:.105,n:7,steps:6,shape:tip,shade:t=>.48+.61*t,
      paint:(p,t,u)=>hue(roots,0xd3913d,.175+.76*t+.065*cos(5*u))});
    for(const s of sides) {
      const edge=path.map(([x,y,z],j)=>[x+s*.032*(1-j/3),y+.018,z+.025]);
      strand(anchor,gilt,edge,.009,{n:5,shape:tip,mat:2});
    }
    if(i%2===0)for(const s of sides) {
      const k=[s*h*.575,y-h*.179,z];
      strand(anchor,0x487960,[k,[s*h*.739,y-h*.098,z-.146],[s*h*.873,y-h*.071,z-.266]],
        .041,{shape:tip,n:6,mat:2,paint:(p,t,u)=>hue(teal,0xc3ac6a,.27+.67*t)});
    }
  }
  const tail=bones[0];
  // Split flame-shaped silk at the end of the tail.
  for(let i=0;i<15;i++) {
    const a=tau*i/15,c=cos(a),s=sin(a),d=.869+.211*cos(i*11);
    const path=[[0,center(-7),-6.946],[c*.081,.529+s*.07,-7.137],
      [c*.283,.596+s*.197,-7.356],[c*.234,.64+s*.25,-7.581],[c*.397,.769+s*.325,-7-d]];
    strand(tail,[0xd79748,0xa65424,0x467b5b,0xe3ac62][i%4],path,.069,
      {n:7,steps:9,depth:.042,shape:t=>.04+.96*sin(PI*t)**.64,shade:t=>.413+.661*t});
  }
}

function foot(kit,bones,s,fore,i) {
  const {bone,loft,oval,strand,ring}=kit;
  const rest=fore?1.404:-1.404, out=fore?-.361:.341;
  const parent=bones[saddleIndex+(fore?6:-6)];
  const x=s*.465;
  const a=bone('Upper limb',s*.271,1.173,rest);
  const b=bone('Elbow',s*.564,.671,rest+out);
  const c=bone('Wrist',x,.218,rest);
  const A=a.userData.home,B=b.userData.home,C=c.userData.home;
  const start=A.clone().sub(parent.userData.home);
  const high=Math.hypot(B.y-A.y,B.z-A.z), low=Math.hypot(B.y-C.y,B.z-C.z);
  const blend=(x,y)=>y>.893?[a,parent,smoothstep(y,.921,1.208)]:
    y>.423?[b,a,smoothstep(y,.581,.763)]:[c,b,smoothstep(y,.16,.303)];
  const rows=[];
  for(let j=0;j<=16;j++) {
    const u=j/16;
    const p=u<.5?A.clone().lerp(B,2*u):B.clone().lerp(C,2*u-1);
    const r=lerp(fore?.185:.219,.063,u)+.021*sin(4*PI*u)+.028*exp(-((u-.49)**2)/.003);
    rows.push([p.x+sin(PI*u)*s*.026,p.y,p.z,r,r*(1.165+.151*cos(5*u))]);
  }
  loft(blend,jade,rows,{n:18,uvScale:1.72,paint:(p,t,u)=>
    hue(0x115452,0x508660,.5+.248*sin(13*t)+.213*sin(tau*3*u+5*t))});
  for(let k=0;k<3;k++){
    const dz=(k-1)*.069;
    const tendon=[[s*.383,1.183,rest+dz],[s*.549,.99,rest+.113*(fore?-1:1)+dz],
      [s*.631,.821,rest+out*.84+dz],[s*.657,.693,rest+out+dz]];
    strand(blend,k===0?0x336849:0x234b40,tendon,.028,{n:6,steps:6,shape:t=>.058+.921*sin(PI*t)});
  }
  // Smaller carpal scales are separated from the articulated digits by
  // a chased cuff. Every digit has an individual knuckle and a curved nail.
  loft(c,jade,[
    [x,.222,rest-.067,.026,.031],[x,.186,rest-.038,.089,.074],
    [x,.144,rest+.047,.147,.102],[x,.108,rest+.13,.152,.074],
    [x,.099,rest+.198,.126,.039],[x,.095,rest+.226,.096,.013]
  ],{n:16,uvScale:3,paint:(p,t,u)=>hue(teal,0x68774b,.279+.185*cos(4*t))});
  ring(c,0x7f4f22,[x,.272,rest],.09,.017,[0,1,0]);
  ring(c,gilt,[x,.279,rest],.094,.009,[0,1,0]);
  ring(c,0xaf7b35,[x,.242,rest],.082,.008,[0,1,0]);
  for(let j=0;j<4;j++) {
    const dx=(j-1.5)*.079,taperZ=.415-.058*abs(j-1.5);
    const knots=[[x+.65*dx,.155,rest+.061],[x+dx,.137,rest+.132],
      [x+1.191*dx,.125,rest+taperZ-.165],[x+1.295*dx,.081,rest+taperZ-.128],
      [x+1.411*dx,.092,rest+taperZ-.093]];
    strand(c,0x496242,knots,.048,{n:7,shape:t=>1-.31*t+.138*cos(4*PI*t),
      paint:(p,t,u)=>hue(0x265842,0x8e703f,t*.91)});
    oval(c,0x486242,knots[2],[.046,.052,.055],1,8,5);
    strand(c,ivory,[knots[4],[x+1.571*dx,.118,rest+taperZ-.04],[x+1.653*dx,.075,rest+taperZ+.013],
      [x+1.587*dx,.007,rest+taperZ+.019]],.038,
      {n:7,shape:tip,paint:(p,t,u)=>hue(0x6a3d23,ivory,.041+.889*t)});
  }
  strand(c,pearl,[[x,.151,rest-.06],[x+s*.077,.112,rest-.147],[x+s*.072,.026,rest-.169]],.052,{shape:tip});
  for(let j=0;j<4;j++) {
    const offset=j*.036;
    strand(b,j%2?gilt:crest,[[s*.577,.677,rest+out],[s*(.616+offset),.68+offset,rest+out-.185],
      [s*(.693+offset),.734+offset,rest+out-.293],[s*.706,.735+offset,rest+out-.39-.07*cos(i+j)]],
      .034,{shape:tip,shade:t=>.329+.714*t});
  }
  const hip=v(),elbow=v(),toes=v(),dir=v(),ax=B.clone().sub(A).normalize(),bx=C.clone().sub(B).normalize();
  return (phase,delay,air,amount,stride,contact,suspension,time,pivot)=>{
    hip.copy(start).applyQuaternion(parent.quaternion).add(parent.position);
    let p=phase-delay;
    p-=floor(p);
    const u=clamp((p-contact)/(1-contact),0,1);
    const swing=sin(PI*u)*amount;
    const progress=(p<contact?.5-p/contact:smoothstep(u,0,1)-.5)*amount;
    const sweep=progress*stride*contact,travel=sweep*(1-abs(pivot)-pivot*s*.21);
    const float=sin(3*time+rest*1.8+s);
    const reach=high+low-.012;
    const y=lerp(.218+.316*swing+suspension,hip.y-.487+.099*float,air);
    const length=sqrt(Math.max(.022,reach*reach-(y-hip.y)**2));
    toes.set(x+hip.x-A.x+sweep*pivot*(fore?.417:-.417),y,
      hip.z+clamp(lerp(travel,-.59+.098*float,air),-length,length));
    knee(elbow,hip,toes,high,low,fore?-1:1);
    elbow.x+=s*(.18+.161*air);
    a.position.copy(hip);b.position.copy(elbow);c.position.copy(toes);
    a.quaternion.setFromUnitVectors(ax,dir.subVectors(elbow,hip).normalize());
    b.quaternion.setFromUnitVectors(bx,dir.subVectors(toes,elbow).normalize());
    c.rotation.set(lerp(.433*swing,1.84+.166*float,air),.231*s,air*s*.17);
    return toes;
  };
}

// The tail extends well beyond both axles. Six extra probes under the tail
// lift it clear of a bank as the front feet descend onto the road. This is
// local pose correction only and never pushes the mount into the air.
function tailClearance(group,spine,rest) {
  const probe=v(),up=v(),target=new Float32Array(7),rise=new Float32Array(25);
  const depth=rest.map(p=>radius(p.z)+.156);
  let raised=false;
  return (dt,state,reset)=>{
    const sample=state.groundHeight;
    const active=sample&&(!state.flying||state.altitude<8);
    if(reset){rise.fill(0);raised=false}
    if(!active&&!raised)return;
    if(active) {
      up.set(0,1,0).applyQuaternion(group.quaternion);
      for(let i=0;i<=20;i+=4) {
        const z=rest[i].z;
        probe.copy(spine[i].position);
        probe.z=z-(i===0?.649:0);
        probe.y-=depth[i];
        probe.applyQuaternion(group.quaternion).add(group.position);
        const floor=sample(probe.x,probe.z);
        target[i/4]=Number.isFinite(floor)?clamp((floor-probe.y)/Math.max(.56,up.y),0,4):0;
      }
    } else target.fill(0);
    const lift=reset?1:1-exp(-22*dt),settle=reset?1:1-exp(-8*dt);
    raised=false;
    for(let i=23;i>=0;i--) {
      const k=i>>2;
      const wish=lerp(target[k],target[k+1],(i%4)*.25);
      const change=wish>rise[i]?lift:settle;
      const offset=lerp(rise[i],wish,change);
      rise[i]=clamp(offset,Math.max(0,rise[i+1]-.134),rise[i+1]+.169);
      if(rise[i]>.00001)raised=true;
      spine[i].position.y+=rise[i];
    }
  };
}


export function createRideModel() {
  const kit=sculpt('青龙');
  const spine=[];
  for(let i=0;i<=length;i++) {
    const z=(i-saddleIndex)*step;
    spine.push(kit.bone('Spine '+i,0,center(z),z));
  }
  body(kit,spine);
  const head=dragonHead(kit,spine[length]);
  const legs=[foot(kit,spine,1,true,0),foot(kit,spine,-1,true,1),
    foot(kit,spine,1,false,2),foot(kit,spine,-1,false,3)];
  const mounted=saddle(kit,spine[saddleIndex],1.7,0,true);
  const skin=kit.finish(scales());
  mountSkin(skin,1.85,-1.81,8.7);
  registerMountBounds(skin);
  const muzzle=new T.Object3D();
  muzzle.name='神龙 · 吐息';
  muzzle.position.set(0,-.185,1.228);
  skin.getObjectByName('Crown').add(muzzle);
  let roar=0;

  const rest=spine.map(b=>b.userData.home);
  const tangent=rest.map((p,i)=>v().subVectors(rest[Math.min(i+1,length)],rest[Math.max(0,i-1)]).normalize());
  const boneLengths=rest.map((p,i)=>i>0?p.distanceTo(rest[i-1]):0);
  // Offsets are fixed in bind space. A single phase pair drives the full
  // wave without re-evaluating every segment's sine, cosine and envelopes.
  const shape=rest.map(({z})=>{
    const neck=smoothstep(z,.531,3.13),tail=smoothstep(-z,.863,7);
    const x=z*.893+.27*sin(z*2.06),y=z*.827;
    return {tail,arc:.039*abs(z)+.911*tail+.112*neck,steer:.166*neck-.581*tail,
      nod:.039*neck,rise:.247*neck+.724*tail,sx:sin(x),cx:cos(x),sy:sin(y),cy:cos(y),
      rollSin:sin(z*.791),rollCos:cos(z*.791)};
  });
  const normal=v(), swing=new T.Quaternion(),bank=new T.Quaternion(),axis=v(0,0,1);
  const clearTail=tailClearance(kit.group,spine,rest);
  let flight=0,progress=0,wave=0,motion=0,turn=0,rate=0,climb=0,lastState;
  function update(dt,state) {
    const {speed,steer,time}=state;
    const reset=state!==lastState&&time===0&&!state.flying;
    if(reset)flight=progress=wave=motion=turn=rate=climb=0;
    lastState=state;
    const response=1-exp(-dt*6.72);
    flight=lerp(flight,state.flying?1:0,response);
    rate=lerp(rate,abs(speed),response);
    climb=lerp(climb,clamp((state.climb||0)/47,-1,1),response);
    const pivot=steer*(1-smoothstep(abs(speed),.11,1.57))*(1-flight);
    motion=lerp(motion,smoothstep(abs(speed)+abs(pivot)*1.55,.05,1.91),response);
    turn=lerp(turn,steer,response);
    const airflow=clamp(.21*flight+.51*abs(climb)+.79*smoothstep(rate,.7,63),0,1);
    const stride=clamp(1.66+.325*rate,1.7,8.89);
    const contact=clamp(1.181/stride,.133,.617);
    progress+=clamp((speed+abs(pivot)*1.55)/stride,-3.16,3.16)*dt;
    progress-=floor(progress);
    wave+=dt*(1.3+.97*flight+1.97*airflow+motion*.69);
    wave%=tau;
    const waveSin=sin(wave),waveCos=cos(wave),range=.291+.279*motion+.426*flight;
    const tailOffset=flight*(.118-.56*climb)+(1-flight)*.093;
    const lift=.083*flight*waveSin+.018*cos(time*1.811)+
      (1-flight)*.044*sin(tau*progress*2)*motion;
    // Centripetal travelling wave. Keep the saddle quiet, then increase
    // lateral and vertical excursion towards the tail as the paws tuck in.
    for(let i=0;i<=length;i++) {
      const pos=spine[i].position,r=shape[i];
      const sway=waveSin*r.cx+waveCos*r.sx;
      const tilt=waveCos*r.cy-waveSin*r.sy;
      pos.x=r.arc*range*sway+turn*r.steer;
      pos.y=rest[i].y+lift+r.nod*sway+r.tail*tailOffset+
        tilt*(flight*r.rise+(1-flight)*r.tail*.098);
      pos.z=0;
    }
    clearTail(dt,state,reset);
    // Restore the arclength between every pair of vertebrae so the skin,
    // ornament and saddle do not slide in and out of one another.
    for(const s of sides) {
      for(let i=saddleIndex+s;i>=0&&i<=length;i+=s) {
        const p=spine[i].position, q=spine[i-s].position, len=boneLengths[Math.max(i,i-s)];
        p.z=q.z+s*sqrt(Math.max(.008,len*len-(p.x-q.x)**2-(p.y-q.y)**2));
      }
    }
    for(let i=0;i<=length;i++) {
      const b=spine[i];
      normal.subVectors(spine[Math.min(i+1,length)].position,spine[Math.max(0,i-1)].position).normalize();
      if(flight<1e-8)b.quaternion.setFromUnitVectors(tangent[i],normal);
      else {
        swing.setFromUnitVectors(tangent[i],normal);
        bank.setFromAxisAngle(axis,flight*.087*(waveSin*shape[i].rollCos+waveCos*shape[i].rollSin));
        b.quaternion.multiplyQuaternions(swing,bank);
      }
    }
    state.stridePhase=progress;
    state.stance=contact;
    const contacts=state.contacts??=[0,.5,.5,0];
    const feet=state.feet??=[];
    for(let i=0;i<legs.length;i++)
      feet[i]=legs[i](progress,contacts[i],flight,motion,stride,contact,clamp(state.suspension?.[i]??0,-.27,.39),time,pivot);
    roar=Math.max(0,roar-dt);
    head(time,turn,flight,airflow,climb,smoothstep(roar,.01,.31));
  }
  return {...mounted,update,muzzle,charge(){roar=.52}};
}
