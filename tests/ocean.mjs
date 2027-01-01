import test from 'node:test';
import assert from 'node:assert/strict';
import {globalPoint,local,radial,shore,outer,landArea,islands,geography,random,islandPoint} from '../src/world/ocean/domain/geography.js';
import {waveEngine,tideAt,heights,seaStateCode,seaPressure} from '../src/world/ocean/domain/waves.js';
import {fleetGame} from '../src/features/ocean/domain/fleet.js';
import {life,advanceLife,decompose} from '../src/world/ecology/domain/life.js';
import {ecosystem,species} from '../src/world/ocean/domain/ecosystem.js';
import {solarEngine} from '../src/world/solar/domain/solar-engine.js';
import {villageRadius} from '../src/world/terrain/domain/terrain-grid.js';
const sky={hour:12,time:0,day:263,temperature:26,solar:.86,wind:1,vx:2,vz:-2,rain:0,cloud:0,storm:0};
const terrain={ground:()=>14,isBlocked:()=>false};
const geo=geography(terrain),level=p=>geo.bed(p.x,p.z);
test('metric coordinates, seam, net area and sector boundaries',()=>{
 const p=globalPoint(3276,4324),q=local(p.x,p.z);
 assert(Math.hypot(q.e-3276,q.s-4324)<1e-7);
 assert.equal(islands.length,16);
 assert(terrain.isVillagePoint(0,0));
 assert(!terrain.isVillagePoint(islands[0].x,islands[0].z));
 assert(Math.abs(Math.PI/4*(outer**2-shore**2)-landArea-1e9)<1e-5);
 for(const o of islands){
   assert(level(islandPoint(o,.15,.92))>0);
   assert(Math.abs(level(islandPoint(o,.15)))<1e-6);
 }
 for(const [r,a,blocked] of [[outer+1,.45,true],[outer-1,.3,false],[4000,-.2,true],[3700,-.2,false]]){
   const {x,z}=radial(r,a);assert.equal(terrain.outside(x,z),blocked);
 }
 assert(Math.abs(level(radial(villageRadius+.0001))-14)<1e-6);
 assert(Math.abs(level(radial(4000)))<1e-6);
 assert(Math.abs(level(radial(7000))+200)<1e-6);
 assert(Math.abs(level(radial(30000))+8000)<1e-6);
});
test('50 metre wet-cell integration, hypsometry and trenches',()=>{
 let n=0,sum=0,deep=0;
 const hist=Array(16).fill(0);
 for(let e=25;e<outer;e+=50)for(let s=25;s<outer;s+=50){
   const r=Math.hypot(e,s);if(r>outer||r<shore)continue;
   const d=-level(globalPoint(e,s));if(d<0)continue;
   assert(d<=8000);sum+=d;n++;deep=Math.max(d,deep);hist[Math.min(15,Math.floor(d/500))]++;
 }
 console.log({wetKm2:n/400,mean:sum/n,deep,hist});
 assert(Math.abs(n/400-1000)<.2);assert(Math.abs(sum/n-3686)<120);assert(deep>7995);
 assert.equal(hist.indexOf(Math.max(...hist)),8);
});
test('wave spectrum, slope, calm water, tidal and solar forcing',()=>{
 const waves=waveEngine(geo);const {x,z}=radial(17000);
 assert.equal(heights.length,21);
 for(const [i,limit] of [0,.1,.5,1.25,2.5,4,6,9,14].entries()){
  assert.equal(seaStateCode(limit),i);
  assert.equal(seaStateCode(limit+1e-6),i+1);
 }
 for(let i=0;i<heights.length;i++){
  waves.setGrade(i);waves.step(.03,sky);
  const a=waves.sample(x,z),b=waves.sample(x+.0001,z),c=waves.sample(x,z+.0001);
  assert.equal(waves.state.hs,heights[i]);
  assert.equal(waves.state.wmo,seaStateCode(heights[i]));
  assert(Math.abs((b.y-a.y)/.0001-a.dx)<.004);
  assert(Math.abs((c.y-a.y)/.0001-a.dz)<.004);
  if(!i)assert.equal(a.y,waves.state.mean);
  else assert(Math.abs(waves.state.scaleY*waves.spectrumHs-heights[i])<1e-8);
 }
 const first=waves.sample(x,z).y;
 waves.setSpectrum(0);
 assert.notEqual(waves.sample(x,z).y,first);
 assert.equal(waves.state.hs,20);
 waves.setGrade(null);
 assert.equal(waves.state.hs,3.9513);
 assert.equal(waves.state.wmo,5);
 waves.setGrade(21);
 assert.equal(waves.state.grade,null);
 assert(tideAt(0)>tideAt(6));assert(seaPressure(8000)>80e6);
 const sample=solarEngine();assert(sample(sky).illumination>500);assert.equal(sample({...sky,hour:0}).solar,0)
});
test('device, explicit target, one shot, stop, support and reset',()=>{
 const f=fleetGame(random(9)),cmd=f.command;
 cmd('device',1);cmd('target',1);cmd('send');assert(!f.mission);
 cmd('start');cmd('device',0);assert.equal(f.target,-1);
 cmd('target',3);assert.equal(f.target,-1);
 cmd('device',1);cmd('target',1);cmd('send');cmd('send');assert(f.mission);
 f.step(3.5);assert.deepEqual(f.contacts.map(c=>c.life),[100,58,100,100,100,100]);
 assert.equal(f.systems[0][1].left,2);assert.equal(f.systems[0][0].left,3);f.step(3);
 assert(f.hp<100);
 cmd('ship',3);cmd('device',0);cmd('target',5);cmd('send');cmd('stop');f.step(12);
 assert.equal(f.contacts[5].life,100);assert(!f.active);
 cmd('start');cmd('ship',5);cmd('device',0);cmd('send');f.step(3);assert.equal(f.hazard,0);
 cmd('reset');assert.equal(f.hp,100);assert(!f.active);assert.equal(f.systems[0][1].left,3);
});
test('all six ships, weapon filters and disabled targets',()=>{
 for(const [i,j,k] of [[0,0,4],[1,2,3],[1,3,4],[2,0,5],[3,1,1],[4,0,-1],[5,1,-1]]){
  const f=fleetGame(random(4));f.command('start');f.command('ship',i);f.command('device',j);
  if(k>=0){assert(f.allowed(k));f.command('target',k)}
  f.command('send');assert(f.mission);f.step(10);
  if(k>=0)assert(f.contacts[k].life<100);
 }
});
test('food web and life cycles remain active over one simulated hour',()=>{
 const body=life(2);advanceLife(body,3,.01,0,()=>1);assert(body.dead);
 assert.equal(decompose(body,7,7),1);
 const e=ecosystem();for(const s of species)for(const p of s.prey)assert(species.some(a=>a.name===p));
 for(let j=0;j<3600;j++)e.update(1,sky);
 const {births,consumed,deaths,alive}=e.web.status;
 console.log(e.web.status);assert(births>0&&consumed>0&&deaths>0&&alive>100);
 for(const s of species)assert(e.web.live(s.name).length>0,s.name);
 for(const h of e.habitats)assert(h.animals>0&&h.water>0&&h.plants>0);
 assert.equal(alive,e.web.all.length+births+e.web.status.arrivals-deaths);
});
import * as T from 'three';
import {oceanSurface} from '../src/world/ocean/rendering/surface.js';
test('coast and island meshes physically meet their walk surfaces',()=>{
 const root=new T.Group(),waves=waveEngine(geo);
 oceanSurface(root,geo,waves,{});
 for(const [i,p] of [radial(3969),...islands.map(o=>islandPoint(o,.18*Math.sin(11*.84)+.065,.84))].entries()){
  const m=root.children[i],r=new T.Raycaster(new T.Vector3(p.x,900,p.z),new T.Vector3(0,-1,0));
  assert(m.geometry.index.count>0);
  const [hit]=r.intersectObject(m);
  assert(hit);assert(Math.abs(hit.point.y-level(p))<(i?.85:.01));
 }
});

