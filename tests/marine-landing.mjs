import test from 'node:test';
import assert from 'node:assert/strict';
import {geography,islands,radial,outer} from '../src/world/ocean/domain/geography.js';
import {mooring,buoyancy,berths} from '../src/world/ocean/domain/berths.js';
import {fleetGame} from '../src/features/ocean/domain/fleet.js';
import {marineLanding,seaStateLabel} from '../src/features/tour/domain/marine-landing.js';
import {directFlight} from '../src/features/player/domain/direct-flight.js';

const terrain={ground:()=>14,isBlocked:()=>false};
const geo=geography(terrain);
mooring(terrain);
const state={level:geo.seaLevel,tide:1.2,wave:20,wmo:9};
const read=({x,z},s=state)=>marineLanding(x,z,terrain,geo,s,islands);

test('Sea selections distinguish datum, tide and wave controls',()=>{
  assert.equal(read({x:0,z:0}),null);
  assert.equal(read(radial(outer+10)),null);
  assert.equal(read(radial(3969)).type,'陆地步行');
  assert.equal(read(radial(4000)).type,'入水游泳');
  assert.equal(read(radial(4000),{...state,tide:-1}).type,'陆地步行');
  const deep=read(radial(30000));
  assert.equal(deep.type,'入水游泳');
  assert(Math.abs(deep.depth-deep.datumDepth-state.tide)<1e-8);
  assert.match(deep.description,/20 档 · WMO 9/);
  assert.equal(seaStateLabel({wave:0,wmo:0}),'0 档 · WMO 0');
  assert.equal(seaStateLabel({wave:null,wmo:4}),'实测谱 · WMO 4');
  for(const island of islands){
    const item=read(island);
    assert.equal(item.name,island.name);
    assert.equal(item.type,'陆地步行');
  }
});

test('Map, fleet, terrain and sword share six unobstructed landing points',()=>{
  const fleet=fleetGame(),waves={state:{mean:state.tide,wmo:9},sample:()=>({y:5})};
  buoyancy(waves,0);
  assert.equal(berths.length,6);
  for(const v of berths){
    assert.deepEqual(fleet.vessels[v.i],{x:v.x,z:v.z,name:v.name});
    const dest=terrain.pointFor(v.i);
    assert.equal(read(dest).type,'甲板步行');
    assert.deepEqual(read(v).ship,dest);
    assert(!terrain.isBlocked(dest.x,dest.z));
    assert.equal(terrain.ground(dest.x,dest.z),state.tide+v.h);
    const path=directFlight({x:0,y:0,z:0},dest,terrain.ground);
    const end=path.at(1,{});
    assert(Math.hypot(end.x-dest.x,end.y-dest.y,end.z-dest.z)<1e-6);
  }
  const carrier=berths[0],point=terrain.pointFor(0);
  assert(terrain.isBlocked(carrier.x+27,carrier.z-25));
  buoyancy(waves,.016);
  const rise=terrain.ground(point.x,point.z)-point.y;
  assert(rise>0&&rise<.01);
  assert.equal(terrain.ground(point.x,point.z),read(point).ship.y);
  assert.equal(terrain.ground(0,0),14);
});
