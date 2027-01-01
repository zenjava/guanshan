import { nose, noseCut } from './nose.js';
import { mouth, mouthCut } from './oral.js';
import { region, gauss as G, capBounds } from './face-surface.js';
import { BufferAttribute } from 'three';
import { smooth, abs, cos, PI } from './sculpt.js';
export function expressions(geo, p, point, nx, ny) {
  p.parts = {};
  const indices = geo.index.array,
    keep = [];
  for (let k = 0; k < indices.length; k += 6) {
    const i = (indices[k] % (nx + 1)) - nx / 2,
      j = Math.floor(indices[k] / (nx + 1));
    if (!noseCut(i, j) && !mouthCut(i, j)) keep.push(...indices.subarray(k, k + 6));
  }
  geo.setIndex(keep);
  capBounds(geo);
  const sample = region(point, nx, ny),
    breathe = nose(p, sample),
    speak = mouth(p, sample);
  // Keep every edge at each eye, lip and nostril in both views. The rest
  // of the head uses a coarser index buffer behind the follow camera.
  const closeIndex = geo.index;
  let followIndex;
  p.setDetail = near => {
    if (!near) followIndex ??= followHead(closeIndex.array, nx);
    geo.setIndex(near ? closeIndex : followIndex);
    for (const ear of p.outerEars) ear.setDetail(near);
  };
  const vert = geo.attributes.position;
  const skin = [];
  // Weight residual skin on the original head; restrict to the neighbours that
  // move, and fade to zero at every shared patch boundary.
  for (let k = 0; k < vert.count; k++) {
    const x = vert.getX(k),
      y = vert.getY(k),
      z = vert.getZ(k),
      i = abs((k % (nx + 1)) - nx / 2),
      j = Math.floor(k / (nx + 1));
    const jaw = smooth(-y, -0.0459, -0.011) * smooth(z, 0.012, 0.084);
    const brow = G(y - 0.141, 0.0116) * G(abs(x) - 0.032, 0.025) * smooth(j, 168, 176) * smooth(z, 0.014, 0.06);
    const cheek =
      G(y - 0.081, 0.021) *
      G(abs(x) - 0.05, 0.019) *
      smooth(i, 29.1, 35) *
      smooth(z, 0.017, 0.043) *
      (1 - smooth(j, 110, 123));
    if (Math.max(jaw, brow, cheek) > 0.0004) skin.push([k, x, y, z, jaw, brow, cheek]);
  }
  p.expression = { open: 0, air: 0 };
  let lastOpen = 0,
    lastSmile = 0,
    lastBrow = 0,
    lastAsym = 0;
  p.emote = ({ open = 0, smile = 0, round = 0, talk = 0, air = 0, brow = 0, asym = 0 } = {}) => {
    p.expression.open = open;
    p.expression.air = air;
    breathe(air);
    speak(open, smile, round, talk);
    if (open === lastOpen && smile === lastSmile && brow === lastBrow && asym === lastAsym) return;
    lastOpen = open;
    lastSmile = smile;
    lastBrow = brow;
    lastAsym = asym;
    for (let j = 0; j < skin.length; j++) {
      const [i, x, y, z, w, b, c] = skin[j];
      const nod = open * 0.122 * w,
        raise = (brow + asym * Math.sign(x)) * b;
      vert.setXYZ(
        i,
        x + 0.001 * smile * c * Math.sign(x),
        y - nod * z + 0.004 * raise + 0.00365 * smile * c,
        z + nod * (y - 0.079) + 0.0006 * raise + 0.0017 * smile * c
      );
    }
    vert.needsUpdate = true;
  };
  p.emote();
}

function followHead(indices, nx) {
  const coarse = [];
  for (let k = 0; k < indices.length; k += 6) {
    const a = indices[k],
      x = (a % (nx + 1)) - nx / 2,
      y = Math.floor(a / (nx + 1));
    // The fine strip spans the full eye sockets and the moving lower face.
    const stepX = x < -36 || x >= 36 ? 4 : 1,
      stepY = y < 30 || y >= 168 ? 2 : 1;
    if (x % stepX || y % stepY) continue;
    const b = a + stepX,
      c = a + (nx + 1) * stepY;
    coarse.push(a, b, c, c, b, c + stepX);
  }
  return new BufferAttribute(new Uint32Array(coarse), 1);
}

// Four-second respiratory cycle, in seconds of the active game or studio clock.
export const inhale = t => (0.5 - 0.5 * cos(t * PI * 0.5)) ** 0.8;
