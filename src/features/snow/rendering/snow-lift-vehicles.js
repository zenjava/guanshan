import { alloy, blue, dark, ice, ink, orange, red, rubber, steel } from './snow-lift-mesh.js';
import { GRIP } from '../domain/snow-lift-path.js';

const sides = [-1, 1];
const { PI } = Math;
export const CHAIR_HIP = .64 - GRIP, CABIN_FLOOR = .38 - GRIP;
export const BAR_PIVOT = [0, CHAIR_HIP + .44, -.22];

function grip(kit) {
  const b = kit.batch();
  b.rod(dark, [0, 0, -.24], [0, 0, .24], .083, 12);
  b.box(steel, .25, .032, 0, .51, .095, .3);
  for (const z of sides) {
    b.rod(alloy, [0, 0, .2 * z], [0, 0, .31 * z], .064, 12);
    b.rod(ink, [.14, .112, .13 * z], [.42, .112, .13 * z], .06, 10);
    b.rod(orange, [.35, .112, .13 * z], [.39, .112, .13 * z], .062, 10);
  }
  b.rod(rubber, [.37, 0, 0], [.57, 0, 0], .124, 12);
  b.rod(alloy, [.56, 0, 0], [.59, 0, 0], .071, 10);
  return b.finish();
}

function yoke(b, cabin) {
  const y = cabin ? CABIN_FLOOR + 2.22 : CHAIR_HIP + .67;
  // The hanger goes around the outside of each sheave train. Its bearing
  // stays upright while the detachable grip follows the cable's grade.
  b.tube(steel, [[.48, 0, 0], [.48, -.55, 0], [.36, -.74, 0], [.03, -.92, 0],
    [0, -1, 0], [0, y + .24, cabin ? 0 : -.33]], cabin ? .105 : .074, 12);
  b.rod(dark, [.48, -.13, 0], [.48, -.46, 0], cabin ? .119 : .085, 12);
  b.rod(orange, [.48, -.39, 0], [.48, -.27, 0], cabin ? .121 : .087, 12);
  if (cabin) {
    b.rod(ink, [0, y + .08, 0], [0, y + .46, 0], .13, 14);
    b.rod(alloy, [-.32, y + .21, 0], [.32, y + .21, 0], .13, 12);
    for (const s of sides) {
      b.rod(dark, [s * .25, y + .23, 0], [s * .66, y, 0], .082);
      b.box(ink, s * .66, y + .03, 0, .19, .099, 1.44);
    }
    return;
  }
  b.rod(dark, [0, y + .35, -.32], [0, y - .1, -.32], .083);
  b.rod(alloy, [-.92, y - .03, -.33], [.92, y - .03, -.33], .05);
  for (const s of sides) {
    b.tube(steel, [[0, y + .20, -.33], [s * .82, y, -.33],
      [s * 1.17, y - .34, -.33], [s * 1.17, y - .88, -.24]], .043, 10);
  }
}

function chair(kit) {
  const b = kit.batch(), y = CHAIR_HIP;
  yoke(b, false);
  b.box(dark, 0, y - .24, .07, 2.62, .105, .55);
  b.box(steel, 0, y - .27, .035, 2.71, .064, .085);
  b.rod(ink, [-1.33, y + .37, -.3], [1.33, y + .37, -.3], .036);
  b.rod(steel, [-1.33, y - .16, -.31], [1.33, y - .16, -.31], .047);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .639;
    b.soft(ink, x, y - .154, .042, .619, .095, .49, .039, .036);
    b.soft(blue, x, y + .15, -.283, .619, .545, .107, .044, -.122);
    b.soft(0x224458, x, y + .119, -.237, .539, .452, .059, .029, -.122);
    b.box(orange, x, y - .157, .289, .569, .035, .012);
    b.box(ice, x, y + .34, -.356, .38, .044, .011, -.121);
    for (const side of sides) {
      b.rod(0x325266, [x + side * .203, y + .005, -.192],
        [x + side * .203, y + .265, -.223], .011);
    }
  }
  for (const side of sides) {
    const x = side * 1.325;
    b.tube(alloy, [[x, y - .246, .224], [x, y + .104, .256],
      [x, y + .15, .21], [x, y + .15, -.264], [x, y - .224, -.264]], .033, 10);
    b.rod(rubber, [x, y + .15, .188], [x, y + .15, -.165], .045);
    b.rod(steel, [x, y + .44, -.22], [x, y + .19, -.265], .044);
    b.rod(orange, [x, y + .44, -.22], [side * 1.424, y + .44, -.22], .072);
  }
  return b.finish();
}

