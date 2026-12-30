import * as T from 'three';

export function createSnowStage(environment,initialWeather,width,height){
   const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,width/height,.1,18500);
   scene.name='霁雪岭';scene.background=new T.Color(0x80b7dd);
   scene.environment=environment;scene.environmentIntensity=.25;
   const env={time:0,weather:initialWeather,wind:new T.Vector3(),sun:new T.Vector3(.52,.61,-.59).normalize(),
     mountainAir:new T.Vector4(),drift:new T.Vector2(),
     compact:width<760||height<475};
   return {scene,camera,env};
}

export function lighting({scene,env}){
 const sun=new T.DirectionalLight(0xffecd6,2.45);
 const ambient=new T.HemisphereLight(0xcde5ff,0xb1c9e6,1.35);
 sun.castShadow=true;
 const side=env.compact?1024:2048,tile=47/side;
 sun.shadow.mapSize.set(side,side);
 Object.assign(sun.shadow.camera,{left:-23.5,right:23.5,top:23.5,bottom:-23.5,near:1,far:145});
 sun.shadow.normalBias=.017;sun.shadow.bias=-.000091;
 sun.shadow.camera.updateProjectionMatrix();
 const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),env.sun).normalize();
 const up=new T.Vector3().crossVectors(env.sun,right);
 scene.add(ambient,sun,sun.target);
 const snap=x=>Math.round(x/tile)*tile-x;
 return {update(dt,p,seat){
   const intensity=env.weather==='storm'?.41:env.weather==='snow'?1.19:2.45;
   sun.intensity+=(intensity-sun.intensity)*(1-Math.exp(-2*dt));
   ambient.intensity=1.35+.39*(2.45-sun.intensity);
   const anchor=sun.target.position;
   if(seat)anchor.copy(seat.position);
   else anchor.set(p.x+Math.sin(p.yaw)*4,p.y,p.z-Math.cos(p.yaw)*4);
   // Texel-lock the sliding shadow volume so groomer lines and pine needles
   // do not shimmer as the skier crosses thousands of metres.
   anchor.addScaledVector(right,snap(anchor.dot(right))).addScaledVector(up,snap(anchor.dot(up)));
   sun.position.copy(anchor).addScaledVector(env.sun,82);
 },dispose(){sun.shadow.dispose()}};
}
