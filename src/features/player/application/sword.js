import { marineForms, marineRange } from '../../characters/domain/marine-forms.js';
import { clamp, lerp, smoothstep } from '../../../engine/core/scalars.js';
import { vec3 } from '../../../engine/spatial/coordinates.js';
import {createVehicleContact} from '../../people/application/vehicle-contact.js';
import {flightInput} from '../input/flight-input.js';
import {flightPanel} from '../ui/flight-panel.js';
import {sceneLayer} from '../../../engine/rendering/scene-queries.js';
import {createNimbus} from '../rendering/nimbus.js';
import {forge} from '../rendering/jian.js';
import {climate} from '../../../world/weather/application/weather.js';
import {propulsion,flightSpec} from '../domain/flight-dynamics.js';
import {directFlight} from '../domain/direct-flight.js';
import {houseRegister} from '../../../world/village/domain/house-register.js';
import {isBrook} from '../../../world/terrain/application/valley.js';
import {isLake,inCreek,waterHeight} from '../../../world/water/domain/watershed.js';
import {jettyFloor} from '../../../world/water/domain/jetty.js';
import {datum} from '../../../world/terrain/application/relief.js';
import {LOCAL_CEILING} from '../../sky/domain/sky-boundaries.js';
const {sin,cos,hypot,PI}=Math;
const V=(x=0,y=0,z=0)=>vec3(x,y,z);
const damp=(x,y,rate,dt)=>x+(y-x)*(1-Math.exp(-rate*dt));
const turnTo=(a,b,k,dt)=>a+Math.atan2(sin(b-a),cos(b-a))*(1-Math.exp(-dt*k));
// Height of each roof along the line of travel, separate from the walkable floor.
function heightMap(terrain){
 const groups=[
  [0,0,9.05,9.05,10.47],[-12.5,1.05,2.72,7.76,7.83],
  [29.7,-21.81,15.48,9.98,14.03],[-21.94,-17.1,4.6,6.41,10.52]
 ];
 for(const b of houseRegister){
  const [x,y,z]=b.point,[w,d]=b.size;
  groups.push([x,z+(b.id.startsWith('A')?.4*d:0),w*.62,d*.71,y+1.63]);
 }
 const trees=[[14.2,-5.09,3.2,11.36],[3.764,-13.06,2.57,10.19],[16.85,5.11,3.67,9.06],[-19.6,8.68,3.51,7.22],[20,-6.4,2.88,9.26],[-21.68,-3.4,3.48,13.15],[-7.9,-26.68,3.8,17.14],[10.5,-24.32,3.41,16.52],[-13.1,-20.9,3.98,17.43],[24.1,21.42,.58,-1.09],[-4.5,20.89,2.04,3.36],[-14.25,19.5,2.38,3.82]];
 return (x,z,buffer=0)=>{
  const on=terrain.deckAt(x,z);if(on)return on.y+(on.obstructed?55:0);
  let top=Math.max(terrain.ground(x,z),jettyFloor(x,z));
  if(isLake(x,z)||inCreek(x,z))return Math.max(top,waterHeight(x,z)+.19);
  if(Math.abs(x)>135||Math.abs(z)>152)return top+(terrain.isBlocked(x,z)?12.85:0);
  if(x>=-17&&x<=12.9&&z>=-11&&z<=13)top=Math.max(top,0);
  if(z< -11&&z> -18&&Math.abs(x)<17)top=Math.max(top,Math.min(7.86,(-z-10.53)*1.317));
  for(const [a,b,w,d,h] of groups){
   if(Math.abs(x-a)<w+buffer&&Math.abs(z-b)<d+buffer)top=Math.max(top,h);
  }
  for(const [a,b,r,h] of trees)if((x-a)**2+(z-b)**2<(r+buffer)**2)top=Math.max(top,h);
  if(isBrook(x,z))top=Math.max(top,-9.28);
  return top;
 };
}
export function swordFlight({scene,walker,camera,terrain,people,notice,canvas,flightKey,movementTip,keyHint,silent,onAscend,onLand}){
 const pos=V(),vel=V(),camAnchor=V(),camDir=V(),localWind={};
 const contact=people && createVehicleContact(people);
 const motor=propulsion(),forceInput={},reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 let residual=0,simTime=0,dash=0,cameraLag=0,lookYaw=0,lookPitch=.28,rangeRate=0;
 const landingSurface=(x,z)=>{
   const roof=terrain.roofAt(x,z);
   if(roof&&roof.y>=terrain.ground(x,z)-.02)return {roof:true,y:roof.y,id:roof.id};
   return {roof:false,y:walker.supportAt(x,z)};
 };
 const deck=sceneLayer('飞行载具'), sword=forge(),height=heightMap(terrain);
 deck.add(sword);
 let nimbus, requestedCloud=false;
 const ridingCloud=()=>!walker.animal && (requestedCloud || walker.avatar==='wukong');
 scene.add(deck);deck.visible=false;
 let active=false,heading=0,yaw=0,pitch=.28,zoom=5.53,range=5.53,bank=0,attitude=0,baseHeight=0,age=0;
 let rising=0,manualLift=false,automatic=null;
 function checkLift(){
   if(pressed('ShiftLeft','ShiftRight')&&pressed('Space','KeyE')&&!pressed('KeyQ'))onAscend?.();
 }
 const panel=flightPanel(toggle,movementTip,keyHint,silent);
 const {pressed,clear,hold}=flightInput({panel,flightKey,isActive:()=>active,checkLift,reset:()=>{rising=0}});
 function ui(){
   if(!active){
     deck.visible=false;
     nimbus?.hide();
     panel.music(false);
   }
   panel.show(active);
 }
 function animateMount(dt,time,speed,crosswind,groundSpeed){
   const cloud=ridingCloud();
   sword.visible=!cloud&&!walker.unaidedFlight;
   deck.visible=cloud||sword.visible;
   if(sword.visible)sword.userData.flutter(time,speed,crosswind);
   if(cloud){
     if(!nimbus){
       nimbus=createNimbus();
       deck.add(nimbus.mesh);
     }
     const intensity=.64*smoothstep(groundSpeed,0,flightSpec.cruise)+.36*smoothstep(groundSpeed,flightSpec.cruise,36);
     nimbus.mesh.visible=true;
     nimbus.update(dt,time,intensity);
     if(active)panel.music(true,intensity);
   }else{
     nimbus?.hide();
     panel.music(false);
   }
 }
 function start(mount){
   if(active||!walker.active)return;
   requestedCloud=mount==='nimbus';
   automatic=null;
   if(walker.portrait)walker.togglePortrait(false);
   pos.copy(walker.position);
   motor.reset();simTime=residual=cameraLag=dash=0;manualLift=false;
   vel.set(0,0,0);age=0;bank=attitude=0;
   heading=walker.heading;
   yaw=walker.viewLocked?heading:(walker.viewYaw??heading)-.48;
   pitch=.296;lookYaw=yaw;lookPitch=pitch;rangeRate=0;zoom=5.6;range=4.5;
   baseHeight=pos.y+7.47;
   clear();
   walker.setFlight(true);active=true;ui();
   canvas.focus({preventScroll:true});
   camAnchor.copy(pos).y+=1;
   camera.fov=53;camera.updateProjectionMatrix();
   visual(0,0);
 }
 function touchDown(show=true,spot=null){
   if(!active)return;
   const x=pos.x,z=pos.z;
   const on=terrain.deckAt(x,z);
   if(show&&on?.obstructed){notice('请移至空旷甲板再落剑');return}
   const hit=on&&!on.obstructed?{y:on.y,roof:false}:spot||landingSurface(x,z);
   // Exact placement resolves the surface before releasing the flight rig.
   // A rejected roof must never become an unsupported floor in mid-air.
   if(!walker.dropAt(x,z,hit.y,hit.roof,true)){
     if(!hit.roof||!walker.dropAt(x,z,walker.supportAt(x,z),false,true))return;
     hit.roof=false;
   }
   active=false;automatic=null;clear();ui();onLand?.();
   pos.copy(walker.position);vel.set(0,0,0);motor.reset();
   residual=dash=bank=attitude=0;
   walker.faceView?.(spot?.yaw??yaw,clamp(spot?.pitch??pitch,-.48,.88));
   canvas.focus({preventScroll:true});
   if(show)notice(on?'已登上'+on.v.name+' · V 再次起飞':hit.roof?'已落在屋面 · K 跳跃':'已落地 · 空格跑步 · K 跳跃');
   window.dispatchEvent(new CustomEvent('guanshan-land',{detail:{x,y:pos.y,z,roof:hit.roof}}));
 }
 // V and the landing button resolve immediately. Q/B retain manual descent.
 function stop(){touchDown(false)}
 function flyTo(spot,clearance){
   if(!active)start();
   if(!active)return;
   clear();motor.reset();vel.set(0,0,0);
   residual=cameraLag=bank=attitude=dash=0;manualLift=false;
   const route=directFlight(pos,spot,(x,z)=>Math.max(height(x,z,.45),terrain.roofAt(x,z)?.y??-Infinity,clearance(x,z)));
   automatic={route,elapsed:0};
   heading=yaw=lookYaw=route.bearing??heading;
   pitch=lookPitch=.38;
   if(reduce||!route.duration)arrive(spot);
 }
 function arrive(spot){
   if(spot.ship!=null)spot=terrain.pointFor(spot.ship);
   pos.copy(spot);
   if(spot.hover){automatic=null;baseHeight=pos.y;vel.set(0,0,0);dash=0;notice('已到达海面上空 · 可继续御剑');return}
   touchDown(false,spot);
   if(active){automatic=null;baseHeight=pos.y+1;notice('这里暂时无法落地');return}
   const title=spot.roof?'已落在屋顶':'已抵达'+(spot.name||'目的地');
   notice(title+(spot.offset>1?' · 已避开障碍，调整 '+Math.round(spot.offset)+' 米':' · 可自由行走'));
 }
 function navigate(dt,time){
   const stick=walker.flightStick();
   if(pressed('KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyE','KeyQ','KeyB','KeyZ','ShiftLeft','ShiftRight')||
     stick&&hypot(stick.x,stick.y)>.08){
     automatic=null;baseHeight=pos.y;vel.set(0,0,0);dash=attitude=0;
     return false;
   }
   const {route}=automatic;
   automatic.elapsed+=dt;age+=dt;
   const f=automatic.elapsed/route.duration;
   if(f>=1){arrive(route.to);return true}
   const {x,y,z}=pos;
   route.at(f,pos);
   // Compress travel time only for the map transition. Keep animation,
   // effects and momentum at the pilot's usual maximum speed.
   vel.set(pos.x-x,pos.y-y,pos.z-z).multiplyScalar(1/Math.max(.001,dt)).clampLength(0,flightSpec.boost);
   const end=route.to.yaw??heading,k=smoothstep(f,.72,1);
   yaw=heading=route.bearing??heading;
   yaw=heading=heading+Math.atan2(sin(end-heading),cos(end-heading))*k;
   pitch=lerp(.38,route.to.pitch??.2,k);
   dash=Math.sin(f*PI);
   attitude=clamp(vel.y*.002,-.17,.18);
   visual(dt,time);
   return true;
 }
 function integrate(dt,t){
   age+=dt;
   const shift=pressed('ShiftLeft','ShiftRight'),stick=walker.flightStick();
   let h=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')+(stick?.x||0);
   let f=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')+(stick?.y||0);
   const lift=pressed('Space','KeyE','KeyZ')-pressed('KeyQ','KeyB');
   const rapid=lift!==0&&(!!pressed('KeyZ','KeyB')||!!shift);
   rising=lift>0?rising+dt:0;
   if(shift&&!lift&&hypot(h,f)<.03)f=1;
   const len=hypot(h,f);
   if(len>1){f/=len;h/=len}
   const target=(shift?flightSpec.boost:flightSpec.cruise)*smoothstep(age,0,.46);
   let vx=(sin(yaw)*f-cos(yaw)*h)*target,vz=(cos(yaw)*f+sin(yaw)*h)*target;
   const surface=landingSurface(pos.x,pos.z);
   const descent=lift<0;
   const horizontal=hypot(vel.x,vel.z);
   const gap=Math.max(0,pos.y-surface.y);
   const low=descent?smoothstep(gap,.16,3.2):1;
   vx*=low;vz*=low;
   // Vertical controls demand a velocity. Track the hold point during
   // braking instead of accumulating unspent height while accelerating.
   if(lift)manualLift=true;
   if(manualLift)baseHeight=pos.y;
   else baseHeight=Math.max(baseHeight,surface.y+.82);
   // Brake to hover before the edge. Even when the user holds thrust, the
   // journey remains continuous inside the sampled relief.
   const radial=hypot(pos.x,pos.z);
   const radialRoom=(terrain.reach?.(pos.x,pos.z)??terrain.radius)-5-radial;
   if(radial>1){
     const outward=(vx*pos.x+vz*pos.z)/radial;
     const allowed=Math.min(Math.sqrt(2*23*Math.max(0,radialRoom)),Math.max(0,radialRoom)*.86);
     if(outward>allowed){vx-=(outward-allowed)*pos.x/radial;vz-=(outward-allowed)*pos.z/radial;}
   }
   const surge=!!shift&&!descent&&Math.hypot(vx,vz)>10;
   const forecast=descent?0:surge?7.5:Math.min(6,.78+.043*horizontal);
   let required=surface.y+(descent?0:.58);
   const emergencyMargin=smoothstep(horizontal,14,90)*44;
   if(forecast&&(horizontal>.1||surge)){
     // During a dash the path curves, gains speed and can cover a steep
     // mountain approach in a few seconds. Project both thrust and momentum.
     const n=surge?46:Math.max(5,Math.min(44,Math.ceil(forecast*horizontal/3)));
     const mag=Math.max(1,hypot(vx,vz));
     const ux=vx/mag,uz=vz/mag;
     let safeSpeed=flightSpec.boost;
     for(let j=1;j<=n;j++){
       const u=forecast*(j/n)*(.136+.864*j/n);
       const gain=surge?Math.min(.5*22*u*u,(flightSpec.boost-horizontal)*u):0;
       const xx=pos.x+vel.x*u+ux*gain,zz=pos.z+vel.z*u+uz*gain;
       if(terrain.outside(xx,zz))break;
       const roof=terrain.roofAt(xx,zz);
       const obstacle=roof?roof.y:height(xx,zz,.36);
       required=Math.max(required,obstacle+1.45+emergencyMargin-1.58*u*u);
       if(surge&&u>1.24&&obstacle+5>pos.y){
        const rise=obstacle+5-pos.y,up=Math.max(0,vel.y);
        const climbTime=(Math.sqrt(up*up+2*10.6*rise)-up)/10.6;
        const span=horizontal*u+gain;
        if(climbTime>u*.86)safeSpeed=Math.min(safeSpeed,Math.max(8,span/(climbTime+.16)));
       }
     }
     if(surge&&safeSpeed<mag){vx=ux*safeSpeed;vz=uz*safeSpeed}
   }
   const goal=Math.max(baseHeight,required);
   const diff=goal-pos.y;
   let climb=diff>=0?Math.min(62,3.08*diff,Math.sqrt((surge?25:16)*diff)):
    -Math.min(shift?15.5:8.66,-2.83*diff,Math.sqrt(-12*diff));
   if(lift){
     const headroom=Math.max(0,Math.max(LOCAL_CEILING,surface.y+375)-pos.y);
     const up=rapid?106:lerp(9,36,smoothstep(rising,.24,3.42));
     const down=rapid?84:11;
     climb=lift>0?Math.max(climb,Math.min(up,Math.sqrt((rapid?97:23)*headroom),headroom*3.9)):
       -Math.min(down,Math.sqrt((rapid?95:19)*gap),gap*3.9);
   }else if(manualLift&&Math.abs(vel.y)<.08){
     manualLift=false;
   }
   climate.windAt(pos.x,pos.y+1,pos.z,localWind);
   Object.assign(forceInput,{vx,vz,climb,wx:localWind.x,wz:localWind.z,altitude:pos.y,boost:!!shift,landing:false,rapid,manualLift});
   const priorX=vel.x,priorZ=vel.z,priorY=vel.y;
   const acc=motor.step(dt,vel,forceInput);
   let x=pos.x+(vel.x+priorX)*.5*dt,z=pos.z+(vel.z+priorZ)*.5*dt;
   let y=pos.y+(vel.y+priorY)*.5*dt;
   const radius=hypot(x,z);
   const edge=(terrain.reach?.(x,z)??terrain.radius)-1;
   if(radius>edge+10&&radial>terrain.radius){x=pos.x;z=pos.z;vel.x=vel.z=0;}
   else if(radius>=edge){
     const out=Math.max(0,(vel.x*x+vel.z*z)/radius);
     vel.x-=out*x/radius;vel.z-=out*z/radius;
     x*=edge/radius;z*=edge/radius;
   }
   const ahead=landingSurface(x,z);
   if(ahead.y>y+.14&&ahead.y>surface.y+.15){
     x=pos.x;z=pos.z;vel.x=vel.z=0;
     if(!descent)baseHeight=Math.max(baseHeight,ahead.y+1.6);
   }
   const floor=x===pos.x&&z===pos.z?surface.y:ahead.y;
   if(y<=floor){y=floor;vel.y=Math.max(0,vel.y);}
   pos.set(x,y,z);
   if(descent&&y<=floor+.082&&vel.y<.35){touchDown();return;}
   if(walker.viewLocked)heading=yaw;
   else if(horizontal>.28&&Math.abs(f)>.04)heading=turnTo(heading,Math.atan2(vel.x,vel.z),6.17,dt);
   const side=acc.x*cos(heading)-acc.z*sin(heading),along=acc.x*sin(heading)+acc.z*cos(heading);
   const weight=smoothstep(age,.08,.75)*smoothstep(y-floor,0,.56);
   bank=damp(bank,clamp(-Math.atan2(side,9.81)*.62+.013*sin(t*1.6),-.54,.54)*weight,5.74,dt);
   attitude=damp(attitude,clamp(.019*vel.y-.0021*horizontal-.007*along,-.218,.225)*weight,5.41,dt);
   cameraLag=damp(cameraLag,clamp(.053*along,-.27,.5),4.35,dt);
   dash=acc.boost;
 }
 function visual(dt,time){
   const horizontal=hypot(vel.x,vel.z),floor=landingSurface(pos.x,pos.z).y;
   const hover=(.035*sin(time*2.32)+.012*sin(time*4.71))*smoothstep(age,.07,.72)*smoothstep(pos.y-floor,.08,.8);
   deck.position.copy(pos);deck.position.y+=hover;
   deck.rotation.set(-attitude,heading,bank,'YXZ');
   climate.windAt(pos.x,pos.y+1,pos.z,localWind);
   animateMount(dt,time,motor.result.airspeed,localWind.x*cos(heading)-localWind.z*sin(heading),horizontal);
   walker.flyPose(dt,deck.position,heading,bank,attitude,horizontal,ridingCloud());
   camAnchor.x=pos.x;camAnchor.z=pos.z;
   const form=marineForms[walker.animal], lift=form ? form.lift+walker.marineLift : 1.07;
   camAnchor.y=clamp(damp(camAnchor.y,pos.y+lift,11.23,dt),pos.y+lift-.48,pos.y+lift+.51);
   lookYaw=turnTo(lookYaw,yaw,walker.viewLocked?46:23,dt);
   lookPitch=damp(lookPitch,pitch,26,dt);
   camDir.set(-sin(lookYaw)*cos(lookPitch),sin(lookPitch),-cos(lookYaw)*cos(lookPitch));
   const rush=.62*smoothstep(horizontal,6,51)+.38*smoothstep(horizontal,51,221);
   const boom=Math.max(2.6,zoom+cameraLag+.38*rush,marineRange(form,camera.aspect)*Math.max(.77,zoom/5.6));
   // Predict the jump in clearance at an eave and shorten the boom in
   // advance. The projection still uses the exact visible roof at contact.
   let maxRange=boom,hardStop=Infinity;
   const descent=Math.max(0,-vel.y);
   for(let i=1;i<=20;i++){
     const d=boom*i/20,x=camAnchor.x+camDir.x*d,z=camAnchor.z+camDir.z*d;
     const roof=terrain.roofAt(x,z);
     const obstacle=roof?roof.y:height(x,z);
     const clearance=camAnchor.y+camDir.y*d-obstacle-.15;
     const limit=Math.max(1.37,d-boom/20);
     const ease=smoothstep(clearance,0,.64+descent*.49);
     maxRange=Math.min(maxRange,lerp(limit,boom,ease));
     if(clearance<=0){
       if(terrain.ground(x,z)+.13>=camAnchor.y+camDir.y*d)hardStop=limit;
       break;
     }
   }
   const travel=clamp((maxRange-range)*8.7,-10.5,5);
   rangeRate=damp(rangeRate,travel,21,dt);
   let next=range+rangeRate*dt;
   if((next-maxRange)*(range-maxRange)<=0){next=maxRange;rangeRate=0}
   if(form && range < form.length*.65) next=maxRange;
   range=Math.min(hardStop,clamp(next,1.37,Math.max(16.9,boom)));
   camera.position.copy(camAnchor).addScaledVector(camDir,range);
   if(hardStop<boom)camera.position.y=Math.max(camera.position.y,terrain.ground(camera.position.x,camera.position.z)+.24);
   camera.lookAt(camAnchor);
   if(!reduce)camera.rotateZ(-bank*.067);
   camera.fov=damp(camera.fov,reduce?55:51+6*smoothstep(horizontal,0,12)+15*rush+3*dash,4.1,dt);
   const altitude=pos.y>80?'海拔 '+Math.round(pos.y+datum)+' m  ·  离地 ':'';
   const label=altitude+Math.round(Math.max(0,pos.y-floor))+' m  ·  '+Math.round(hypot(horizontal,vel.y)*3.6)+' km/h'+(dash>.44?'  ·  加速':'');
   panel.update(automatic?'飞往'+(automatic.route.to.name||'目的地'):label,
     automatic?100*automatic.elapsed/automatic.route.duration:Math.min(100,hypot(horizontal,vel.y)/flightSpec.boost*100),dash>.5);
 }
 function update(dt,t){
   contact?.before(pos,heading,attitude,bank);
   if(automatic&&navigate(dt,t)){
     contact?.after(walker.unaidedFlight?'flyer':'sword',pos,heading,attitude,bank);
     return;
   }
   residual+=dt;
   const h=1/120;
   while(active&&residual+1e-9>=h){residual-=h;simTime+=h;integrate(h,simTime);}
   contact?.after(walker.unaidedFlight?'flyer':'sword',pos,heading,attitude,bank);
   if(active)visual(dt,t);
 }
 function toggle(){if(active)touchDown();else start()}
 // A strike interrupts propulsion at the current height. Never run the
 // regular landing search or reset the visitor's position on this path.
 function interrupt(){
   const drift=vel.clone();
   automatic=null;active=false;clear();ui();
   walker.setFlight(false);
   return drift;
 }
 // Freeze the flight controller for a match. Landing here would replace the
 // original height, camera angle and zoom with a ground-level walking view.
 function suspendForArena(){
   if(!active)return null;
   const fov=camera.fov;
   clear();active=false;ui();walker.setFlight(false);
   return (time,rejoin)=>{
     clear();walker.setFlight(true);active=true;ui();
     if(rejoin){
       automatic=null;
       // Free descent can finish kilometres from takeoff. Accept the
       // pilot's current momentum only, never the suspended launch speed.
       pos.copy(rejoin.position);
       vel.set(0,0,0);motor.reset();residual=dash=cameraLag=rangeRate=0;
       baseHeight=pos.y;bank=attitude=0;age=1;
       heading=rejoin.heading;yaw=lookYaw=rejoin.yaw;pitch=lookPitch=clamp(rejoin.pitch,-.48,1.36);
       range=zoom=clamp(5.05*rejoin.zoom,2.57,16);
       camAnchor.copy(pos);camAnchor.y+=1.07;
       manualLift=!!rejoin.motion;
       if(rejoin.motion){
         vel.copy(rejoin.motion).clampLength(0,flightSpec.boost);
         bank=rejoin.bank??0;attitude=rejoin.slope??0;
         for(const key of rejoin.keys||[])hold(key);
       }
       if(rejoin.lower)hold(rejoin.fast?'KeyB':'KeyQ');
       walker.position.copy(pos);
     }
     camera.fov=rejoin?.fov??fov;visual(0,time);camera.updateProjectionMatrix();
   };
 }
 return {flyTo,interrupt,suspendForArena,clear,animateMount,get ridingCloud(){return ridingCloud()},get model(){return deck},align(){if(active&&walker.viewLocked){yaw=heading;lookYaw=yaw}},get active(){return active},get speed(){return active?vel.length():0},get state(){return {cloudVisible:deck.visible&&!!nimbus?.mesh.visible,swordVisible:deck.visible&&sword.visible,x:pos.x,y:pos.y,z:pos.z,vy:vel.y,speed:vel.length(),heading,yaw,bank,dash,landing:false,direct:!!automatic,age}},start,stop,toggle,update,turn(dx,dy){yaw-=dx*.0056;pitch=clamp(pitch+dy*.004,-.48,1.36)},zoom(k){zoom=clamp(zoom*k,2.57,16)}};
}
