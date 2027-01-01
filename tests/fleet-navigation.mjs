import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clearRoute,navigation} from '../src/features/ocean/domain/navigation.js';
import {mooring,berths,station,placeFormation,deckPoint,buoyancy} from '../src/world/ocean/domain/berths.js';
import {globalPoint,islands,outer} from '../src/world/ocean/domain/geography.js';
import {fleetGame} from '../src/features/ocean/domain/fleet.js';
const idle={x:0,y:0};
test('route clearance covers the segment, not just the destination',()=>{
  assert(clearRoute(station,globalPoint(26000,9200)));
  assert(!clearRoute(station,globalPoint(outer,9000)));
  assert(!clearRoute(station,globalPoint(100,21000)));
  assert(!clearRoute(station,globalPoint(3000,3000)));
  assert(!clearRoute(station,globalPoint(11000,9000)));
  assert(!clearRoute(station,islands[0]));
  assert(!clearRoute(station,{x:NaN,z:2}));
});
test('autopilot turns, stops exactly, and all six rotated landing pads remain usable',t=>{
  const terrain={ground:()=>0,isBlocked:()=>false};
  mooring(terrain);buoyancy({state:{mean:3}},0);
  const game=fleetGame(),nav=navigation(berths),dest=globalPoint(26000,9200);
  t.after(()=>placeFormation(berths,station.x,station.z,0));
  assert(nav.sail(dest));assert(!nav.sail(islands[0]));assert.deepEqual(nav.target,dest);
  nav.step(.1,idle);assert.equal(nav.gear,0);
  for(let i=0;i<2000&&nav.target;i++)nav.step(.05,idle);
  assert(!nav.target);assert.equal(nav.gear,0);
  assert.equal(berths[0].x,dest.x);assert.equal(berths[0].z,dest.z);
  assert(!terrain.deckAt(station.x,station.z));
  for(const v of berths){
    const p=terrain.pointFor(v.i);
    assert.equal(terrain.deckAt(p.x,p.z).v,v);
    assert.equal(terrain.ground(p.x,p.z),v.h+3);
    assert(!terrain.isBlocked(p.x,p.z));
    assert.equal(game.vessels[v.i].x,v.x);
    assert(Math.abs(Math.hypot(v.x-dest.x,v.z-dest.z)-Math.hypot(v.dx,v.dz))<1e-8);
  }
  const obstacle=deckPoint(berths[0],27,-25);
  assert(terrain.isBlocked(obstacle.x,obstacle.z));
  game.command('reset');assert.deepEqual(game.centre,dest);
});
test('manual override, edge-triggered gears, turn direction and boundary stop',()=>{
  const ships=berths.map(v=>({...v})),nav=navigation(ships);
  assert(nav.sail(globalPoint(26000,9200)));
  const h=nav.status().heading;
  for(let i=0;i<10;i++)nav.step(.1,{x:1,y:1});
  assert.equal(nav.gear,1);assert(!nav.target);assert(nav.status().heading>h);
  nav.halt();assert.equal(nav.gear,0);
  const edge=globalPoint(451,25000),west=globalPoint(-1,0);
  placeFormation(ships,edge.x,edge.z,Math.atan2(west.x,west.z));
  nav.adjust(3);assert.match(nav.step(.15,idle),/停船/);assert.equal(nav.gear,0);
  assert.equal(ships[0].x,edge.x);
});
