import { Bone, CatmullRomCurve3, MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { CCDIKSolver } from 'three/examples/jsm/animation/CCDIKSolver.js';

const { sin, cos, PI, sqrt } = Math;
const tau = 2 * PI;
const { clamp, smoothstep } = MathUtils;

// Approved front crawl. Each row is the wrist offset (metres), elbow pole and
// palm direction in the swimmer's lateral / up / forward frame. Both sides
// sample the same closed curves, mirrored and half a cycle apart.
const stroke = [
 [.00,-.02,.59,  .70,.6,-.1, .0,-.28,1],
 [.01,-.09,.59,  .65,.6,-.1, .01,-.3,1],
 [.05,-.25,.47, .87,.46,-.1, .0,-.76,.58],
 [.06,-.37,.32, .92,.48,.18, -.2,-1,.18],
 [.0,-.415,.157, 1,.45,.36, -.31,-1,-.13],
 [-.03,-.43,-.04, 1,.4,.42, -.28,-.95,-.31],
 [.018,-.38,-.274,.91,.49,.16,-.05,-.7,-.86],
 [.043,-.265,-.483,.7,.84,.0, .09,-.37,-1],
 [.076,-.168,-.553,.51,.94,0, .15,-.29,-1],
 [.175,-.085,-.393,.35,1,-.31, .14,-.68,-.79],
 [.225,-.037,-.104,.39,1,-.24,.074,-.95,-.46],
 [.205,-.015,.165,.47,1,-.38,-.15,-.89,.43],
 [.106,.009,.398,.68,1,-.31,-.22,-.55,.83],
 [.025,-.001,.546,.63,.88,-.2,-.12,-.33,.95]
];
const [wristPath, elbowPole, palmDirection] = [0, 3, 6].map(i =>
  new CatmullRomCurve3(stroke.map(row => new Vector3(row[i], row[i+2], -row[i+1])), true, 'catmullrom', .47),
);
const down = new Vector3(0, -1, 0);
function inverseBind(offset) {
  return new Quaternion().setFromUnitVectors(offset.clone().normalize(), down);
}

function armChain(limb) {
  const { s, elbow, hand, fingers } = limb;
  const a = elbow.position.length(), b = hand.position.length();
  const upperBind = inverseBind(elbow.position), lowerBind = inverseBind(hand.position);
  const fingerBind = inverseBind(fingers.position);
  // A private chain in body space avoids touching the shared skin palette or
  // traversing equipped meshes on each CCD step. Match actual limb lengths.
  const upper = new Bone(), lower = new Bone(), wrist = new Bone(), target = new Bone();
  upper.add(lower);
  lower.add(wrist);
  lower.position.y = -a;
  wrist.position.y = -b;
  const solver = new CCDIKSolver({ skeleton: { bones: [upper, lower, wrist, target] } }, [
    { target: 3, effector: 2, links: [{ index: 1 }, { index: 0 }], iteration: 23 },
  ]);
  const d = new Vector3(), pole = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3();
  const basis = new Matrix4(), forearm = new Quaternion();
  function frame(out, along, bend) {
    y.copy(d).multiplyScalar(-along).addScaledVector(pole, -bend).normalize();
    z.crossVectors(x, y);
    return out.setFromRotationMatrix(basis.makeBasis(x, y, z));
  }
  return function reach(t, inverseChest) {
    wristPath.getPoint(t, d);
    elbowPole.getPoint(t, pole);
    d.x *= s;
    pole.x *= s;
    const length = Math.min(.592, d.length()) * (a + b) / .594;
    d.normalize();
    target.matrixWorld.makeTranslation(length * d.x, length * d.y, length * d.z);
    // Seed the elbow in its pole plane to avoid switching sides on recovery.
    pole.addScaledVector(d, -d.dot(pole)).normalize();
    const along = (a*a - b*b + length*length) / (2 * length);
    const bend = .96 * sqrt(Math.max(0, a*a - along*along));
    x.crossVectors(d, pole).normalize();
    frame(upper.quaternion, along, bend);
    frame(forearm, length - along, -bend);
    lower.quaternion.copy(upper.quaternion).invert().multiply(forearm);
    upper.updateMatrixWorld(true);
    solver.update();
    limb.arm.quaternion.copy(inverseChest).multiply(upper.quaternion).multiply(upperBind);
    limb.elbow.quaternion.copy(upperBind).invert().multiply(lower.quaternion).multiply(lowerBind);
    // Keep palms facing the water during extension and back during the pull.
    palmDirection.getPoint(t, y);
    y.x *= s;
    y.normalize().negate();
    x.set(1, 0, 0).cross(y).normalize().multiplyScalar(s);
    z.crossVectors(x, y);
    forearm.copy(upper.quaternion).multiply(lower.quaternion).multiply(lowerBind).invert();
    hand.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z)).multiply(fingerBind).premultiply(forearm);
  };
}

