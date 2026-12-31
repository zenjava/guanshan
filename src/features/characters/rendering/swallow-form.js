import { Group, MathUtils } from 'three';
import { air } from '../../../world/weather/application/weather.js';
import { plumage, swallowRig } from '../../hunting/rendering/bird-rigs.js';

export function swallowForm() {
  const root = new Group();
  const { body, head, legs, lids, tail, wings } = swallowRig(root, plumage(air.uWet), 0, true);
  return {root, stride:.24, pose(t, phase, speed) {
    const flight = MathUtils.smoothstep(speed, .015, .29);
    const beat = Math.sin(38*t);
    body.position.y = .0326 + flight*(.071+.008*beat);
    body.rotation.z = .13 - flight*(.17+.065*beat);
    head.rotation.z = -.7*body.rotation.z;
    head.rotation.y = .24*Math.sin(2.2*t)*(1-flight);
    legs.visible = flight < .78;
    legs.position.y = flight*.075;
    legs.rotation.z = -flight*1.2;
    const blink = Math.max(0, Math.cos(t*2.3+1.7))**110;
    lids.visible = blink > .01;
    lids.scale.y = Math.max(.001,blink);
    tail.rotation.z = -.04 + flight*.09;
    tail.morphTargetInfluences[0] = flight*(.40+.10*beat);
    for (const {s, joint, wing} of wings) {
      joint.rotation.x = -s*flight*(.12+.83*beat);
      const flex = .5+.47*Math.cos(38*t);
      wing.morphTargetInfluences[0] = flight*(1-flex);
      wing.morphTargetInfluences[1] = flight*flex;
    }
  }};
}
