// Browser-only calibration. Measure actual flow down the black course and
// through the next turn, including braking and the controller's snow contact.
import { createSnowRoute } from '../src/features/snow/domain/snow-route.js';
import { createSnowContact } from '../src/features/snow/domain/snow-contact.js';
import { createSnowSurface } from '../src/features/snow/rendering/snow-surface.js';

const dt = 1 / 120, plan = { black: true, blue: false };
const f = x => +x.toFixed(4);
function descend(route, board, mode) {
  const through = mode.startsWith('full'), wind = mode === 'wind';
  const env = { time: 0, weather: wind ? 'storm' : 'clear', compact: true,
    wind: wind ? { x: 8, y: 0, z: 6 } : { x: 0, y: 0, z: 0 } };
  const surface = createSnowSurface({ env });
  const model = createSnowContact({ route, env, surface });
  const r = model.reset({ s: through ? 1370 : 1530, board, foot: mode === 'tuck' ? -1 : 1,
    plan, speed: through ? 18 : 3.5 });
  const input = { assist: true, drive: mode === 'full-drive' ? 1 : 0, tuck: mode === 'tuck' || mode === 'full-drive' };
  let samples = [], start, time, next = 0, peak = 0, peakAt, first, last, duration = 0, longest = 0, streak = 0;
  let entry, exit, stopped, maxLoad = 0, minRoom = Infinity, maxOffset = 0, air = 0, airHeight = 0, onSnow = 0;
  let maxChange = 0, delta = 0, interrupted = false, brakeStart;
  for (let i = 0; i < 6900 && r.s < 2290; i++) {
    const before = r.speed;
    if (mode === 'brake' && r.s > 1850) {
      brakeStart ??= r.s;
      input.brake = true;
    }
    if (mode === 'steer') input.steer = r.s < 1630 ? .46 : r.s < 1700 ? -.56 : 0;
    env.time += dt;
    model.step(dt, input);
    surface.stamp(r,dt);
    if (!Number.isFinite(r.s + r.speed + r.normalLoad + r.y)) throw new Error('非数值 '+mode);
    if (r.s < 1530) continue;
    start ??= i * dt;
    entry ??= r.speed * 3.6;
    const metres = (r.s - 1530) * 49 / 60;
    const kmh = r.speed * 3.6;
    minRoom = Math.min(minRoom, r.width/2 - Math.abs(r.d));
    maxOffset = Math.max(maxOffset, Math.abs(r.d));
    maxLoad = Math.max(maxLoad,r.normalLoad);
    maxChange = Math.max(maxChange,Math.abs(before-r.speed));
    delta = Math.max(delta,Math.abs(r.y-route.height(r.x,r.z)));
    if (!r.grounded) { air++; airHeight = Math.max(airHeight,r.clearance); }
    if (r.s <= 2130) {
      if(kmh>peak){peak=kmh;peakAt=metres}
      if(kmh>=120) {
        first ??= metres; last = metres; duration += dt; streak += dt; longest = Math.max(longest,streak);
        if(r.grounded)onSnow+=dt;
      } else streak = 0;
      if(metres>=next && mode === 'start'){
        samples.push([metres,r.s,r.slope*180/Math.PI,kmh,r.normalLoad,r.d,r.brakeForce/78,r.clearance].map(f));
        next += 20;
      }
    } else if(exit===undefined){
      exit = kmh; time = i*dt-start;
    }
    if(r.parked){stopped=metres;break}
    if(r.lastCollision){interrupted=true;break}
  }
  model.dispose();surface.dispose();
  const complete = mode==='brake' ? !!stopped && stopped < 490 : r.s>=2290 && exit<88;
  return {board,mode,pass:complete && peak>=120 && (mode==='brake'||longest>1.5)
    && !r.falls && !interrupted && minRoom>1 && maxChange<.3,
    entry,peak,peakAt,first,last,duration,longest,onSnow,exit,time,falls:r.falls,cause:r.fallCause,
    finalS:r.s,collision:r.lastCollision,stopped,brakeStart,airSeconds:air*dt,airHeight,maxLoad,maxChange,
    minRoom,maxOffset,delta,samples:samples.length?samples:undefined};
}
export function speedCases(){
  const route = createSnowRoute(), runs = [];
  const dz = route.at(1530).z-route.at(2130).z;
  let slope = 0, steepLength = 0, length = 0, prev = route.at(1530,0,plan);
  for (let n = 1; n <= 1200; n++) {
    const p = route.at(1530+n/2,0,plan);
    const step = Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z);
    const angle = p.slope*180/Math.PI;
    slope=Math.max(slope,angle);
    if(angle>45)steepLength+=step;
    length+=step;prev=p;
  }
  for(const board of ['ski','snowboard'])for(const action of ['start','full','tuck','full-drive','wind','steer','brake']){
    runs.push(descend(route,board,action));
  }
  return {dz,slope,steepLength,length,columns:['metres','s','slope','kmh','load','d','checking','clearance'],
    runs:JSON.parse(JSON.stringify(runs,(_,v)=>typeof v==='number'?f(v):v))};
}