export function oceanCrawl(rig, group) {
  const { hips, torso, chest, neck, head, bag, tails, limbs } = rig;
  const reach = limbs.map(armChain);
  const inverseChest = new Quaternion();
  let cycle = 0;
  return function swim(dt, position, heading, speed, slope = 0, submerged = false) {
    const pace = Math.abs(speed);
    const hz = .34 + .296 * smoothstep(pace, 0, 1.26) + .15 * smoothstep(pace, 1.26, 3.8);
    cycle = (cycle + dt * hz) % 1;
    const theta = cycle * tau;
    const roll = .567 * cos(theta - .75 * tau);
    const pelvis = .245 * cos(theta - .81 * tau) + .027 * sin(theta * 3);
    const breath = submerged ? 0 : sin(PI * clamp((cycle - .52) / .39, 0, 1)) ** 2;

    // The ocean controller reports a point .54 m below the surface, or the
    // desired centre of the diver. Rotate around mid-body, not the feet.
    group.position.copy(position);
    group.position.y += (submerged ? 0 : .54 - .119 * group.scale.y) +
      (.009 * cos(theta * 2) + .024 * breath) * group.scale.y;
    const pitch = submerged ? 0 : Math.atan(.126 + clamp(slope, -.38, .38));
    group.rotation.set(PI / 2 - pitch, heading, 0, 'YXZ');
    hips.position.set(.012 * sin(theta * 2), -.2, 0);
    hips.rotation.set(0, pelvis, 0);
    torso.rotation.set(0, .45 * (roll - pelvis), 0);
    chest.rotation.set(0, .55 * (roll - pelvis), 0);
    inverseChest.copy(hips.quaternion).multiply(torso.quaternion).multiply(chest.quaternion).invert();
    const turn = -.68 * roll + 1.65 * breath;
    neck.rotation.set(-.075 - .19 * breath, .56 * turn, 0);
    head.rotation.set(-.065 - .03 * breath, .44 * turn, -.09 * breath);
    bag.rotation.set(0, 0, 0);
    tails.rotation.set(.08, 0, .03 * sin(theta * 2));
    for (let i = 0; i < limbs.length; i++) {
      const { s, leg, shin, foot, fingers, tips, shadow } = limbs[i];
      shadow.visible = false;
      reach[i]((cycle + (s < 0 ? .5 : 0)) % 1, inverseChest);
      fingers.rotation.set(0, 0, -.1 * s);
      tips.rotation.set(0, 0, -.06 * s);
      const kick = 3 * theta + (s < 0 ? PI : 0);
      leg.rotation.set(-.076 + .193 * sin(kick), 0, s * .042);
      shin.rotation.set(.13 + .29 * (.5 + .5 * cos(kick)) ** 2, 0, -s * .078);
      foot.rotation.set(PI / 2 - .27, 0, -s * .105);
    }
    return theta;
  };
}
