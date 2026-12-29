// All lengths are local to the head. Build once, then let the shared head
// shader advect the free ends. A lock and the threads hugging it share phase.
const { sin, cos, PI, sqrt, max, min, floor, round, hypot } = Math;
const TAU = PI * 2;
const clamp = x => max(0, min(1, x));
const copper = [0x88301b, 0xb74d19, 0xd87820, 0xf0a539, 0xffca66, 0xffe8ac];
const pigment = Array.from({ length: 96 }, (_, i) => {
  const t = i * (copper.length - 1) / 95;
  const j = min(copper.length - 2, floor(t));
  let hex = '#';
  for (const shift of [16, 8, 0]) {
    const a = (copper[j] >> shift) & 255, b = (copper[j + 1] >> shift) & 255;
    hex += round(a + (b - a) * (t - j)).toString(16).padStart(2, '0');
  }
  return hex;
});
const amber = t => pigment[round(clamp(t) * 95)];
const normalize = v => {
  const r = 1 / max(1e-8, hypot(...v));
  return [v[0] * r, v[1] * r, v[2] * r];
};
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const sweep = (strength, hold = .06) => (_, v) =>
  strength * clamp((v - hold) / (1 - hold)) ** 2;

// Cubic centreline. Transport the width axis down the lock so the broad
// side never flips at the inflection of an S-curve.
function spine(points, t) {
  const x = clamp(t) * (points.length - 1);
  const i = min(floor(x), points.length - 2), u = x - i;
  const a = points[max(0, i - 1)], b = points[i];
  const c = points[i + 1], d = points[min(points.length - 1, i + 2)];
  return b.map((y, k) => {
    const m = (c[k] - a[k]) * .5, n = (d[k] - y) * .5;
    return y + u * (m + u * (3 * (c[k] - y) - 2 * m - n +
      u * (2 * (y - c[k]) + m + n)));
  });
}

function lock(g, sign, path, width, depth, phase, strength, shade, horizontal, split) {
  const points = path.map(([x, y, z]) => [sign * x, y, z]);
  const length = 22, sides = 12, rows = [], jaw=path[0][1]<-.24;
  let axis = horizontal ? [sign, 0, 0] : [0, 1, 0];
  for (let j = 0; j <= length; j++) {
    const v = j / length, prev = spine(points, v - .005), next = spine(points, v + .005);
    const tangent = normalize(next.map((x, i) => x - prev[i]));
    const minor = normalize(cross(tangent, axis));
    axis = normalize(cross(minor, tangent));
    const radius = j === 0 ? .072 : (.58 + .64 * sin(PI * sqrt(v))) * (1 - v) ** .68 + .006;
    rows.push({ centre: spine(points, v), axis, minor, radius });
  }
  function surface(u, v, lift = 0) {
    const row = rows[round(v * length)];
    const angle = TAU * u + .39 * sin(v * PI) + v * .43;
    const relief = 1 + .073 * cos(TAU * 4 * u) + .036 * sin(TAU * 3 * u);
    const r = max(.005, row.radius * relief + lift);
    const a = r * width * cos(angle), b = r * depth * sin(angle);
    return row.centre.map((x, i) => x + row.axis[i] * a + row.minor[i] * b);
  }
  const flow = sweep(strength);
  g.grid(sides, length, surface, (u, v) => {
    const grooves = .098 * cos(TAU * 4 * u) + .052 * sin(TAU * 3 * u);
    return amber(shade + v * .41 + .13 * sin(v * PI) + grooves);
  }, { metal: .37, rough: .36, glow: .027, flow, phase, wrap: true, jaw });

  // A narrow, round strand catches the light. It stays embedded along the
  // root and peels off into a finer point over the last third of the curl.
  for (let i = 0; i < (split ? 2 : 1); i++) {
    const centres = [], radii = [];
    for (let j = 0; j <= length; j++) {
      const v = j / length;
      const lift = -.067 + (.13 + i * .065) * v + .58 * max(0, v - .63) ** 2;
      const u = (i ? .42 : .19) + .047 * sin(v * 3.9 + phase);
      centres.push(surface(sign < 0 && !horizontal ? 1 - u : u, v, lift));
      radii.push(width * (.104 - i * .024) * ((1 - v) ** .76 + .024));
    }
    g.tube(centres, radii, (_, v) => amber(.47 + .38 * v + .12 * sin(v * PI)), {
      metal: .49, rough: .28, glow: .045, segments: 5, rings: length, flow, phase, jaw,
    });
  }
}

