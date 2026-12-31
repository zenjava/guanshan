import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { sin, cos, PI } = Math;
const sides = [-1, 1];
const models = new Map();
const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68, metalness: .16 });
const sphere = new T.SphereGeometry(1, 16, 12);
const faceted = new T.IcosahedronGeometry(1, 1);
const box = new T.BoxGeometry(1, 1, 1);
const up = new T.Vector3(0, 1, 0);

export function sculpt() {
  const parts = new Map();
  function add(part, geometry, color) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (g !== geometry) geometry.dispose();
    g.deleteAttribute('uv');
    const { r, g: green, b } = new T.Color(color);
    const positions = g.attributes.position;
    const colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const shade = .95 + .05 * sin(positions.getX(i) * 29 + positions.getY(i) * 43 + positions.getZ(i) * 37);
      colors.set([r * shade, green * shade, b * shade], i * 3);
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    if (!parts.has(part)) parts.set(part, []);
    parts.get(part).push(g);
  }
  function solid(part, shape, color, position, size, rotation = [0, 0, 0]) {
    const g = shape.clone().scale(...size);
    g.rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...position);
    add(part, g, color);
  }
  function tube(part, color, points, r, segments = 14) {
    const path = new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p)));
    add(part, new T.TubeGeometry(path, segments, r, 7, false), color);
  }
  function rod(part, color, start, end, bottom, top = bottom) {
    const a = new T.Vector3(...start), b = new T.Vector3(...end), axis = b.clone().sub(a);
    const g = new T.CylinderGeometry(top, bottom, axis.length(), 12);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()));
    g.translate(...a.lerp(b, .5));
    add(part, g, color);
  }
  function mantle(part, color, length, width, fold) {
    const vertices = [], indices = [], columns = 20, rows = 12;
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      for (let col = 0; col <= columns; col++) {
        const u = col / columns * 2 - 1;
        vertices.push(u * width * (.64 + .36 * t),
          .17 - length * t + .036 * sin(u * 9) * t,
          -.128 - fold * t + .032 * cos(u * 15) + .096 * u * u);
        if (col && row) {
          const i = row * (columns + 1) + col, j = i - columns - 1;
          indices.push(j - 1, i - 1, j, j, i - 1, i);
        }
      }
    }
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    const back = g.clone();
    const faces = back.index.array;
    for (let i = 0; i < faces.length; i += 3) [faces[i], faces[i + 1]] = [faces[i + 1], faces[i]];
    back.computeVertexNormals();
    add(part, g, color);
    add(part, back, color);
  }
  return {
    egg: (...args) => solid(args[0], sphere, ...args.slice(1)),
    plate: (...args) => solid(args[0], faceted, ...args.slice(1)),
    block: (...args) => solid(args[0], box, ...args.slice(1)),
    tube, rod, mantle,
    finish() {
      return Object.fromEntries([...parts].map(([part, pieces]) => {
        const geometry = mergeGeometries(pieces);
        for (const piece of pieces) piece.dispose();
        return [part, geometry];
      }));
    },
  };
}

