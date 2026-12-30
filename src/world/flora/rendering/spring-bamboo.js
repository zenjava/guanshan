import {openGlade} from '../../../features/hunting/domain/wildlife-range.js';
import {recordPlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import { landType, footprintRings } from '../../terrain/application/relief.js';
import { roadOccupied } from '../../terrain/rendering/village-roads.js';
import { bambooStand } from './spring-bamboo-stand.js';
import { bambooTrail } from './spring-bamboo-trail.js';

const { sin, cos, min, max, hypot } = Math;

// A ridge above the western valley, then two fingers down the far slope.
// Keep this check cheap: woodland also calls it for the entire 7 km map.
function margin(x, z) {
  if (x < -473 || x > -227 || z < -420 || z > -86) return -1;
  const edge = sin(.102*x+.056*z)*.052 + cos(.076*z-.031*x)*.081 + sin(.219*z+.185*x)*.024;
  const a = ((x+350-(z+197)*.19)/85)**2 + ((z+209)/117)**2;
  const b = ((x+315+(z+285)*.27)/73)**2 + ((z+292)/115)**2;
  const c = ((x+388-(z+334)*.32)/76)**2 + ((z+340)/65)**2;
  return 1 + edge - min(a,b,c);
}

export function bambooReserve(x, z) {
  return margin(x,z) > 0;
}

// Coordinates follow the flattest part of the ridge rather than forcing a
// level path through the DEM. The same curve drives the walk and clearances.
function ridge(ground) {
  const knots = [
    [-366,-119], [-365,-131], [-370,-139], [-375.4,-151],
    [-376,-158], [-380.9,-167], [-384,-176], [-383.2,-182],
    [-378.5,-191], [-378.3,-197], [-382,-201.5], [-390,-201.2],
    [-400,-197.6], [-407,-197.1], [-415,-200.8], [-421,-208],
  ];
  const line = new T.CatmullRomCurve3(knots.map(([x,z]) => new T.Vector3(x,0,z)));
  const length = line.getLength();
  function point(s, offset=0, lift=0) {
    const t = T.MathUtils.clamp(s/length,0,1);
    const p = line.getPointAt(t), dir = line.getTangentAt(t);
    const x = p.x - dir.z*offset, z = p.z + dir.x*offset;
    return [x,ground(x,z)+lift,z];
  }
  const samples = line.getSpacedPoints(Math.ceil(length));
  function nearest(x,z) {
    if (x < -430 || x > -355 || z < -217 || z > -110) return null;
    let best = 9*9, centre;
    for (const p of samples) {
      const d = (x-p.x)**2 + (z-p.z)**2;
      if (d < best) { best = d; centre = p; }
    }
    return centre;
  }

  const start = 38;
  const entry = point(start), eye = point(start,0,1.55), target = point(start+10,0,2.63);
  const heading = Math.atan2(target[0]-eye[0],target[2]-eye[2]);
  const steps = Math.ceil((length-start)/1.8);
  const path = Array.from({length:steps+1}, (_,i) => point(start+(length-start)*i/steps));
  const place = {
    id:'bamboo', name:'四川竹海', entry, heading, eye, target, fov:62, path,
    aerial:{ eye:[-242,86,-292], target:[-370,47,-232], fov:39 },
  };
  return {point, length, nearest, place};
}

function population(terrain, route) {
  // No use of global Math.random or Three's shared sequence. Entering the
  // grove must not reshuffle the wildlife or any of the other gardens.
  let seed = 303531;
  const roll = () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0) / 4294967296);
  const lots = [];
  for (const ring of footprintRings()) {
    const xx = ring.map(p=>p[0]), zz = ring.map(p=>p[1]);
    const left = min(...xx)-4, right = max(...xx)+4, back = min(...zz)-4, front = max(...zz)+4;
    if (left < -227 && right > -473 && back < -86 && front > -420)
      lots.push({left,right,back,front});
  }
  const stems = [], neighbours = new Map();
  function add(x,z,edgeTree=false,sucker=false) {
    const room = margin(x,z);
    if (room <= 0 || roadOccupied(x,z,3)) return;
    const p = route.nearest(x,z);
    const d = p ? hypot(p.x-x,p.z-z) : 100;
    if (d < 1.56 || (!edgeTree && d < 2.39)) return;
    if (!p && (landType(x,z)!==10 || roll() < .37*max(0,1-room*5))) return;
    for (const lot of lots)
      if (x>=lot.left && x<=lot.right && z>=lot.back && z<=lot.front) return;

    // Reject collisions, but leave the characteristic uneven thickets
    // produced by young offsets of the same running rhizome.
    const key = Math.floor(x)*1024 + Math.floor(z);
    for (let i=-1; i<=1; i++) for (let j=-1; j<=1; j++) {
      const close = neighbours.get(key+i*1024+j);
      if (close && (close.x-x)**2+(close.z-z)**2 < .36) return;
    }
    const patch = .48*sin(.157*x+.097*z)+.32*cos(.071*x-.141*z)+.2*sin(.28*z+.39*x);
    const age = roll();
    const h = (16.1 + 3.37*patch + 3.65*(roll()-.5)) * (sucker ? .36+.29*roll() : 1);
    const radius = (.048+.057*roll())*(sucker ? .52 : 1);
    let dx = (roll()-.5)*.266*h, dz = (roll()-.5)*.266*h;
    if (p && d<6.4) {
      // The approach is clear at eye level. The flexible upper culms
      // converge over the red stone path and cross above the visitor.
      const bow = (1.18+3.6*roll()) * min(1,h/14) * min(1,(6.4-d)*.37);
      dx = .75*dx+(p.x-x)*bow/d;
      dz = .75*dz+(p.z-z)*bow/d;
    }
    const y = terrain.ground(x,z);
    const sx = .25*(y-terrain.ground(x+4,z)), sz = .25*(y-terrain.ground(x,z+4));
    const stem = {x,y,z,h,dx,dz,radius,age,sx,sz,spin:roll()*Math.PI*2, light:.85+.19*patch+.26*roll()};
    neighbours.set(key,stem);
    if(!openGlade(x,z))stems.push(stem);
  }
  // Place the two irregular lines along the walk first. No row spacing
  // survives beyond the shoulders.
  for (const side of [-1,1]) {
    for (let s=roll(); s<route.length; s+=.87+1.52*roll()) {
      const [x,,z] = route.point(s,side*(1.67+roll()*.87));
      add(x,z,true);
    }
  }
  const step = 2.19;
  for (let a=-472; a<-227; a+=step) for (let b=-419; b<-86; b+=step) {
    const x = a+step*roll(), z = b+step*roll();
    add(x,z);
    if (roll()<.16) add(x+roll()*1.3-.65,z+roll()*1.9-.95,false,true);
    if (x<-351 && x>-435 && z<-108 && z>-220 && roll()<.51)
      add(x-1.3,z+.84,false,roll()<.29);
  }
  return stems;
}

export function createBamboo({scene,camera,terrain,air}) {
  const route = ridge(terrain.ground);
  const stems = population(terrain,route);
  recordPlant('bamboo',stems.length);
  const stand = bambooStand(scene,stems,air);
  // Build the detailed floor on first approach only.
  const centre = new T.Vector3(-392,45,-168);
  let trail;
  function update(dt, elapsed) {
    stand(camera.position);
    const nearby = camera.position.distanceToSquared(centre)<109*109;
    if (nearby && !trail) trail = bambooTrail(scene,terrain,route,stems,air);
    if (trail) trail.visible = nearby;
  }
  return {update, places:[route.place]};
}
