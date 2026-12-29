import { Color, Vector3 } from 'three';
import { profile } from './strokes.js';

// Anchor heights above the shared foot frame. The outdoor adapter inverts
// these offsets to attach the cast to a hand, mount or tracking point.
export const sourceHeight = Object.freeze({
  rulai:1.15, xianglong:1.15, palm:1.38, yang:1.38, nezha:.83, qiong:1.15, huang:1.15, deng:1.44,
});
export const targetHeight = Object.freeze({
  xianglong:.83, palm:1.07, yang:1.07, nezha:.83, qiong:.96, huang:.96, deng:.82, lei:.96,
});

const { sin, cos, PI, min, max, exp } = Math;
const V = () => new Vector3();
const hot = new Color('#fff6d8'), ice = new Color('#e2faff');
const ashes = new Color('#bc8c62'), steam = new Color('#d7f6ff');
const clamp = t => min(1,max(0,t));
const axisY = new Vector3(0,1,0);

// These are three-dimensional, depth-tested lights. The halo and glint are
// projected onto the camera plane through their source, not onto the HUD.
export function createAccents({ beam, tint, glow, camera, right, up }) {
  const a=V(), b=V(), c=V(), d=V(), head=V(), tail=V(), dust=V(), center=V();
  function card(layer, p, width, height, color, alpha, shape) {
    if (alpha < .002) return;
    a.copy(p).addScaledVector(right,-width).addScaledVector(up,-height);
    b.copy(p).addScaledVector(right, width).addScaledVector(up,-height);
    c.copy(p).addScaledVector(right, width).addScaledVector(up, height);
    d.copy(p).addScaledVector(right,-width).addScaledVector(up, height);
    layer.quad(a,b,c,d,color,alpha,alpha,shape);
  }
  function light(at, color, core, radius, power, flare) {
    // Near a first-person camera, keep the reticle clear even when the
    // launch hand and the camera occupy effectively the same position.
    const gain = power * clamp((camera.position.distanceTo(at) - .36) / (radius * 1.4));
    card(glow,at,radius,radius,color,.54*gain,profile.bloom);
    card(glow,at,radius*.32,radius*.32,core,.75*gain,profile.bloom);
    if (flare > .01) {
      card(glow,at,radius*2.2,radius*.14,color,gain*flare*.79,profile.glint);
      card(glow,at,radius*.075,radius*.64,core,gain*flare*.86,profile.glint);
    }
  }

  function compose(skill, from, to, links, zones) {
    const { id, shield } = skill;
    const hostile = !!zones;
    const annulus = zones?.find(z => z.inner > 0);
    const source = from.clone(), target = (annulus?.origin ?? to).clone();
    source.y += sourceHeight[id] ?? .9;
    target.y += shield && !hostile ? 1 : targetHeight[id] ?? .26;
    const direction = target.clone().sub(source);
    if (direction.lengthSq() < .0001) direction.copy(axisY);
    direction.normalize();
    const side = V().crossVectors(direction,axisY);
    if (side.lengthSq() < .0001) side.set(1,0,0);
    side.normalize();
    const lift = V().crossVectors(side,direction).normalize();
    const color = new Color(skill.color);
    const core = color.b > color.r || color.g > color.r ? ice : hot;
    const heavy = id === 'rulai' || id === 'ziya' || id === 'jing' || id === 'tuxing';
    const fluid = id === 'longji' || id === 'gongming' || id === 'xianglong';
    const fire = id === 'nezha' || id === 'taiyi';
    const smoke = color.clone().lerp(heavy || fire ? ashes : steam,.6);
    const size = skill.innate ? 1.12 : heavy ? .98 : .78;
    const coil = (out, t, angle, radius) => out.copy(source)
      .addScaledVector(direction,.32*t)
      .addScaledVector(side,cos(angle)*radius)
      .addScaledVector(lift,sin(angle)*radius);

    function gather(cue) {
      const turn = cue.charge + cue.travel * .78;
      const open = clamp(1 - 1.38*cue.travel);
      const power = Math.sqrt(cue.charge) * open;
      const radius = size * (.16 + .46*(1-cue.charge) + .39*cue.travel);
      const peak = exp(-((cue.travel-.12) ** 2)*22);
      // Three ribbons spiral in toward the wrist, then snap apart. Their
      // free ends narrow along the actual trajectory, independent of yaw.
      for (let i=0; i<3; i++) {
        const start = i*2*PI/3 + 4.2*turn;
        coil(tail,-.7,start,radius*1.2);
        for (let j=1; j<=8; j++) {
          const f = j/8;
          coil(head,f-.7+cue.travel,start+f*2.1,radius*(1.2-.95*f));
          beam(tail,head,(.015+.036*f)*size,i===0?core:color,power*f*.84);
          tail.copy(head);
        }
      }
      center.copy(source).addScaledVector(direction,.12 + .29*cue.travel);
      light(center,color,core,size*(.48+.5*peak),power,peak);
    }

    function wake(pulse, t) {
      if (t >= .64 || hostile || shield || !(heavy || fire || fluid)) return;
      const reach = pulse.radius * (pulse.linear ? .53 : .88);
      const strength = clamp(t*19) * (1-t/.64) ** 2;
      const count = heavy ? 10 : 6;
      // Drag slows the ring as its displaced air rolls up. Each lobe has
      // deterministic size/lift so that pausing or stepping never flickers.
      for (let i=0; i<count; i++) {
        const angle = i*2.4 + pulse.index*1.67 + t*(fluid ? .82 : .13);
        const seed = .54+.46*cos(5.8*i+pulse.index);
        const r = (pulse.inner || 0) + (reach-(pulse.inner || 0))*(1-exp(-t*6))*(.76+.24*seed);
        const y = .06 + t*(.72+.67*seed) + (fluid ? .13*sin(5*t+i) : 0);
        dust.set(to.x+sin(angle)*r,to.y+y,to.z+cos(angle)*r);
        const w = (.28+.78*t+.31*seed)*size;
        card(heavy ? tint : glow,dust,w*1.6,w*(fire ? 1.4 : .79),smoke,strength*(heavy ? .37 : .19),profile.smoke);
      }
    }

    return function accents(cue) {
      if (!hostile && !shield && cue.travel < .72) gather(cue);
      if (cue.pulseIndex < 0) return;
      const latest = cue.pulses[cue.pulseIndex];
      const t = cue.age - latest.delay;
      const radius = size * min(2.35, .94 + .32*latest.radius);
      const power = (hostile ? .43 : .9) * (cue.impact + .24*exp(-8*t)) * cue.fade;
      const zone = annulus ?? latest;
      if (zone.inner > 0) {
        // The second palm shock and outer tide are annular. Leave their
        // empty centre dark and carry the kick around the actual rim.
        const r = zone.inner + (zone.radius-zone.inner)*clamp(t*7);
        for (let j=0; j<6; j++) {
          const phi = PI*j/3 + .47*latest.index + t*.58;
          center.set(target.x+cos(phi)*r,target.y,target.z+sin(phi)*r);
          light(center,color,core,radius*.47,power*.51,0);
        }
      } else light(target,color,core,radius*(1+.42*clamp(t*7)),power,cue.impact);
      for (const link of links) {
        center.copy(link);
        center.y += targetHeight.lei;
        light(center,color,core,radius*.68,power*.76,cue.impact);
      }
      for (let i=cue.pulseIndex; i>=0; i--) {
        const pulse = cue.pulses[i];
        const age = cue.age - pulse.delay;
        if (age >= .64) break;
        wake(pulse,age);
      }
    };
  }
  function contact(p,color,t,size) {
    if (t > .52) return;
    center.copy(p);
    center.y += .72;
    const flash = (1-t/.52)**3;
    light(center,color,hot,size*(.46+.66*t),flash,flash);
  }
  return { compose, contact };
}
