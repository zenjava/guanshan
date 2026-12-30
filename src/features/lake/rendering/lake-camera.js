import {Vector3,MathUtils} from 'three';
const {sin,cos,min,max}=Math;
const {clamp}=MathUtils;

export function lakeCamera(camera,lake,lakeDepth,p,vel) {
  const specimen=new Vector3(),look=new Vector3(),facing=new Vector3();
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
    if(under){
      camera.position.y=min(lake.y-.17,camera.position.y);
      // The camera boom has its own shelf test. It must stay in the same
      // connected water volume when the player follows a steep drop.
      for(let i=0;i<12&&lake.y-camera.position.y+.16>lakeDepth(camera.position.x,camera.position.z);i++)
        camera.position.lerp(look,.204);
      camera.position.y=max(camera.position.y,lake.y-lakeDepth(camera.position.x,camera.position.z)+.13);
    }else camera.position.y=max(lake.y+.31,camera.position.y);
    if(mode==='swim')camera.position.y=max(lake.y+1.12,camera.position.y);
    camera.up.set(0,1,0);camera.lookAt(look);
    camera.fov=dragon?63:sub?57:fishing?52:mode==='lake'?59:56;
    camera.near=.044;camera.far=under?480:7200;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  return {study,follow};
}