// Sculpted from Tencent's hero art, Marvel's Thor teaser, and the official ONE PIECE profile.
function wukong({ egg, plate, tube, rod, mantle }) {
  const fur = 0x633421, mane = 0x9b4e28, face = 0xd59b62, gold = 0xebaa38;
  const darkGold = 0xa86524, trim = 0xffdd78, teal = 0x246271, blue = 0x2d8294, red = 0xa13529;
  egg('hips', teal, [0, .006, 0], [.165, .135, .125]);
  egg('hips', red, [0, .075, 0], [.18, .056, .137]);
  plate('hips', gold, [0, .072, .137], [.069, .057, .024]);
  plate('hips', darkGold, [0, -.065, .108], [.105, .133, .035]);
  tube('hips', mane, [[0, .005, -.09], [.04, -.08, -.27], [.18, .022, -.44], [.20, .20, -.51], [.10, .28, -.48]], .029);
  egg('torso', teal, [0, .059, 0], [.148, .19, .119]);
  egg('chest', fur, [0, .062, 0], [.217, .199, .131]);
  egg('chest', blue, [0, .226, .007], [.119, .06, .106]);
  egg('neck', fur, [0, .053, .007], [.079, .068, .078]);
  mantle('chest', teal, .46, .13, .16);
  plate('chest', gold, [0, .045, .128], [.122, .132, .033]);
  plate('chest', 0x237d87, [0, .063, .155], [.052, .062, .021]);
  egg('head', mane, [0, .105, -.008], [.14, .157, .115]);
  egg('head', fur, [0, .083, -.032], [.13, .126, .114]);
  egg('head', face, [0, .077, .081], [.094, .092, .065]);
  egg('head', 0xe6b681, [0, .035, .119], [.078, .049, .051]);
  egg('head', 0x44231b, [0, .065, .158], [.029, .015, .016]);
  tube('head', 0x673d28, [[-.043, .028, .154], [0, .023, .168], [.043, .028, .154]], .004, 7);
  for (const s of sides) {
    egg('head', mane, [s * .133, .104, -.003], [.036, .047, .028]);
    egg('head', face, [s * .144, .103, .016], [.019, .03, .012]);
    plate('head', mane, [s * .098, .052, .048], [.051, .101, .06], [0, 0, s * .32]);
    egg('head', 0xffe4a4, [s * .044, .104, .132], [.023, .014, .010]);
    egg('head', 0x1e1817, [s * .040, .104, .141], [.009, .010, .007]);
    plate('head', fur, [s * .045, .121, .129], [.041, .011, .020], [0, 0, s * .25]);
    tube('head', gold, [[s * .124, .150, .035], [s * .108, .157, .091], [s * .053, .154, .124],
      [s * .027, .173, .128], [s * .036, .192, .109], [s * .066, .180, .095]], .012);
    plate('head', red, [s * .09, .202, -.025], [.035, .099, .040], [-.39, 0, -s * .31]);
    plate('arm' + s, darkGold, [s * .038, -.010, 0], [.131, .107, .126], [0, 0, s * .27]);
    plate('arm' + s, gold, [s * .047, .018, .033], [.126, .076, .101], [0, 0, s * .36]);
    for (let i = 0; i < 3; i++) {
      plate('arm' + s, i % 2 ? gold : trim, [s * (.023 + i * .04), .036 - i * .035, .105],
        [.038, .033, .022], [0, 0, s * .34]);
    }
  }
  legsAndHands({ egg, plate, rod }, { under: fur, pants: teal, boot: 0x492823, armor: darkGold, trim, skin: face });
  staff(rod, 'staff');
}

function staff(rod, part) {
  rod(part, 0x7d2922, [0, -.55, 0], [0, 1.31, 0], .024);
  for (const end of [-.53, 1.29]) {
    const s = Math.sign(end);
    rod(part, 0xe6a83b, [0, end - s * .24, 0], [0, end, 0], .037);
    for (const band of [0, .054, .214]) {
      const y = end - s * band;
      rod(part, 0xffda71, [0, y - .012, 0], [0, y + .012, 0], .041);
    }
  }
}

function thor({ egg, plate, block, tube, rod, mantle }) {
  const leather = 0x302925, panels = 0x44474a, steel = 0xa6a29a, brass = 0x9b8060;
  const skin = 0xc7916f, beard = 0x6d4b32, hair = 0xa07d48, locks = 0xc9a16b;
  egg('hips', leather, [0, .018, 0], [.173, .141, .116]);
  egg('hips', 0x392a24, [0, .076, 0], [.177, .042, .132]);
  block('hips', brass, [0, .084, .133], [.084, .061, .026]);
  egg('torso', leather, [0, .07, .003], [.156, .190, .127]);
  egg('chest', panels, [0, .049, -.008], [.219, .208, .156]);
  mantle('chest', 0x762e30, 1.02, .32, .138);
  egg('neck', skin, [0, .047, .003], [.073, .068, .067]);
  egg('head', skin, [0, .089, .015], [.105, .134, .094]);
  egg('head', skin, [0, .081, .102], [.021, .032, .020]);
  egg('head', hair, [0, .168, -.019], [.110, .066, .108]);
  egg('head', beard, [0, .032, .062], [.091, .078, .071]);
  egg('head', skin, [0, .048, .120], [.038, .014, .014]);
  tube('head', beard, [[-.036, .056, .115], [0, .059, .127], [.036, .056, .115]], .012, 8);
  for (const s of sides) {
    egg('head', skin, [s * .102, .083, .015], [.019, .035, .022]);
    egg('head', 0xf4ded0, [s * .038, .108, .099], [.025, .009, .011]);
    egg('head', 0x344555, [s * .038, .108, .108], [.008, .008, .005]);
    tube('head', beard, [[s * .015, .125, .107], [s * .040, .132, .105], [s * .067, .124, .089]], .006, 7);
    for (let i = 0; i < 4; i++) {
      tube('head', i % 2 ? hair : locks, [[s * (.025 + i * .023), .184 - i * .009, .054],
        [s * (.046 + i * .018), .192 - i * .009, -.031], [s * (.051 + i * .015), .127 - i * .019, -.094],
        [s * (.041 + i * .018), .012 - i * .01, -.109]], .015 - i * .0015);
    }
    plate('arm' + s, leather, [s * .039, -.005, -.012], [.105, .111, .110]);
    plate('arm' + s, panels, [s * .043, .009, .004], [.100, .082, .099]);
    for (let i = 0; i < 3; i++) {
      const y = .147 - i * .069;
      const x = s * (.127 - i * .026);
      egg('chest', i ? brass : steel, [x, y, .127 + i * .007], [.038, .037, .026]);
      egg('chest', leather, [x, y, .150 + i * .006], [.018, .018, .009]);
    }
  }
  legsAndHands({ egg, plate, rod }, { under: leather, pants: panels, boot: 0x272322, armor: 0x4a403b, trim: brass, skin });
  rod('hammer', leather, [0, -.27, 0], [0, .35, 0], .031);
  for (let i = 0; i < 7; i++) rod('hammer', brass, [0, -.24 + .04 * i, 0], [0, -.23 + .04 * i, 0], .033);
  block('hammer', panels, [0, .35, 0], [.28, .14, .13]);
  block('hammer', steel, [0, .35, 0], [.248, .117, .142]);
}

