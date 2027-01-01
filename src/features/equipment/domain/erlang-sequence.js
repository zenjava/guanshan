// Local +Z is forward. This is the authored 144-frame movement, independent
// of the attack clock. Timing comes from the same four gameplay pulses.
import { erlangSpear } from './forms.js';

export const thrusts = [
  { name: '进步平刺', start: 0, contact: 18, end: 30, color: 0xf5c16e },
  { name: '侧撤低刺', start: 30, contact: 48, end: 60, color: 0x7de2cd },
  { name: '转髋挑刺', start: 60, contact: 81, end: 96, color: 0x9fbffd },
  { name: '腾身下刺', start: 96, contact: 123, end: 144, color: 0xff9f7e },
];

const frames = [0, ...thrusts.map(t => t.contact), 144];
const marks = [0, ...erlangSpear.skill.pulses.map(p => erlangSpear.impact + p.offset), 1];
const spans = frames.slice(1).map((f, i) => f - frames[i]);
const rates = spans.map((n, i) => (marks[i + 1] - marks[i]) / n);
const slopes = frames.map((_, i) => {
  if (i === 0) return rates[0];
  if (i === rates.length) return rates[i - 1];
  const a = 2 * spans[i] + spans[i - 1], b = 2 * spans[i - 1] + spans[i];
  return (a + b) / (a / rates[i - 1] + b / rates[i]);
});

function hermite(a, b, u, v, h, t) {
  return a + (b - a) * t * t * (3 - 2 * t) + h * t * (1 - t) * (u * (1 - t) - v * t);
}

// Weighted harmonic tangents at the mark boundaries keep the playback speed
// continuous. Invert only the interval containing the requested simulation step.
export function thrustPhase(frame) {
  if (frame <= 0) return 0;
  if (frame >= 144) return 1;
  let i = 0;
  while (frame > frames[i + 1]) i++;
  return hermite(marks[i], marks[i + 1], slopes[i], slopes[i + 1], spans[i], (frame - frames[i]) / spans[i]);
}
export function thrustFrame(phase) {
  if (phase <= 0) return 0;
  if (phase >= 1) return 144;
  let i = 0;
  while (phase > marks[i + 1]) i++;
  if (phase === marks[i + 1]) return frames[i + 1];
  let lo = 0, hi = 1;
  for (let j = 0; j < 24; j++) {
    const t = (lo + hi) * .5;
    if (hermite(marks[i], marks[i + 1], slopes[i], slopes[i + 1], spans[i], t) > phase) hi = t;
    else lo = t;
  }
  return frames[i] + (lo + hi) * .5 * spans[i];
}

const breaks = thrusts.map(t => thrustPhase(t.end));
export function thrustIndex(phase) {
  return phase < breaks[0] ? 0 : phase < breaks[1] ? 1 : phase < breaks[2] ? 2 : 3;
}

