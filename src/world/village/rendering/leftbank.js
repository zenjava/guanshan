// Grey flat roof clipped by the right edge of 8-0. The adjacent end of the
// stepped wall is a firmer anchor than the unregistered footprint centroid.
import { box, cut, origin, quad, rod, sides } from '../../graphics/model.js';

const right = -17.4,
  front = -10.76,
  width = 9.08,
  depth = 12.68;
const cx = right - width / 2,
  cz = front - depth / 2;
const a = width / 2,
  b = depth / 2;

export function leftHome(x, z, margin = 0) {
  return Math.abs(x - cx) <= a + margin && Math.abs(z - cz) <= b + margin;
}

const ash = 0xbab8b1,
  concrete = 0xd3cec1;

function roof() {
  // Dark, patchy concrete inside the narrow, sunlit edge visible in 8-0.
  cut(0, 9.832, 0, width, 0.217, depth, ash, 'plaster', 0.018);
  markDeck('C01');
  box(0, 9.951, 0, width - 0.27, 0.042, depth - 0.27, 0x736e70, 'road');
  markDeck();
  for (const sign of sides) {
    box(sign * (a - 0.095), 10.123, 0, 0.151, 0.42, depth - 0.04, concrete, 'plaster');
    box(0, 10.123, sign * (b - 0.095), width - 0.34, 0.42, 0.151, concrete, 'plaster');
    cut(sign * (a - 0.095), 10.359, 0, 0.19, 0.082, depth, 0xe2ded6, 'grain');
    cut(0, 10.359, sign * (b - 0.095), width - 0.382, 0.082, 0.19, 0xd7d4ce, 'grain');
    // Darker dirt at the parapet foot.
    const x = a - 0.172,
      z = b - 0.172;
    quad(
      [sign * x, 9.976, -z],
      [sign * x, 9.976, z],
      [sign * (x - 0.53), 9.976, z - 0.53],
      [sign * (x - 0.53), 9.976, 0.53 - z],
      0x494649,
      'road',
      4,
      0.21,
      0,
      0,
      0x736e70,
    );
    quad(
      [-x, 9.976, sign * z],
      [x, 9.976, sign * z],
      [x - 0.53, 9.976, sign * (z - 0.53)],
      [0.53 - x, 9.976, sign * (z - 0.53)],
      0x4c4948,
      'road',
      3,
      0.21,
      0,
      0,
      0x736e70,
    );
  }
}

function opening(x, y, w, h, door = false) {
  // Recess the joinery behind a thin concrete reveal.
  const z = b - 0.121;
  box(x, y, z + 0.011, w + 0.136, h + 0.129, 0.076, 0x98968f, 'plaster');
  box(x, y, z + 0.056, w, h, 0.032, 0x322f2b, 'timber');
  for (const sign of sides) {
    box(x + sign * (w / 2 + 0.035), y, z + 0.072, 0.07, h + 0.119, 0.071, concrete, 'grain');
    box(
      x + sign * w * 0.24,
      y,
      z + 0.077,
      w * 0.441,
      h - 0.088,
      0.018,
      door ? 0x604c39 : 0x34403e,
      door ? 'timber' : '',
    );
  }
  cut(x, y - h / 2 - 0.037, z + 0.082, w + 0.213, 0.084, 0.178, ash, 'grain');
  cut(x, y + h / 2 + 0.043, z + 0.058, w + 0.231, 0.097, 0.156, concrete, 'plaster');
  if (!door)
    for (let i = -2; i <= 2; i++) {
      box(x + (i * w) / 6, y, z + 0.1, 0.021, h, 0.02, 0x535851);
    }
}

export function buildLeftbank({ ground }) {
  origin(cx, 0, cz);
  // The visible storey adjoins the upper landing. The lower side meets the
  // falling ground and is mostly hidden by trees. Its openings are inferred.
  const low = Math.min(
    -1,
    ...[-a, 0, a].flatMap((x) => [-b, 0, b].map((z) => ground(cx + x, cz + z) - 0.65)),
  );
  box(0, (low + 0.21) / 2, 0, width - 0.18, 0.21 - low, depth - 0.18, 0xbcb1a2, 'rock');
  box(0, 4.989, 0, width - 0.242, 9.602, depth - 0.242, 0xc9c5bc, 'plaster');
  for (const h of [0.398, 3.442, 6.607]) {
    box(0, h, 0, width - 0.2, 0.114, depth - 0.2, 0xb7b4a9, 'grain');
  }
  for (const y of [1.947, 5.096, 8.272]) {
    for (const x of [-2.897, 2.897]) opening(x, y, 1.058, 1.312);
    if (y < 2) opening(0, 1.542, 1.364, 2.194, true);
  }
  // From the rear arcade the upper side is a plain cement wall. Keep the
  // area above the retaining steps free of decorative window trim.
  const x = a - 0.05,
    z = b - 1.089;
  rod([x, 0.18, z], [x, 9.703, z], 0.044, 0x959391, 0.044, 9);
  for (const h of [0.826, 3.217, 5.734, 8.522, 9.487]) box(x - 0.022, h, z, 0.15, 0.044, 0.105, 0x66635e);
  roof();
  origin();
}
import {markDeck} from '../../graphics/model.js';