function zoro({ egg, plate, rod, tube, mantle, block }) {
  const skin = 0xd0a07d, green = 0x335c30, robe = 0x294732, edges = 0x738755, hair = 0x568342;
  const steel = 0xd0d6d1, gold = 0xddb663, sash = 0x9e3238;
  egg('hips', 0x33312e, [0, .010, 0], [.173, .136, .12]);
  egg('hips', sash, [0, .065, 0], [.185, .095, .128]);
  for (let i = 0; i < 3; i++) {
    egg('hips', i % 2 ? sash : 0xbc4a46, [0, .04 + .032 * i, .002], [.186, .026, .131]);
  }
  mantle('hips', robe, .74, .238, .12);
  egg('torso', robe, [0, .063, -.015], [.168, .188, .119]);
  egg('chest', skin, [0, .081, .013], [.213, .186, .144]);
  egg('chest', robe, [0, .105, -.094], [.222, .157, .088]);
  egg('neck', skin, [0, .039, .001], [.071, .066, .066]);
  egg('head', skin, [0, .084, .006], [.111, .133, .102]);
  egg('head', skin, [0, .073, .100], [.021, .030, .024]);
  egg('head', green, [0, .167, -.014], [.116, .072, .107]);
  for (let i = 0; i < 15; i++) {
    const a = i * PI * 2 / 15;
    plate('head', i % 3 ? hair : green, [.086 * sin(a), .190 + .017 * cos(a * 3), -.012 + .078 * cos(a)],
      [.033, .063, .029], [-.31, a, -.21 * sin(a)]);
  }
  tube('head', 0x613b35, [[.045, .145, .091], [.043, .114, .106], [.044, .087, .103]], .0035);
  tube('head', 0x55352d, [[-.024, .040, .100], [0, .037, .108], [.032, .040, .101]], .0045, 7);
  tube('chest', 0x995a52, [[-.115, .168, .109], [-.03, .086, .154], [.053, .017, .130], [.098, -.042, .109]], .006);
  for (const s of sides) {
    egg('head', skin, [s * .103, .079, -.006], [.021, .038, .023]);
    egg('head', s < 0 ? 0xf8e5cf : 0x633d35, [s * .045, .117, .093], [.026, s < 0 ? .009 : .004, .012]);
    if (s < 0) egg('head', 0x282522, [-.045, .117, .103], [.008, .009, .005]);
    tube('head', 0x362b25, [[s * .018, .130, .102], [s * .041, .136, .101], [s * .070, .134, .088]], .0055);
    egg('chest', robe, [s * .168, .035, .055], [.079, .189, .114], [0, 0, s * .22]);
    tube('chest', edges, [[s * .159, .225, .08], [s * .128, .138, .114],
      [s * .112, .043, .123], [s * .086, -.116, .105]], .016);
    egg('arm' + s, green, [s * .031, -.086, 0], [.085, .156, .088]);
  }
  for (let i = 0; i < 3; i++) {
    const x = .103 + .015 * i, z = .014 - .026 * i;
    rod('head', gold, [x, .053, z], [x + .002, .017, z], .006);
    const start = [.193 + i * .028, .043 - .038 * i, .131 - .018 * i];
    const end = [start[0] + .067, start[1] - .55, start[2] - .59];
    rod('scabbards', [0xeae0c4, 0x502734, 0x262425][i], start, end, .024, .02);
    rod('scabbards', gold, start, [start[0] + .009, start[1] - .075, start[2] - .08], .027);
  }
  legsAndHands({ egg, plate, rod }, { under: robe, pants: 0x30332c, boot: 0x252727, armor: 0x393d33, trim: green, skin });
  for (const part of ['mouthBlade', 'offBlade']) {
    block(part, steel, [0, .36, 0], [.044, .67, .016], [0, .63, 0]);
    plate(part, steel, [0, .704, 0], [.024, .052, .013]);
    block(part, gold, [0, .024, 0], [.104, .028, .075]);
    rod(part, 0xc8bc9a, [0, -.24, 0], [0, .014, 0], .019);
    for (let i = 0; i < 6; i++) {
      const y = -.22 + .037 * i;
      rod(part, 0x344039, [0, y - .005, 0], [0, y + .005, 0], .021);
    }
  }
}