test('reef heat stress, symbiosis and recovery',()=>{
 const e=ecosystem();
 for(let i=0;i<600;i++)e.update(1,{...sky,temperature:38});
 const bleached=e.web.status;
 assert(bleached.symbionts<.3&&bleached.reef<.5);
 for(let i=0;i<1200;i++)e.update(1,sky);
 assert(e.web.status.reef>bleached.reef&&e.web.status.symbionts>.8);
});
test('island relief converges to a single height at the polar origin',()=>{
 for(const o of islands){
  const origin=level(o);
  for(let j=0;j<16;j++){
   const oblique=level(islandPoint(o,j*.4,1e-5));
   const close=level(islandPoint(o,j*.4,1e-7));
   assert(Math.abs(close-origin)<.001);
   assert(Math.abs(close-origin)<=Math.abs(oblique-origin)+1e-7);
  }
 }
});

import {fleetView} from '../src/features/ocean/rendering/fleet-view.js';
import {station} from '../src/features/ocean/domain/fleet.js';
import {vessel} from '../src/features/ocean/rendering/shipyard.js';
test('fleet builds on approach, only the assigned jet launches and recovers on deck',t=>{
 // Only the browser suite renders the hull-number textures.
 globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})};
 t.after(()=>{delete globalThis.document});
 const scene=new T.Group(),game=fleetGame(random(4)),waves=waveEngine(geo);
 waves.setGrade(0);waves.step(0,sky);
 const draw=fleetView(scene,game,waves),eye={position:new T.Vector3()};
 draw(0,eye);assert.equal(scene.children.length,0);
 eye.position.set(station.x,120,station.z);
 draw(0,eye);
 const planes=game.systems[0].map(d=>scene.getObjectByName(d.name));
 const parked=planes.map(o=>o.position.clone());
 assert(parked.every(p=>Math.abs(p.y-waves.state.mean-19.87)<1e-6));
 game.command('start');game.command('device',1);game.command('target',1);game.command('send');
 game.step(2);draw(2,eye);
 planes.forEach((o,i)=>assert.equal(o.position.distanceTo(parked[i])>50,i===1));
 game.step(4);draw(6,eye);
 planes.forEach((o,i)=>assert(o.position.distanceTo(parked[i])<1e-6));
 for(const [i,length] of [320,178,134,118,240,68,21].entries()){
   const box=new T.Box3().setFromObject(vessel(i));
   assert(Math.abs(box.max.z-box.min.z-length)<1,'ship '+i);
   assert(box.min.y<0&&box.max.y>0);
 }
 eye.position.set(0,0,0);draw(7,eye);assert.equal(scene.children[0].visible,false);
});

