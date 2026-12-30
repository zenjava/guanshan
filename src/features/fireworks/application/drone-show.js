import { formations } from '../domain/drone-formations.js';
import { droneStage } from '../rendering/drone-stage.js';

const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
function smoothstep(x,min,max){
  const t=clamp((x-min)/(max-min),0,1);
  return t*t*(3-2*t);
}
export function droneShow(scene,camera) {
  const frames = formations();
  const count = frames[0].points.length;
  const stage=droneStage(scene,camera,count);
  const {eye,forward,up,right,depth,span,values,clip,dispose}=stage;
  const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const beat = [-10,-10];
  const softness = calm ? .36 : 1;
  function pulse(side,time) { beat[side<0?0:1]=time; }
  function move(time) {
    stage.begin(time);
    const {near,margin}=stage;
    let visible = 0;
    let index=0;
    while (index<frames.length-1 && time>frames[index].leave) index++;
    const a = frames[Math.max(0,index-1)], b = frames[index];
    const phase = index ? clamp((time-a.leave)/(b.at-a.leave),0,1) : 1;
    const sweep = Math.sin(phase*Math.PI);
    const open = smoothstep(time,.1,1.69)*(1-smoothstep(time,44.35,48.96));
    for (let i=0; i<count; i++) {
      const from=a.points[i], to=b.points[i];
      const u = phase+.023*sweep*Math.sin(from.x*3+from.y*3.6);
      const t = u*u*(3-2*u), back = 1-t;
      const arc = 4*t*back;
      const x = from.x*back+to.x*t + arc*.028*Math.sin(from.y*3);
      const wing = from.flap*back+to.flap*t;
      const bob = Math.sin(time*1.86+i*31.52);
      const y = from.y*back+to.y*t + arc*(.069+.035*Math.cos(x*3.1))
        + softness*(.0017*bob + .097*wing*Math.sin(time*2.56-wing*1.85));
      const z = from.z*back+to.z*t + .053*arc*Math.sin(i*2.41)
        + softness*.067*wing*Math.cos(time*2.56-wing*1.85);
      const d = depth*(1+z*span), dx=x*span*d, dy=(.119+y*span)*d;
      const px = eye.x+forward.x*d+right.x*dx+up.x*dy;
      const py = eye.y+forward.y*d+right.y*dx+up.y*dy;
      const pz = eye.z+forward.z*d+right.z*dx+up.z*dy;
      if (near) {
        // A close-up may contain only a few of the 512 aircraft. Cull before
        // uploading transforms, retaining a margin for propellers and halos.
        const w = clip[3]*px+clip[7]*py+clip[11]*pz+clip[15];
        const edge = w*1.068+margin;
        if (w<-.5 || Math.abs(clip[0]*px+clip[4]*py+clip[8]*pz+clip[12])>edge
          || Math.abs(clip[1]*px+clip[5]*py+clip[9]*pz+clip[13])>edge) continue;
      }
      const off=visible++*8;
      values[off]=px; values[off+1]=py; values[off+2]=pz;
      values[off+3] = i*1.37+.18*bob+.32*arc;
      // Each rear break sends a pulse inwards through its half of the fleet.
      const band = (time-beat[x<0?0:1])*1.64+Math.abs(x)-.96;
      const flash = Math.max(0,1-11*band*band);
      const wash = Math.sin(time*2.81+x*5.46-y*2.59);
      values[off+4] = from.r*back+to.r*t;
      values[off+5] = from.g*back+to.g*t;
      values[off+6] = from.b*back+to.b*t;
      values[off+7] = open*(1-.52*arc)*(.88+softness*(.16*wash+.49*flash*flash+.055*bob));
    }
    stage.upload(visible);
  }
  return {count,move,pulse,dispose};
}
