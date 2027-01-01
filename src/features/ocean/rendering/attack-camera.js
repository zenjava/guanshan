import * as T from 'three';
const {sin,cos,PI}=Math;
const smooth=T.MathUtils.smoothstep;
const V=()=>new T.Vector3();

// A soft, irregular opacity mask shared by the trail, flash and smoke.
// DataTexture keeps the same renderer usable in headless geometry tests.
function vapour(){
  const n=96,bytes=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/48-1,y=j/48-1,r=Math.hypot(x,y);
    const grain=sin(12*x+sin(18*y))*cos(16*y-4*x)+.52*sin(26*x-24*y)*cos(28*y);
    const a=(1-smooth(r+grain*.09,.1,1))*(.75+.14*grain);
    bytes.set([255,255,255,255*a],(j*n+i)*4);
  }
  const map=new T.DataTexture(bytes,n,n);
  map.magFilter=T.LinearFilter;map.needsUpdate=true;return map;
}
export function attackCamera(root){
  const rig=new T.Group(),round=new T.Group(),map=vapour();
  root.add(rig);rig.add(round);rig.visible=false;
  const shell=new T.MeshStandardMaterial({color:0xbbc5c6,metalness:.45,roughness:.37});
  const trim=new T.MeshStandardMaterial({color:0x384451});
  const body=new T.Mesh(new T.CylinderGeometry(.32,.35,4.6,16),shell);
  body.rotation.x=PI/2;
  const tip=new T.Mesh(new T.ConeGeometry(.32,1.2,16),trim);
  tip.position.z=2.9;tip.rotation.x=PI/2;
  round.add(body,tip);
  const fin=new T.BoxGeometry(.045,.85,.65);
  for(let i=0;i<4;i++){
    const m=new T.Mesh(fin,trim),a=i*PI/2;
    m.rotation.z=a;m.position.set(-sin(a)*.53,cos(a)*.53,-1.8);round.add(m);
  }
  function puff(color){
    const p=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,depthWrite:false}));
    rig.add(p);return p;
  }
  const trail=Array.from({length:42},()=>puff(0xe4edf0));
  const smoke=Array.from({length:54},(_,i)=>puff(i<16?0xffb436:i<38?0x353330:0xe2f4ff));
  const flash=puff(0xffedab);flash.material.blending=T.AdditiveBlending;
  const eye=V(),look=V(),side=V(),axis=V(),point=V(),next=V(),start=V(),end=V(),release=V(),drop=V();
  const broadside=V(),bow=V();
  const rotation=new T.Quaternion();
  let current;
  function update(m,source,goal,jet,route,camera){
    const u=m.time/m.duration,air=m.unit===0,sub=m.unit===3,sea=m.enemy.kind==='海',wet=sea||m.enemy.kind==='潜';
    if(current!==m){
      current=m;start.copy(source);end.copy(goal.position);
      if(sea){
        broadside.set(1,0,0).applyQuaternion(goal.quaternion);
        bow.set(0,0,1).applyQuaternion(goal.quaternion);
        if(broadside.dot(axis.subVectors(start,end))<0)broadside.negate();
        end.addScaledVector(broadside,10);
      }
      end.y+=sea?(sub?-3:8):m.enemy.kind==='陆'?10:0;
      if(sub)start.y-=3;
      else if(!air)start.y+=11;
    }
    if(air&&u<=.56)route.getPoint(.68,release);
    rig.visible=true;
    const phase=u/.56,k=air?(phase-.68)/.32:phase;
    axis.subVectors(end,start).setY(0).normalize();
    side.set(axis.z,0,-axis.x);
    function at(t,out){
      if(air){
        out.lerpVectors(release,end,t);
        out.y+=(release.y-end.y)*t*(1-t);
      }else{
        out.lerpVectors(start,end,t);
        out.y+=sin(PI*t)*(sub?-3:82);
      }
      return out;
    }
    const progress=T.MathUtils.clamp(k,0,1);
    at(progress,point);at(progress+.001,next);
    round.visible=k>=0&&k<1;round.position.copy(point);round.lookAt(next);
    round.scale.setScalar(air ? .68 : 1);
    for(let i=0;i<trail.length;i++){
      const p=trail[i],a=i/42,t=k-a*.14;
      p.visible=!air&&t>0&&t<1&&u<.64;
      if(!p.visible)continue;
      at(t,p.position);p.position.addScaledVector(side,a*sin(i*17)*.8);
      p.position.y+=a*(sub?1.4:2)*(.6+sin(i*5)*.36);
      p.scale.setScalar((sub ? .7 : 2.4)*(1+a*2.3));
      p.material.opacity=(1-a)*.57;
    }
    const age=(u-.56)*10;
    flash.visible=age>=0&&age<.38;
    flash.position.copy(end);flash.position.y+=5;
    flash.scale.setScalar(58);flash.material.opacity=1-smooth(age,0,.38);
    for(let i=0;i<smoke.length;i++){
      const p=smoke[i],fire=i<16,spray=i>=38,h=age-(i%7)*.036;
      p.visible=h>=0&&h<3.8&&(!spray||wet);
      if(!p.visible)continue;
      const angle=i*2.4,r=(6+i%14)*(1-Math.exp(-h*4));
      p.position.copy(end);
      p.position.x+=cos(angle)*r+h*4;p.position.z+=sin(angle)*r;
      if(spray)p.position.y=goal.position.y+(sea?0:8);
      p.position.y+=spray?h*(35+i%18)-24*h*h:h*(fire?19:9+i%7);
      p.material.rotation=angle+h*.4;
      const size=(13+i%9*2)*smooth(h,0,.16);
      if(spray){p.scale.set(3+i%6,13+i%15,1);p.material.rotation=-cos(angle)*.42}
      else p.scale.setScalar(size*(1+h*.42));
      if(fire)p.material.color.setRGB(1,.68-.48*smooth(h,0,.6),.05);
      p.material.opacity=.9*(1-smooth(h,fire ? .22 : 1,fire ? .94 : spray ? 2 : 3.8));
    }
    if(!camera||!m.follow)return;
    const fit=Math.max(1,1.05/camera.aspect);
    eye.copy(point).addScaledVector(axis,-21*fit).addScaledVector(side,10*fit);
    eye.y+=sub?1.6:10*fit;
    look.copy(point).addScaledVector(axis,2);
    if(air&&phase<1){
      const mix=smooth(phase,.66,.8);
      drop.set(18,11,-39).multiplyScalar(fit).applyQuaternion(jet.quaternion).add(jet.position);
      drop.y=Math.max(drop.y,source.y+11,jet.position.y+9);
      eye.lerp(drop,1-mix);look.lerp(jet.position,1-mix);
    }
    const impact=sub?Number(phase>=.90):smooth(phase,.83,1);
    if(sea)drop.copy(end).addScaledVector(broadside,136*fit).addScaledVector(bow,(54+age*6)*fit);
    else drop.copy(end).addScaledVector(axis,-105*fit).addScaledVector(side,(66+age*5)*fit);
    drop.y+=50*fit;
    eye.lerp(drop,impact);look.lerp(end,impact);look.y+=impact*7;
    // Blend back into the actual player camera computed earlier in this frame.
    // Remote orders can originate kilometres inland. Cut back instead of
    // dragging the player through mountains and shorelines.
    const remote=camera.position.distanceToSquared(end)>2200**2;
    const blend=remote?Number(u<.97):1-smooth(u,.79,.995);
    rotation.copy(camera.quaternion);
    camera.position.lerp(eye,blend);
    camera.lookAt(look);camera.quaternion.slerp(rotation,1-blend);
    camera.updateMatrixWorld();
  }
  return {update,hide(){rig.visible=false;current=null}};
}