function restraint(kit) {
  const b = kit.batch();
  for (const s of sides) {
    const x = s * 1.395;
    b.tube(alloy, [[x, 0, 0], [x, -.108, .49], [x, -.20, .616],
      [s * 1.32, -.21, .64]], .032, 10);
  }
  b.rod(steel, [-1.34, -.21, .64], [1.34, -.21, .64], .033, 12);
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .639;
    b.rod(rubber, [x - .298, -.21, .64], [x + .298, -.21, .64], .043, 12);
    b.rod(orange, [x - .095, -.21, .64], [x + .095, -.21, .64], .044, 12);
  }
  return b.finish();
}

function gondola(kit) {
  const b = kit.batch(), glass = kit.batch(), f = CABIN_FLOOR;
  yoke(b, true);
  b.soft(ink, 0, f - .085, 0, 2.53, .164, 2.15, .079);
  b.box(steel, 0, f - .004, 0, 2.51, .016, 1.79);
  b.belt(red, [[f - .12, 1.18, .99, .27], [f + .028, 1.32, 1.12, .29],
    [f + .28, 1.364, 1.16, .302], [f + .48, 1.374, 1.17, .31]], true);
  b.belt(ice, [[f + .395, 1.373, 1.169, .306], [f + .452, 1.378, 1.174, .31]], true);
  b.belt(ink, [[f + .47, 1.379, 1.175, .311], [f + .54, 1.376, 1.172, .311]], true);
  glass.belt(0x78c0db, [[f + .536, 1.37, 1.166, .31], [f + 1.24, 1.385, 1.181, .32],
    [f + 1.9, 1.35, 1.146, .3]], true);
  b.belt(ink, [[f + 1.886, 1.355, 1.151, .3], [f + 2.003, 1.324, 1.12, .28]], true);
  b.belt(red, [[f + 1.992, 1.331, 1.126, .28], [f + 2.084, 1.296, 1.09, .27],
    [f + 2.178, 1.17, .964, .245]]);
  b.soft(alloy, 0, f + 2.157, 0, 2.351, .117, 1.935, .058);
  b.soft(ice, 0, f + 2.215, 0, 2.236, .057, 1.804, .025);
  for (const s of sides) {
    b.box(ink, 1.344, f + 1.005, s * .579, .088, 2.021, .055);
    b.box(dark, -1.371, f + 1.226, s * .48, .051, 1.369, .045);
    for (const t of sides) {
      const x = s * 1.27, z = t * 1.054;
      b.tube(ink, [[x, f + .466, z], [x * 1.01, f + 1.245, z * 1.014],
        [x * .981, f + 1.922, z * .978]], .044, 10);
      b.rod(alloy, [s * 1.094, f + .39, t * .528], [s * 1.094, f + 1.64, t * .528], .02);
    }
    b.box(ink, 0, f + .241, s * .761, 2.334, .348, .529);
    b.box(steel, 0, f + .236, s * .49, 2.334, .04, .027);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * .57;
      b.soft(0x31495a, x, f + .39, s * .72, .554, .085, .512, .04);
      b.soft(0x344e5c, x, f + .736, s * .984, .554, .573, .127, .056, s * .102);
      b.box(0xd69252, x, f + .89, s * 1.055, .53, .128, .021, s * .102);
    }
    b.rod(steel, [-1.041, f + 1.791, s * .619], [1.041, f + 1.791, s * .619], .021);
    b.box(0xffe4ae, 0, f + 2.077, s * .483, 1.419, .025, .081);
    b.box(alloy, 0, f + 2.043, s * 1.117, .775, .035, .018);
  }
  b.box(alloy, 1.374, f - .019, 0, .209, .062, 1.15);
  b.box(orange, 1.458, f + .013, 0, .048, .01, 1.09);
  for (let i = -5; i <= 5; i++) b.box(dark, i * .21, f + .006, 0, .025, .008, .942);
  // Ski carrier on the cabin end, clear of the sliding doors.
  for (const s of sides) {
    b.rod(steel, [-.651 + s * .358, f + .34, 1.108], [-.651 + s * .358, f + .34, 1.351], .03);
  }
  b.soft(ink, -.65, f + .169, 1.308, .79, .302, .24, .046);
  b.box(steel, -.65, f + .254, 1.432, .74, .04, .014);
  b.box(orange, -.65, f + .321, 1.308, .77, .028, .236);
  for (let i = 0; i < 4; i++) {
    b.box(rubber, -.65 + (i - 1.5) * .179, f + .338, 1.31, .141, .017, .147);
  }
  return { shell: b.finish(), glass: glass.finish() };
}

