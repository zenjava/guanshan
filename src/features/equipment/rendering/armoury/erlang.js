export default function erlang({ profile, tube, finish }) {
  const steel = 0xa8c5d8, silver = 0xd9f4ff, dark = 0x1c3549;
  const gold = 0xcc9b52, gilded = 0xffda8c, jade = 0x49b7ba;
  const band = (z, end, r, next, color, surface = 'metal') =>
    tube([0, 0, z], [0, 0, end], r, next, color, surface, 14);
  band(-.62, 1.27, .025, .022, 0x263346, 'wood');
  band(-.69, -.64, .005, .036, steel);
  band(-.64, -.58, .036, .027, dark);
  band(-.62, -.60, .037, .037, gilded, 'edge');
  for (const z of [-.33, .63, .91, 1.18]) {
    band(z, z + .052, .028, .028, dark);
    band(z, z + .009, .030, .030, gold);
    band(z + .043, z + .052, .030, .030, gilded, 'edge');
  }
  band(1.24, 1.41, .031, .05, dark);
  band(1.34, 1.365, .05, .053, gold);
  band(1.365, 1.38, .053, .048, gilded, 'edge');
  profile([[1.36,-.033],[1.48,-.082],[1.63,-.073],[1.94,0],[1.63,.073],[1.48,.082],[1.36,.033]], .023, silver, 'edge', .004);
  for (const side of [-1, 1]) {
    const wing = [[1.34,.018],[1.4,.119],[1.48,.174],[1.57,.191],[1.79,.144],
      [1.63,.127],[1.56,.08],[1.54,.043]].map(([z,y])=>[z, side*y]);
    profile(wing, .019, steel, 'edge', .004);
    profile([[1.39,0],[1.52,-.035],[1.7,-.016],[1.85,0],[1.7,.016],[1.52,.035]],
      .008, dark, 'metal', .0015, side*.014);
    profile([[1.48,0],[1.56,-.015],[1.66,0],[1.56,.015]], .01, jade, 'glass', .002, side*.02);
  }
  return finish('三尖两刃刀 · 二郎神');
}
