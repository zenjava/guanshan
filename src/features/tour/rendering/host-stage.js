import * as T from 'three';
import {hostModels,animateHost} from './heritage-host-model.js';
const {sin,cos,PI}=Math;

export function hostStage(scene,camera,walker){
  const node=new T.Group();
  node.name='观山 · 古厝讲解员';scene.add(node);
  const origin=new T.Vector3(),ray=new T.Vector3(),projected=new T.Vector3();
  let people,hiddenVisitor;
  function frameHost(host,portrait){
    const {position:p,baseYaw:y,height:h}=host;
    const distance=portrait?1.90:1.51;
    const offset=host.site.id==='H12' ? -1.04 : portrait ? .16 : .39;
    camera.position.set(p.x+sin(y)*distance-cos(y)*offset,p.y+h*1.55,p.z+cos(y)*distance+sin(y)*offset);
    camera.fov=portrait?46:41;
    camera.lookAt(p.x,p.y+h*(portrait?1.19:1.359),p.z);
    if(!portrait)camera.rotateY(-Math.atan(.394*camera.aspect*Math.tan(camera.fov*PI/360)));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function project(host){
    const p=host.position;
    const point=projected.set(p.x,p.y+1.91*host.height,p.z).project(camera);
    if(point.z<0||point.z>1||Math.abs(point.x)>1||point.y>1||point.y<-.9)return null;
    origin.set(p.x,p.y+1.41,p.z);
    ray.subVectors(camera.position,origin);
    const d=ray.length();
    if(walker.clearance(origin,ray.normalize(),d)<d-.12)return null;
    return point;
  }
  function hit(nearest,e,width,heightPx){
    const p=nearest.position;
    const head=projected.set(p.x,p.y+1.78*nearest.height,p.z).project(camera);
    const x=(head.x+1)*width*.5,y=(1-head.y)*heightPx*.5;
    const foot=projected.copy(p).project(camera);
    const height=(1-foot.y)*heightPx*.5-y;
    return e.clientY>=y&&e.clientY<=y+height&&Math.abs(e.clientX-x)<Math.max(16,height*.154);
  }
  return {
    node,frameHost,project,hit,
    position:(x,y,z)=>new T.Vector3(x,y,z),
    hideVisitor(){
      const visitor=walker.weaponSocket.parent;
      hiddenVisitor=visitor.visible;
      visitor.visible=false;
    },
    restoreVisitor(){
      if(hiddenVisitor&&walker.active)walker.weaponSocket.parent.visible=true;
    },
    release(host){if(host.actor)people.release(host)},
    animate(h,player,dt,t,talking,startTime){
      if(!h.actor){
        people??=hostModels(walker.weaponSocket.parent.children.find(c=>c.isSkinnedMesh));
        people.acquire(h);
      }
      animateHost(h,talking?camera.position:player,dt,t,!!talking,t-startTime);
    },
    dispose(){people?.dispose();node.removeFromParent()},
  };
}
