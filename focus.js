import {Vector2,Vector3,MathUtils} from 'three';
// Pin a world point to the same screen ray across successive wheel events.
// Position, orientation and picked depth are all measured in the rendered scene.
export function inspector(camera,canvas,read){
 const centre=new Vector3(),eye=new Vector3(),forward=new Vector3();
 const shift=new Vector2(),uv=new Vector2(),lastUV=new Vector2(-1,-1);
 let point=null,stamp=0,detached=false;
 const coordinates=(x,y)=>{
  const r=canvas.getBoundingClientRect();
  return uv.set(MathUtils.clamp((x-r.left)/r.width,0,1),MathUtils.clamp((y-r.top)/r.height,0,1));
 };
 const release=()=>{point=null;stamp=0;};
 const clear=()=>{release();shift.set(0,0);detached=false};
 function hit(x,y){
  coordinates(x,y);
  const now=performance.now();
  if(!point||now-stamp>280||uv.distanceToSquared(lastUV)>.000015){
   point=read(uv.x,uv.y);
   lastUV.copy(uv);
  }
  stamp=now;
  return point;
 }
 function track(where){
  const offset=eye.subVectors(camera.position,where),d=offset.length();
  centre.copy(where);detached=true;
  return [Math.atan2(offset.x,offset.z),Math.asin(MathUtils.clamp(offset.y/d,-1,1)),d];
 }
 function inspect(x,y){
   release();
   const p=hit(x,y);
   if(!p||p.distanceTo(camera.position)<.105)return null;
   const [a,t,d]=track(p);
   return [a,MathUtils.clamp(t,-1.541,1.541),Math.max(.17,d*.61)];
 }
 function dolly(factor,x,y,ref){
   const hitPoint=hit(x,y);
   camera.getWorldDirection(forward);
   const anchor=hitPoint||new Vector3(2*uv.x-1,1-2*uv.y,0).unproject(camera).sub(camera.position);
   // When aimed at the sky, continue on the focal plane without jumping to infinity.
   if(!hitPoint)anchor.multiplyScalar(ref/Math.max(.001,anchor.dot(forward))).add(camera.position);
   const depth=eye.subVectors(anchor,camera.position).dot(forward);
   if(depth<.039)return null;
   const k=MathUtils.clamp(depth*factor,Math.min(depth,.129),Math.max(depth,3400))/depth;
   if(Math.abs(k-1)<1e-7)return null;
   camera.position.lerp(anchor,1-k);
   return track(camera.position.clone().addScaledVector(forward,k*depth));
 }
 function applyLens(){
   const e=camera.projectionMatrix.elements;
   e[8]+=shift.x;e[9]+=shift.y;
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 }
 function fixedZoom(x,y,update){
   coordinates(x,y);
   const nx=2*uv.x-1,ny=1-2*uv.y;
   const m=camera.projectionMatrix.elements;
   const sx=(nx+m[8])/m[0],sy=(ny+m[9])/m[5];
   update();
   shift.x+=sx*m[0]-nx-m[8];shift.y+=sy*m[5]-ny-m[9];
   update();
 }
 function pan(dx,dy,distance){
   const pos=camera.position;
   camera.getWorldDirection(forward);
   if(!detached)centre.copy(pos).addScaledVector(forward,distance);
   let m=camera.matrixWorld,sc=2*distance/(canvas.clientHeight*camera.projectionMatrix.elements[5]);
   centre.addScaledVector(eye.setFromMatrixColumn(m,0),-dx*sc);
   centre.addScaledVector(eye.setFromMatrixColumn(m,1),dy*sc);
   detached=true;
   return track(centre);
 }
 function rememberView(){
   const pivot=centre.clone(),offset=shift.clone(),focused=detached;
   return ()=>{release();centre.copy(pivot);shift.copy(offset);detached=focused};
 }
 return {centre,rememberView,activate(where){centre.copy(where);detached=true;release()},clear,release,applyLens,fixedZoom,dolly,inspect,pan,get active(){return detached}};
}