// Capture at 60 fps. Foot constraints in metres, hip yaw and pitch in degrees.
// f / root x,y,z / L x,y,z / R x,y,z / torso yaw, pitch, roll / grip x,y,z / blade yaw,elevation,roll / separation
const score=[
 [0,0,.87,0, .153,0,.195, -.153,0,-.22, -24,6,0, -.185,-.265,.237, 11,14,-23,.49],
 [7,-.026,.79,-.062, .164,.035,.198, -.153,0,-.22, -4,7,2, -.226,-.32,.134, 18,9,-44,.51],
 [13,-.004,.78,.112, .164,.058,.432, -.153,0,-.22, -16,12,-3, -.201,-.196,.286, 8,4,-12,.49],
 [18,.021,.755,.277, .164,0,.598, -.153,0,-.22, -34,18,-4, -.119,-.117,.517, 2,1,4,.328],
 [21,.029,.746,.289, .164,0,.598, -.153,0,-.22, -36,18,-3, -.118,-.124,.51, 2,1,5,.344],
 [26,-.026,.801,.202, .164,0,.598, -.153,0,-.22, -23,13,0, -.167,-.186,.34, 6,9,15,.445],
 [30,-.066,.802,.152, .164,0,.598, -.153,0,-.22, -8,7,1, -.241,-.215,.173, 17,15,35,.48],
 [37,-.16,.694,.198, .164,0,.598, -.43,.088,-.16, 18,9,11, -.273,-.331,.096, 37,6,73,.54],
 [43,-.301,.61,.18, .164,0,.598, -.594,0,-.106, 8,22,13, -.176,-.294,.351, 32,-6,88,.43],
 [48,-.331,.562,.231, .164,0,.598, -.594,0,-.106, -9,24,14, -.094,-.267,.517, 21,-11,76,.344],
 [51,-.33,.562,.235, .164,0,.598, -.594,0,-.106, -11,23,12, -.103,-.276,.486, 21,-11,75,.384],
 [56,-.303,.62,.224, .164,0,.598, -.594,0,-.106, 6,18,10, -.196,-.297,.287, 28,-8,61,.437],
 [60,-.265,.665,.195, .164,0,.598, -.594,0,-.106, 21,15,6, -.26,-.355,.202, 32,-7,46,.505],
 [67,-.146,.714,.328, .164,0,.598, -.451,.067,.116, 28,16,3, -.279,-.391,.131, 48,-12,71,.468],
 [72,-.089,.687,.415, .164,0,.598, -.221,0,.365, 9,18,-4, -.268,-.395,.283, 21,-7,98,.415],
 [77,-.074,.807,.496, .145,.13,.682, -.221,0,.365, -23,5,-5, -.143,-.214,.456, -3,13,138,.431],
 [81,-.067,.93,.533, .113,.315,.726, -.221,0,.365, -51,-6,-9, -.132,.008,.483, -14,26,165,.37],
 [84,-.06,.93,.535, .109,.354,.743, -.221,0,.365, -52,-7,-9, -.14,.034,.472, -15,27,164,.389],
 [90,-.032,.848,.563, .123,.189,.802, -.221,0,.365, -25,0,-3, -.234,-.04,.337, -4,37,133,.43],
 [96,-.02,.772,.586, .132,0,.858, -.221,0,.365, -6,10,0, -.278,-.027,.234, 7,44,86,.47],
 [101,-.034,.615,.588, .132,0,.858, -.221,0,.365, 11,22,3, -.271,-.027,.163, 28,51,47,.46],
 [106,-.022,.934,.696, .132,.127,.94, -.212,.078,.382, 10,4,0, -.281,.178,.361, 20,46,38,.409],
 [112,.012,1.174,.881, .163,.487,1.109, -.192,.54,.345, -4,-12,-7, -.243,.206,.501, 11,18,5,.371],
 [116,.028,1.225,1.003, .178,.48,1.267, -.158,.624,.464, -16,4,-8, -.197,.165,.46, 6,-6,-9,.377],
 [123,.042,1.082,1.224, .166,.213,1.515, -.134,.451,.681, -35,29,-3, -.078,-.151,.499, -1,-31,-25,.34],
 [126,.045,.905,1.328, .166,.048,1.625, -.13,.282,.841, -38,32,-2, -.069,-.194,.474, 0,-31,-26,.36],
 [129,.035,.722,1.389, .166,0,1.66, -.131,.107,.946, -36,36,0, -.095,-.203,.415, 0,-26,-28,.397],
 [132,.021,.663,1.407, .166,0,1.66, -.145,0,1.071, -29,31,3, -.127,-.237,.381, 3,-21,-23,.426],
 [138,.005,.818,1.383, .166,0,1.66, -.145,0,1.071, -19,14,0, -.204,-.263,.224, 14,2,-32,.49],
 [144,0,.87,1.386, .153,0,1.581, -.153,0,1.166, -24,6,0, -.185,-.265,.237, 11,14,-23,.49],
];

