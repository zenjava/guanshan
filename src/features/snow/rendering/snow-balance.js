import {clamp,lerp,smoothstep} from '../../../engine/core/scalars.js';

const {abs,exp,max}=Math;

// A pressure change reaches the edges before the hips and shoulders. The
// gaze can anticipate the new line while the old outside ski still carries
// most of the load. This state is visual only and never feeds the integrator.
export function snowBalance(){
  const frame={load:0,lead:0,transfer:0,upper:0,brace:0,retract:0,settle:0,plant:0};
  let edge=0,along=0,previous='',last=0;
  function sample(s,dt,turn,single){
    // The crowd reuses a single rig with dt=0 across all skiers. Never
    // transport inertia from a neighbour, a chairlift, or a course warp.
    const snap=dt<=0||s.board!==previous||abs(last-s.s)>12||s.pose==='ready';
    const k=snap?0:exp(-dt*9),rapid=k*k;
    const left=s.pressureL||0,right=s.pressureR||0;
    const load=(left-right)/max(.55,left+right);
    const steer=s.steer||0;
    const change=snap?0:clamp((s.edge-edge)/max(dt,.008),-5,5);
    const air=s.grounded?0:smoothstep(s.airTime,.085,.24);
    const prepare=air*(1-smoothstep(s.clearance??1,.045,.62));
    const release=s.grounded?abs(change)*.2*(1-smoothstep(abs(s.edge),.15,.85)):0;
    const decel=snap?0:clamp((along-s.speed)/max(.12,dt*12),-1,1);
    frame.load=lerp(load,frame.load,rapid);
    frame.lead=lerp(.34*steer+.51*turn+.39*s.edge+.043*change,frame.lead,rapid);
    frame.transfer=lerp(.77*turn+.14*s.edge+.112*frame.load,frame.transfer,rapid);
    frame.upper=lerp(turn,frame.upper,k);
    frame.brace=lerp(decel,frame.brace,k);
    frame.retract=lerp(release,frame.retract,rapid);
    frame.settle=lerp(prepare,frame.settle,rapid);
    frame.plant=lerp(single?0:s.pole||0,frame.plant,rapid);
    edge=s.edge;along=s.speed;last=s.s;previous=s.board;
    return frame;
  }
  function reset(){previous=''}
  return {sample,reset};
}
