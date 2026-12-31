import { angles, bounds3, spatialRay, unitRotation, vec3 } from '../../../engine/spatial/coordinates.js';

// Local hull sections. Expand by the radius of a person's body so shoulders
// and legs can make contact as well as the centre line.
function section(width, bottom, top, rear, front) {
  return bounds3(vec3(-width,bottom,rear),vec3(width,top,front)).expandByScalar(.2);
}

const hulls = {
  flyer: [section(.26,0,1.65,-.22,.22)],
  sword: [section(.3,-.16,.16,-1.25,1.65), section(.26,0,1.65,-.22,.22)],
  jet: [section(1.18,1.12,2.55,-7.1,7.9), section(3.9,1.48,1.9,-4.7,.15),
    section(6.2,1.51,1.8,-4.2,-3), section(1.61,.07,1.32,-2.2,-1.5), section(.23,.07,1.32,3.9,4.4)],
  dragon: [section(.68,.12,2.35,-2.1,1.85),section(.49,1.28,2.85,1.8,4.08),section(.33,.65,1.75,-7,-2)],
  submarine: [section(1.22,-1.16,1.36,-3.1,2.7)],
  raft: [section(.67,-.11,.43,-1.24,1.24)],
};
const heights = { car:1.24, motorcycle:1.56, horse:2.15, tank:2.49 };
const bodySamples = [.2,.6,1,1.4,1.62];

export function createVehicleContact(people) {
  const previous = vec3(), movement = vec3(), start = vec3(), end = vec3(), touch = vec3();
  const pose = angles(0,0,0,'YXZ'), oldRotation = unitRotation(), rotation = unitRotation();
  const ray = spatialRay();
  const customHulls = new WeakMap();
  function before(position, heading, pitch = 0, roll = 0) {
    previous.copy(position);
    oldRotation.setFromEuler(pose.set(-pitch,heading,roll)).invert();
  }
  function after(kind, position, heading, pitch = 0, roll = 0, spec) {
    movement.subVectors(position,previous);
    rotation.setFromEuler(pose.set(-pitch,heading,roll)).invert();
    if (movement.lengthSq() < 1e-10 && oldRotation.angleTo(rotation) < 1e-5) return;
    let sections=hulls[kind];
    if (!sections && spec) {
      sections=customHulls.get(spec);
      if (!sections) {
        sections=[section(spec.width,0,spec.height??heights[kind],-spec.length,spec.length)];
        if (spec.nose) sections.push(section(.22,1.5,2.28,spec.length,spec.nose));
        customHulls.set(spec,sections);
      }
    }
    if (!sections) return;
    people.forEachMasked(({id,position:feet,point}) => {
      for (const height of bodySamples) {
        start.subVectors(feet,previous); start.y += height; start.applyQuaternion(oldRotation);
        end.subVectors(feet,position); end.y += height; end.applyQuaternion(rotation);
        ray.origin.copy(start);
        ray.direction.subVectors(end,start).normalize();
        if (sections.some(box => box.containsPoint(start) || box.containsPoint(end) ||
            (ray.intersectBox(box,touch) && start.distanceToSquared(touch) <= start.distanceToSquared(end)))) {
          people.hit({kind,id,point,direction:movement.lengthSq() ? movement : end.subVectors(point,position)});
          break;
        }
      }
    });
  }
  return {before, after};
}