function door(kit, s) {
  const b = kit.batch(), glass = kit.batch(), f = CABIN_FLOOR;
  b.box(red, 1.37, f + .245, s * .28, .06, .465, .556);
  b.box(ice, 1.404, f + .424, s * .28, .011, .053, .55);
  b.box(ink, 1.38, f + .507, s * .28, .06, .064, .556);
  b.box(ink, 1.368, f + 1.95, s * .28, .06, .109, .556);
  b.box(ink, 1.391, f + 1.004, s * .018, .061, 1.985, .032);
  b.box(ink, 1.391, f + 1.004, s * .538, .061, 1.985, .032);
  b.rod(alloy, [1.439, f + .854, s * .083], [1.439, f + 1.19, s * .083], .021);
  for (const h of [.854, 1.19])
    b.rod(alloy, [1.439, f + h, s * .083], [1.384, f + h, s * .023], .017);
  glass.box(0x76bbd8, 1.384, f + 1.217, s * .28, .006, 1.365, .554);
  return [b.finish(), glass.finish()];
}

function luggage(kit, snowboard) {
  const b = kit.batch(), f = CABIN_FLOOR;
  const w = snowboard ? .278 : .092, h = snowboard ? 1.53 : 1.737;
  for (const x of snowboard ? [-.65] : [-.74, -.56]) {
    b.soft(0x111c32, x, f + .238 + h * .5, 1.313, w, h, .032, .014);
    b.soft(0x111c32, x, f + .229 + h, 1.343, w, .112, .031, .014, .52);
    if (snowboard)
      b.rod(0x111c32, [x, f + .231 + h, 1.335], [x, f + .231 + h, 1.366], w / 2, 16);
    for (const k of [.239, .746]) {
      b.box(0xffbd45, x, f + .238 + h * k, 1.314, w * 1.009, .114, .038);
      b.box(0xff4723, x, f + .321 + h * k, 1.314, w * 1.01, .041, .039);
    }
    for (const k of [.356, .626]) {
      const y = f + .238 + k * h;
      b.box(steel, x, y, 1.353, .091, .116, .073);
      b.box(ink, x, y + .024, 1.395, snowboard ? .182 : .086, .089, .075);
      b.box(orange, x, y + .046, 1.434, snowboard ? .145 : .071, .022, .012);
    }
  }
  return b.finish();
}

// Low-detail shells have a matching silhouette, colour and suspension height.
function distant(kit, cabin) {
  const b = kit.batch();
  if (cabin) {
    const f = CABIN_FLOOR;
    b.rod(dark, [0, 0, 0], [0, f + 2.13, 0], .127, 5);
    b.box(red, 0, f + .208, 0, 2.64, .555, 2.165);
    b.box(0x385e70, 0, f + 1.192, 0, 2.68, 1.412, 2.217);
    b.box(red, 0, f + 1.99, 0, 2.619, .189, 2.13);
    b.box(ice, 0, f + 2.132, 0, 2.302, .139, 1.97);
    for (const s of sides) b.box(ink, s * 1.316, f + 1.19, 0, .074, 1.433, .079);
  } else {
    b.rod(steel, [0, 0, 0], [0, CHAIR_HIP + .44, -.29], .083, 5);
    b.box(blue, 0, CHAIR_HIP + .139, -.22, 2.618, .63, .142);
    b.box(ink, 0, CHAIR_HIP - .172, .063, 2.69, .163, .54);
    b.box(dark, 0, CHAIR_HIP + .23, .42, 2.65, .074, .074);
    for (const s of sides)
      b.rod(steel, [s * 1.3, CHAIR_HIP + .2, -.27], [0, CHAIR_HIP + .88, -.27], .06, 5);
  }
  return b.finish();
}

export function vehiclePools(kit, line) {
  const count = line.count, title = line.cabin ? '八人吊厢' : '四人吊椅';
  const pieces = {};
  function add(key, geometry, glass, cast) {
    pieces[key] = kit.pool(title + ' · ' + key, geometry, count, glass, cast);
  }
  add('distant', distant(kit, line.cabin), false, false);
  add('grip', grip(kit));
  if (line.cabin) {
    const gond = gondola(kit);
    add('body', gond.shell);
    add('glass', gond.glass, true);
    for (const s of sides) {
      const [frame, window] = door(kit, s);
      add('door' + s, frame);
      add('glass' + s, window, true);
    }
    add('ski', luggage(kit, false));
    add('snowboard', luggage(kit, true));
  } else {
    add('body', chair(kit));
    add('bar', restraint(kit));
  }
  line.parts = pieces;
  line.pools = Object.values(pieces);
}