test('attack follow uses the real scene camera, settles once, releases camera and ignores support',t=>{
 const previous=globalThis.document;
 globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})};
 t.after(()=>{globalThis.document=previous});
 const scene=new T.Group(),game=fleetGame(random(4)),waves=waveEngine(geo);
 waves.step(0,sky);
 const draw=fleetView(scene,game,waves),camera=new T.PerspectiveCamera();
 const cmd=game.command;
 cmd('start');
 for(const [unit,target,power] of [[0,1,42],[1,2,30],[3,5,38]]){
   cmd('ship',unit);cmd('device',0);cmd('target',target);cmd('send',undefined,{follow:true});
   assert(game.mission.follow);
   for(let i=0;i<100;i++){
     camera.position.set(0,30,0);game.step(.1);draw(i*.1,camera);
     assert(camera.matrixWorld.elements.every(Number.isFinite));
     if(i<50)assert(camera.position.length()>5000);
     if(i===39&&unit===3)assert(camera.position.y<waves.state.mean);
     if(i===49)assert.equal(game.contacts[target].life,100);
     if(i===64)assert.equal(game.contacts[target].life,100-power);
   }
   game.step(.1);assert.equal(game.mission,null);
   assert.equal(game.contacts[target].life,100-power);
   assert.equal(game.systems[unit][0].left,2);
 }
 cmd('ship',0);cmd('device',2);cmd('send',undefined,{follow:true});
 assert.equal(game.mission.follow,false);game.step(7);
 cmd('device',0);cmd('target',1);cmd('send',undefined,{follow:true});
 game.step(.5);cmd('unfollow');camera.position.set(0,20,0);draw(1,camera);
 assert.equal(camera.position.y,20);game.step(6);assert.equal(game.contacts[1].life,16);
});
