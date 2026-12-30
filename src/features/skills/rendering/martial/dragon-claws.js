// One right limb in spine space. The body rig mirrors it, so the short
// opposing digit always closes inwards, even when the rear foot folds back.
const { sin, cos, PI, hypot, round, max } = Math;
const brass = { metal: .54, rough: .37, glow: .035 };
const horn = { metal: .29, rough: .25, glow: .043, wrap: true };
const ivory = [
  '#743814', '#9c541c', '#bd7628', '#d89a40', '#eab458', '#f5ca77',
  '#ffda93', '#ffe4a8', '#ffedbd', '#fff3cf', '#fff9e4',
];
const joints = [
  '#99501b', '#bb6c21', '#d68a2c', '#ecaa42', '#c77722', '#9c5119',
  '#ce7b23', '#eda837', '#f2bb53', '#a15516', '#703414',
];

// Raised, overlapping scales on the outside of the muscle. The plate's
// trailing point lifts clear of the next row, leaving a small shadow lip.
function limb(g, a, b, radius, upper) {
  const x = b[0]-a[0], y = b[1]-a[1], z = b[2]-a[2];
  const d = hypot(x,y,z), h = hypot(y,z);
  const out = [h/d, -x*y/(h*d), -x*z/(h*d)];
  const side = [0,z/h,-y/h];
  const axis = t => [a[0]+t*x, a[1]+t*y, a[2]+t*z];
  const r = t => radius * (1 - t*(upper ? .32 : .37) + .26*sin(PI*t)**2);
  // Sink both tube ends into the neighbouring joint. The extra taper
  // prevents an open cuff showing when the paw turns towards the camera.
  const steps = [-.2,0,.2,.4,.6,.8,1,1.2];
  g.tube(steps.map(axis), steps.map(t => t<0 || t>1 ? 0 : r(t)),
    (_,v) => v < .15 ? '#9b4e17' : v < .71 ? '#c77922' : '#ab5a19',
    { ...brass, segments: 11, rings: 14 });
  for (let row=0; row<3; row++) {
    for (const offset of row===1 ? [0] : [-.46,.46]) {
      g.grid(6, 3, (u,v) => {
        const w = u*2-1;
        const t = .105 + row*.229 + .30*v + (1-w*w)*(.098*v-.031);
        const angle = offset + .55*w*(1-.92*v**3);
        const relief = -.009 + (1-w*w)*(.017*sin(PI*v)+.017*v);
        const p = axis(t), shell = r(t) + relief;
        return p.map((c,i) => c + shell*(out[i]*cos(angle)+side[i]*sin(angle)));
      }, (u,v) => v>.9 ? '#ffda73' : v<.1 ? '#964510'
        : u<.11 || u>.89 ? '#b4691a' : '#edaa38', brass);
    }
  }
}

// Four splayed fingers and an opposing hallux. Each digit has a knuckle,
// a narrow flexor crease, a raised nail bed and a hooked, keeled talon.
function digit(g, palm, forward, dx, dz, angle, length, drop, size) {
  const ax = sin(angle), az = cos(angle)*forward;
  const at = (reach, height, width=0) => [
    palm[0] + dx + ax*reach + cos(angle)*width,
    palm[1] + height,
    palm[2] + forward*dz + az*reach - forward*ax*width,
  ];
  const bed = at(length,-drop);
  g.tube([
    at(-.012,-.009), at(0,-.007), at(.20*length,.005), at(.37*length,.008),
    at(.53*length,-drop*.29), at(.76*length,-drop*.77), bed,
  ], [0,.032,.036,.038,.027,.034,.024].map(r => r*size),
  (_,v) => joints[max(0,round(v*12)-2)], { ...brass, segments: 8, rings: 12 });
  g.ellipsoid(bed, [.035*size,.037*size,.035*size],
    (_,v) => v<.36 ? '#f7be56' : v<.69 ? '#cd7721' : '#8d4014',
    { ...brass, segments: 8, rings: 5 });

  // Sweep a tapered section around a changing normal. Curvature continues
  // past vertical so the tip turns back under the palm like a raptor's claw.
  g.grid(8, 10, (u,v) => {
    const arc = -.10 + v*2.57, hoop = u*2*PI;
    const bend = .080*size;
    const width = .031*size*(1-v)**.84*(v===0 ? .72 : 1) + .00008;
    const ridge = cos(hoop);
    const normal = width*(ridge + .22*max(0,ridge)**5);
    return at(
      length + .014*size + bend*(sin(arc)+sin(.10)) + sin(arc)*normal,
      -drop + bend*(cos(arc)-cos(.10)) + cos(arc)*normal,
      -forward*width*sin(hoop)*(.84+.12*ridge),
    );
  }, (_,v) => ivory[round(v*10)], horn);
}

export function sculptClaw(g, front) {
  const shoulder = front ? [.176,.006,.036] : [.174,.015,-.041];
  const elbow = front ? [.441,-.181,-.149] : [.449,-.207,.134];
  const wrist = front ? [.529,-.352,.154] : [.469,-.309,-.263];
  const palm = front ? [.535,-.386,.206] : [.467,-.334,-.308];
  const sign = front ? 1 : -1;
  limb(g, shoulder, elbow, front ? .109 : .123, true);
  limb(g, elbow, wrist, front ? .083 : .089, false);
  g.ellipsoid(elbow, [.090,.093,.091], '#c57a27',
    { ...brass, segments: 10, rings: 6 });
  g.ellipsoid(palm, [.125,.067,.109],
    (_,v) => v<.4 ? '#df952e' : v<.7 ? '#b6651c' : '#873711',
    { ...brass, rotate: [sign*.22,0,0], segments: 12, rings: 7 });

  // The compact rear spread reads as a trailing foot, not a second hand.
  const spread = front ? 1 : .79;
  const reach = front ? 1 : .87;
  digit(g,palm,sign,-.076,.033,-.68*spread,.139*reach,.055,.91);
  digit(g,palm,sign,-.028,.053,-.24*spread,.172*reach,.037,1.04);
  digit(g,palm,sign, .029,.055, .19*spread,.186*reach,.024,1.08);
  digit(g,palm,sign, .074,.029, .79*spread,.132*reach,.063,.84);
  digit(g,palm,sign,-.076,-.026,-2.27,.116*reach,front ? .074 : .102,.96);
}
