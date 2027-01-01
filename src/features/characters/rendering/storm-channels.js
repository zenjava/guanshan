import {Color, Vector3} from 'three';
import {createLightningArcs, dischargePaths, shortDischarge} from '../../../world/weather/application/climate-lightning.js';
import {createStormImpacts} from '../../../world/weather/rendering/storm-impacts.js';
import {smoothstep} from '../../../engine/core/scalars.js';

const vector = (x,y,z) => new Vector3(x,y,z);
const tau = Math.PI * 2;

// The casting conduit and the lightning inside the cloud never cause damage.
// Grounded channels enter this pool only after the combat system accepts a hit.
export function createStormChannels(root) {
  const power = {value:1};
  // At the fastest setting six overlapping waves can hold thirty channels.
  // Bound their memory once, then upload only occupied ranges.
  const arcs = createLightningArcs(root, power, {capacity:20032, width:1.38, tint:new Color(.36,.56,1.06)});
  arcs.mesh.name = '雷神 · 分叉先导与回击';
  const impacts = createStormImpacts(root,32);
  const hand = vector(), offset = vector();
  const paths = [], strikes = [];
  let sky, charged, lastCharge = -1;
  function present(branches, level, progress = 1, translate) {
    if (level <= .009) return;
    for (const branch of branches) {
      branch.level = level;
      branch.progress = progress;
      branch.offset = translate;
      paths.push(branch);
    }
  }
  function bolt(from, to, age, floorAt) {
    const root = to.clone();
    const head = vector(to.x + (Math.random()-.5)*26, to.y + 46 + Math.random()*12, to.z + (Math.random()-.5)*22);
    const y = floorAt?.(root.x, root.z);
    const ground = root.clone();
    ground.y = Number.isFinite(y) && Math.abs(y - root.y) < 3 ? y + .09 : root.y - 1.08;
    const branches = dischargePaths({head,root}, Math.random);
    // A second, much thinner streamer links the caster during the opening.
    if (age < 1.7) branches.push(...shortDischarge(from.clone(),root).map(branch=>({
      ...branch,power:branch.power*.72,
    })));
    branches.push(...shortDischarge(root,ground));
    for (let j = 0; j < 5; j++) {
      const angle = j*tau/5 + Math.random()*.63, reach = .7 + Math.random()*1.34;
      const foot = ground.clone().add(vector(reach*Math.cos(angle),.02,reach*Math.sin(angle)));
      const floor = floorAt?.(foot.x, foot.z);
      if (Number.isFinite(floor) && Math.abs(floor-ground.y)<1) foot.y = floor + .09;
      branches.push(...shortDischarge(root,foot));
    }
    strikes.push({at:age, branches, ground});
  }
  function cloud(head, foot, age) {
    sky = {at:age, head, foot, branches:dischargePaths({head,root:foot,inCloud:true},Math.random)};
  }
  function draw(age, emitter, pulse, soft, fade) {
    const dim = fade * (soft ? .40 : 1);
    power.value = dim;
    paths.length = 0;
    impacts.begin();
    // Hand-relative geometry travels with the weapon. Keep its branching
    // intact across the leader, return stroke and the dimmer afterglow.
    const charge = smoothstep(age, .04, .65);
    if (charge > 0 && emitter) {
      hand.copy(emitter);
      if (age - lastCharge >= .72) {
        lastCharge = age;
        const head = vector(-13 + 4*Math.random(),37, -9 + 7*Math.random());
        charged = dischargePaths({head,root:vector()}, Math.random);
        for (let j = 0; j < 5; j++) {
          const angle = j*tau/5;
          const p = vector(.26*Math.cos(angle),.06+.13*Math.sin(angle),.21*Math.sin(angle));
          charged.push(...shortDischarge(p, vector()));
        }
      }
      offset.copy(hand);
      present(charged, charge*(.35 + .43*pulse + .08*Math.sin(age*5.7)), 1, offset);
      impacts.glow(hand, 67, dim*charge*(.26+.33*pulse));
      impacts.glow(hand, 14, dim*charge*.9);
    }
    if (sky) {
      const life = age - sky.at;
      const progress = smoothstep(life, 0, .086);
      const strength = life < .086 ? .31 : .87*Math.exp(-3.3*(life-.086)) + .22*pulse;
      if (life < 1.39) present(sky.branches, strength, progress);
    }
    for (const hit of strikes) {
      const t = age - hit.at;
      const after = .22 * Math.exp(-(((t-.119)/.029)**2));
      present(hit.branches, .93*Math.exp(-t*7.7) + after);
      impacts.impact(hit.ground,t,dim);
    }
    arcs.mesh.visible = paths.length > 0;
    if (paths.length) arcs.write(paths);
    impacts.finish();
  }
  return {
    bolt, cloud, draw,
    prune(age) {
      while (strikes.length && age - strikes[0].at > .58) strikes.shift();
    },
    clear() {
      strikes.length = paths.length = 0;
      sky = charged = null;
      lastCharge = -1;
      arcs.mesh.visible = false;
      impacts.begin();
      impacts.finish();
    },
  };
}