function legsAndHands({ egg, plate, rod }, { under, pants, boot, armor, trim, skin }) {
  for (const s of sides) {
    egg('arm' + s, under, [s * .026, -.144, 0], [.068, .176, .077]);
    rod('elbow' + s, under, [0, -.227, 0], [0, -.011, 0], .042, .063);
    plate('elbow' + s, armor, [s * .011, -.133, .024], [.068, .108, .060]);
    rod('elbow' + s, trim, [0, -.203, 0], [0, -.183, 0], .054);
    egg('hand' + s, skin, [0, -.055, 0], [.044, .073, .040]);
    egg('hand' + s, skin, [-s * .033, -.035, .026], [.020, .043, .022]);
    egg('leg' + s, pants, [0, -.197, 0], [.096, .257, .098]);
    egg('shin' + s, boot, [0, -.195, -.006], [.075, .232, .083]);
    plate('shin' + s, armor, [0, -.112, .064], [.077, .128, .045]);
    plate('shin' + s, trim, [0, -.015, .079], [.047, .052, .022]);
    egg('foot' + s, boot, [0, -.031, .055], [.079, .052, .151]);
    egg('foot' + s, armor, [0, -.012, .124], [.071, .038, .072]);
  }
}

export function characterParts(id) {
  if (!models.has(id)) {
    const author = sculpt();
    ({ wukong, thor, zoro })[id](author);
    models.set(id, author.finish());
  }
  return models.get(id);
}

const armPart = /^(arm|elbow|hand)/;
export function attachCharacter(id, rig) {
  const joints = { hips: rig.hips, torso: rig.torso, chest: rig.chest, neck: rig.neck, head: rig.head };
  for (const limb of rig.limbs) {
    for (const part of ['leg', 'shin', 'foot', 'arm', 'elbow', 'hand']) joints[part + limb.s] = limb[part];
  }
  const meshes = Object.entries(characterParts(id)).map(([part, geometry]) => {
    const mesh = new T.Mesh(geometry, material);
    const accessory = part === 'staff' || part === 'hammer';
    const blade = part === 'mouthBlade' || part === 'offBlade';
    const joint = { scabbards: rig.hips, mouthBlade: rig.head, offBlade: joints.hand1 }[part] ??
      (accessory ? rig.chest : joints[part]);
    mesh.castShadow = mesh.receiveShadow = true;
    joint.add(mesh);
    if (accessory) {
      mesh.position.set(-.13, -.22, -.196);
      mesh.rotation.z = part === 'staff' ? -.48 : .75;
    }
    if (part === 'mouthBlade') {
      mesh.position.set(-.14, .049, .124);
      mesh.rotation.z = Math.PI / 2;
    } else if (part === 'offBlade') {
      mesh.position.set(-.014, -.067, .024);
      mesh.rotation.x = -1.13;
    }
    return { mesh, arm: armPart.test(part) || part === 'offBlade', accessory, blade };
  });
  return (show, first, unarmed, casting) => {
    for (const { mesh, arm, accessory, blade } of meshes) {
      mesh.visible = show && (!first || arm) && (!accessory || unarmed) && (!blade || casting);
    }
  };
}

export { material as characterMaterial };
