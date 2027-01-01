import {Color} from 'three';
import {createLightningArcs, dischargePaths, shortDischarge} from '../../../world/weather/application/climate-lightning.js';
import {createStormImpacts} from '../../../world/weather/rendering/storm-impacts.js';

export function hammerLightning(scene, groundAt, radius, hammerTip, gold = false) {
  const root = groundAt(0,0);
  const head = groundAt(-2.6,.7);
  head.y = root.y + (gold ? 46 : 15);
  const paths = dischargePaths({head, root},Math.random);
  if (hammerTip) paths.push(...shortDischarge(hammerTip, root));
  const count = gold ? 10 : 5;
  for (let i=0; i<count; i++) {
    const angle = Math.PI*2*i/count + .15;
    const length = radius * (gold ? .96 : .72);
    const s = length*Math.sin(angle), c = length*Math.cos(angle);
    const channel = shortDischarge(root,groundAt(s,c));
    const main = channel[0].points;
    for (let j=1; j<main.length-1; j++) {
      // Follow steps and slopes instead of drawing a straight chord through them.
      const k = j/(main.length-1);
      main[j].y = groundAt(s*k,c*k).y + .09 + Math.random()*.14;
    }
    paths.push(...channel);
  }
  const soft = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const intensity = soft ? .39 : 1;
  const flash = {value:intensity};
  const arcs = createLightningArcs(scene,flash,{
    capacity:832, width:gold ? 1.82 : 1.39,
    tint:gold ? new Color(1,.45,.042) : new Color(.24,.51,1),
  });
  arcs.mesh.name = '雷神之锤 · 放电通道';
  arcs.mesh.visible = true;
  arcs.write(paths);
  const drops = createStormImpacts(scene,1,gold);
  function fade(age) {
    const decay = Math.max(0,1-age/(gold?.76:.45));
    const after = .24*Math.exp(-(((age-.135)/.043)**2));
    flash.value = intensity * decay**1.7 * (.71 + after);
    drops.begin();
    drops.impact(root,age,intensity*decay);
    drops.finish();
  }
  fade(0);
  return {
    fade,
    dispose() {
      arcs.mesh.removeFromParent();
      arcs.mesh.geometry.dispose();
      arcs.mesh.material.dispose();
      drops.dispose();
    },
  };
}