function whiskers(g, sign) {
  const phase = sign > 0 ? .27 : 1.41;
  // Keep both roots below the eye line, then lift the primary barbel
  // outside the silhouette. The tip turns back on itself in the slipstream.
  const main = [
    [.211, -.067, .655], [.295, -.086, .711], [.452, -.112, .766],
    [.659, -.124, .788], [.847, -.082, .737], [1.003, .018, .569],
    [1.036, .048, .285], [.984, .012, -.015], [1.03, -.088, -.361],
    [1.178, -.137, -.642], [1.319, -.043, -.829], [1.326, .078, -.912],
    [1.251, .162, -.942],
  ];
  const secondary = [
    [.214, -.073, .647], [.332, -.137, .694], [.501, -.226, .657],
    [.682, -.265, .537], [.832, -.221, .301], [.873, -.187, .077],
    [.854, -.219, -.131], [.893, -.301, -.35], [.981, -.314, -.487],
  ];
  for (const [path, radius, rings, segments, strength] of [
    [main, .025, 54, 11, 1], [secondary, .014, 33, 7, .79],
  ]) {
    const centres = [], radii = [];
    for (let i = 0; i < path.length; i++) {
      const [x, y, z] = path[i], t = i / (path.length - 1);
      centres.push([sign * x, y + sign * t * t * .056, z + sign * t * t * .052]);
      radii.push(radius * (.046 + .851 * (1 - t) ** .68 + .12 * (1 - t) ** 7));
    }
    g.tube(centres, radii, (u, v) => amber(.38 + .42 * sqrt(v) + .092 * cos(TAU * u)), {
      rings, segments, rough: .26, metal: .53, glow: .083,
      flow: sweep(strength, .025), phase: phase + (path === main ? 0 : .34),
    });
  }
}

export function sculptMane(g) {
  for (const s of [-1, 1]) {
    whiskers(g, s);
    const phase = s > 0 ? .12 : .67;
    // The ear passes above the first lock. The back layer rises behind
    // the ear instead of filling the negative space between the antlers.
    lock(g, s, [
      [.392,-.019,.106], [.505,.031,-.064], [.61,.083,-.245],
      [.698,.139,-.45], [.66,.116,-.732], [.771,.244,-1.04],
    ], .115, .077, phase, .82, .259, false, true);
    lock(g, s, [
      [.394,-.059,.112], [.526,-.071,-.016], [.657,-.124,-.21],
      [.728,-.076,-.449], [.818,-.031,-.686], [.861,-.082,-.917],
    ], .124, .083, phase + .42, .86, .188, false, true);
    lock(g, s, [
      [.354,-.132,.168], [.476,-.188,.082], [.556,-.241,-.086],
      [.612,-.29,-.291], [.677,-.335,-.528], [.768,-.238,-.755],
    ], .092, .059, phase + .93, .76, .28, false, false);
    lock(g, s, [
      [.269,.136,-.252], [.397,.17,-.403], [.496,.246,-.568],
      [.612,.394,-.727], [.68,.385,-.928], [.71,.487,-1.12],
    ], .118, .092, phase - .24, .69, .17, false, false);
    // Lower and upper beard layers fork clear of the corners of the mouth.
    lock(g, s, [
      [.135,-.291,.525], [.165,-.426,.468], [.219,-.568,.342],
      [.216,-.725,.148], [.251,-.833,-.054], [.307,-.784,-.246],
    ], .083, .056, phase + 1.43, .93, .252, true, true);
    lock(g, s, [
      [.094,-.315,.478], [.143,-.448,.348], [.19,-.545,.177],
      [.272,-.61,.024], [.352,-.605,-.187], [.372,-.528,-.329],
    ], .072, .047, phase + 1.02, .73, .168, true, false);
    lock(g, s, [
      [.147,.343,-.17], [.158,.428,-.306], [.217,.462,-.433],
      [.233,.507,-.65], [.252,.488,-.864], [.292,.539,-.983],
    ], .094, .066, phase + .18, .53, .222, true, false);
  }
  lock(g, 1, [
    [0,-.331,.505], [.008,-.524,.527], [.018,-.725,.438],
    [.004,-.914,.238], [-.041,-1.055,-.037], [.009,-1.012,-.265],
  ], .126, .083, 1.81, 1, .32, true, true);
  lock(g, 1, [
    [0,.351,-.1], [.007,.41,-.22], [-.013,.46,-.414],
    [.018,.519,-.607], [.032,.517,-.78], [.018,.532,-.951],
  ], .08, .056, .78, .51, .36, true, false);
}
