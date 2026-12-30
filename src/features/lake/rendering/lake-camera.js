import {Vector3,MathUtils} from 'three';
import {bedY,palaceSolid,palaceFloor} from '../domain/palace.js';
const {sin,cos,min,max}=Math;
const {clamp}=MathUtils;

export function lakeCamera(camera,lake,lakeDepth,p,vel) {
  const specimen=new Vector3(),look=new Vector3(),facing=new Vector3();
  function audience(person,range,yaw,pitch){
    const king=person.id==='king',near=clamp((1-range)/.47,0,1);
    const elder=person.id==='turtle',guard=person.id==='shrimp'||person.id==='crab';
    const attendant=person.id==='fan'||person.id==='flute';
    // Reserve the lower fifth for the dialogue, including the ends of
    // the trident, court hat and robe. Portrait already has extra height.
    const wide=MathUtils.smoothstep(camera.aspect,.5,1.04);
    const whole=wide*(1-near);
    const size=king?6.94:elder?3.54:guard?3.86:3.11;
    const frame=king?8.22:elder?3.59:guard?4.61:3.63;
    const dist=MathUtils.lerp(size,frame,whole)*range*clamp(.762/camera.aspect,1,1.45);
    // Stay in the opening between columns during a wide orbit.
    const arc=attendant?.127:king?.405+.215*MathUtils.smoothstep(7.31-dist,0,1.21):guard?.62:.514;
    const bearing=(person.yaw||0)+clamp(yaw,-arc,arc);
    const tilt=clamp(pitch,-.26,.35);
    const headroom=king?.091:elder?.218:guard?.282:.139;
    const waist=person.face-(king?1.662:guard?1.07:.872);
    const standing=person.y+(king?1.901:guard?1.092:.902);
    const focus=MathUtils.lerp(MathUtils.lerp(waist,standing,wide),person.face-headroom,near);
    look.set(lake.x+person.x,bedY+focus,lake.z+person.z+(king?.574:.128));
    camera.position.set(sin(bearing)*cos(tilt),sin(tilt),cos(bearing)*cos(tilt)).multiplyScalar(dist).add(look);
    camera.position.y=clamp(camera.position.y,bedY+person.y+.48,bedY+(dist>5.1?5.88:6.27));
    camera.up.set(0,1,0);camera.lookAt(look);
    camera.fov=50+6*whole;camera.near=.044;camera.far=250;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function study(size,t,schools,range,yaw,pitch){
      const distance=range*size*max(1.2,1.67/camera.aspect);
      specimen.copy(p);specimen.z+=size*.48*sin(t*.52);specimen.y+=size*.065*cos(t*.87);
      schools.positionStudy(specimen,t);
      camera.position.set(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch));
      camera.position.multiplyScalar(distance).add(specimen);
      camera.position.y=min(lake.y-.096,camera.position.y);
      camera.up.set(0,1,0);camera.lookAt(specimen);
      camera.fov=42;camera.near=min(.035,size*.049);camera.far=237;
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function follow(mode,range,yaw,pitch,under){
    const dragon=mode==='dragon-dive',sub=mode==='submarine',fishing=mode==='fishing';
    const dist=range*(dragon?12.1:sub?8.6:fishing?4.08:mode==='lake'?5.52:3.89)*(camera.aspect<.78?1.21:1);
    facing.set(sin(yaw),0,cos(yaw));
    look.copy(p);look.y+=mode==='lake'?1.77:fishing?1.36:dragon?1.11:sub?.36:.28;
    if(fishing)look.addScaledVector(facing,1.35);
    const tilt=clamp(pitch+(under?.32*clamp(vel.y/((dragon||sub)?34:12),-1,1):0),-1.46,1.46);
    camera.position.copy(look).addScaledVector(facing,-cos(tilt)*dist);
    camera.position.y+=sin(tilt)*dist;
    if(fishing){
      camera.position.x-=1.34*cos(yaw);camera.position.z+=1.34*sin(yaw);
      look.addScaledVector(facing,1.72);look.y-=.29;
    }
    let shoulder=0;
    if(mode==='dive'&&under&&p.y<bedY+16){
      const centre=Math.hypot(p.x-lake.x,p.y-bedY-3.65,p.z-lake.z+7.42);
      const gate=Math.hypot(p.x-lake.x,p.y-bedY-5.3,p.z-lake.z-18.5);
      const approach=max(1-MathUtils.smoothstep(centre,2.4,8.1),.735*(1-MathUtils.smoothstep(gate,3,11)));
      shoulder=approach*MathUtils.smoothstep(-facing.z,.35,.99)*min(1,camera.aspect/.92)*cos(tilt);
      // The shoulder offset is part of the swept boom, so it cannot
      // bypass a pillar on the other side of a wall.
      camera.position.x+=cos(yaw)*shoulder*min(2.27,dist*.43);
      camera.position.z-=sin(yaw)*shoulder*min(2.27,dist*.43);
    }
    if(under){
      camera.position.y=min(lake.y-.17,camera.position.y);
      // The camera boom has its own shelf test. It must stay in the same
      // connected water volume when the player follows a steep drop.
      for(let i=0;i<12&&lake.y-camera.position.y+.16>lakeDepth(camera.position.x,camera.position.z);i++)
        camera.position.lerp(look,.204);
      camera.position.y=max(camera.position.y,lake.y-lakeDepth(camera.position.x,camera.position.z)+.13);
      if(p.y<bedY+51){
        // Sweep from the pilot to the camera to keep the boom on the same
        // side of a screen or roof even when the far endpoint is clear.
        const dx=camera.position.x-look.x,dy=camera.position.y-look.y,dz=camera.position.z-look.z;
        const steps=Math.ceil(Math.hypot(dx,dy,dz)/.31);
        for(let i=1;i<=steps;i++){
          const t=i/steps,x=look.x+dx*t-lake.x,h=look.y+dy*t-bedY,z=look.z+dz*t-lake.z;
          if(h>palaceFloor(x,z)+.11&&!palaceSolid(x,h,z,.12))continue;
          const k=max(.01,(i-1)/steps);
          camera.position.set(look.x+dx*k,look.y+dy*k,look.z+dz*k);break;
        }
      }
    }else camera.position.y=max(lake.y+.31,camera.position.y);
    if(shoulder){
      const weight=shoulder*min(1,camera.position.distanceTo(look)/5.3);
      look.y+=.624*weight;
      look.x+=1.148*weight*cos(yaw);look.z-=1.148*weight*sin(yaw);
    }
    if(mode==='swim')camera.position.y=max(lake.y+1.12,camera.position.y);
    camera.up.set(0,1,0);camera.lookAt(look);
    camera.fov=dragon?63:sub?57:fishing?52:mode==='lake'?59:56;
    camera.near=.044;camera.far=under?480:7200;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  return {study,follow,audience};
}