// Shoulder clearance on the rise, independent forearm rotation for each hand.
const reach=[
 [90,-.244,-.04,.337],[94,-.266,-.041,.279],[98,-.268,-.036,.223],
 [101,-.267,.007,.221],[104,-.257,.071,.253],[107,-.238,.115,.284],
 [110,-.192,.138,.34],[114,-.174,.165,.39],[117,-.17,.132,.442],
 [120,-.17,-.018,.484],[123,-.078,-.151,.499]
];
const roll = [[0,-139,78],
  [7,-162,91],
  [13,-130,77],
  [18,-118,67],
  [23,-119,68],
  [27,-134,73],
  [32,-177,79],
  [37,-190,94],
  [43,-156,102],
  [48,-120,88],
  [52,-130,89],
  [56,-155,98],
  [60,-172,106],
  [67,-185,114],
  [72,-151,100],
  [76,-131,87],
  [81,-125,72],
  [90,-130,74],
  [96,-168,76],
  [100,-206,66],
  [103,-205,70],
  [106,-178,75],
  [109,-139,64],
  [115,-62,51],
  [123,-36,52],
  [128,-44,61],
  [132,-86,73],
  [136,-125,82],
  [144,-139,78]];

const fall = 4.905 * (25 / 60) ** 2, apex = 19 / 25, landing = .939;
const launch = (1.082 - landing * apex - fall * apex * (1 - apex)) / (1 - apex);
const crouch = [[96,.772],[100,.638],[101,.652],[103,.788],[104,launch],[106,.95]];
const recover = [[126,1.029],[129,landing],[132,.735],[134,.694],[140,.836],[144,.87]];
const lead = [[123,.166,.213,1.515],[126,.158,.093,1.568],[129,.153,0,1.581],[144,.153,0,1.581]];
const back = [[123,-.134,.451,.681],[126,-.138,.281,.883],[129,-.148,.113,1.08],[132,-.153,0,1.166],[144,-.153,0,1.166]];
const harmonic = (a, b) => a * b > 0 ? 2 * a * b / (a + b) : 0;
function smooth(a, b, t) {
  const x = Math.min(1, Math.max(0, (t-a)/(b-a)));
  return x * x * (3 - 2 * x);
}
function sample(rows, f, out, offset = 1, mix = 1) {
  let j = 1;
  while (j < rows.length - 1 && f > rows[j][0]) j++;
  const a = rows[j-1], b = rows[j], before = rows[j-2], after = rows[j+1];
  const h = b[0] - a[0], t = (f - a[0]) / h;
  for (let k = 1; k < a.length; k++) {
    const v = (b[k] - a[k]) / h;
    const left = before ? harmonic(v, (a[k] - before[k]) / (a[0] - before[0])) : 0;
    const right = after ? harmonic(v, (after[k] - b[k]) / (after[0] - b[0])) : 0;
    const q = hermite(a[k], b[k], left, right, h, t), i = offset + k - 1;
    out[i] = mix === 1 ? q : out[i] + (q - out[i]) * mix;
  }
}

// Append wrist angles at 20 and 21. The caller owns the buffer.
export function sampleThrust(f, out) {
  f = Math.max(0, Math.min(144, f));
  out[0] = f;
  sample(score, f, out);
  sample(roll, f, out, 20);
  if (f > 90 && f < 123) sample(reach, f, out, 13, smooth(90,94,f) * (1-smooth(119,123,f)));
  if (f >= 96 && f < 104) sample(crouch, f, out, 2);
  if (f >= 104 && f <= 129) {
    const t = (f - 104) / 25;
    out[2] = launch + (landing - launch) * t + fall * t * (1 - t);
  }
  if (f > 129) sample(recover, f, out, 2);
  if (f >= 123) {
    sample(lead, f, out, 4);
    sample(back, f, out, 7);
  }
  return out;
}
