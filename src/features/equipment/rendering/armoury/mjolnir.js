export default function mjolnir({ profile, tube, finish }) {
  const steel = 0x8eacbd, rim = 0xb8d2df, dark = 0x334957, silver = 0xd9e9ed, blue = 0x74d8ff;
  const center = .63;
  const octagon = (halfHeight, halfLength, corner) => [
    [-halfHeight, -halfLength + corner], [-halfHeight + corner, -halfLength],
    [halfHeight - corner, -halfLength], [halfHeight, -halfLength + corner],
    [halfHeight, halfLength - corner], [halfHeight - corner, halfLength],
    [-halfHeight + corner, halfLength], [-halfHeight, halfLength - corner],
  ].map(([z, y]) => [z + center, y]);

  profile(octagon(.133, .253, .042), .228, steel, 'metal', .022);
  for (const side of [-1, 1]) {
    profile(octagon(.109, .211, .029), .012, rim, 'edge', .006, side * .132);
    profile(octagon(.088, .181, .024), .008, dark, 'metal', .004, side * .143);
    const sigil = [[-.094, .061], [.01, .009], [-.025, -.013], [.098, -.068]];
    for (const [offset, width, color, surface] of [[.153, .013, blue, 'glass'], [.164, .005, silver, 'edge']]) {
      const points = sigil.map(([y, z]) => [side * offset, y, center + z]);
      for (let i = 1; i < points.length; i++) tube(points[i - 1], points[i], width, width, color, surface, 8);
    }
  }

  tube([0, 0, -.16], [0, 0, .53], .026, .035, 0x674437, 'wood', 16);
  for (let i = 0; i < 11; i++) {
    const z = -.135 + i * .034, r = .031 + i * .0005;
    tube([0, 0, z], [0, 0, z + .028], r, r + .001, i % 2 ? 0x40302d : 0x573b32, 'soft', 14);
  }
  for (const [z, height, radius] of [[-.18, .038, .037], [.235, .028, .039], [.41, .091, .054]]) {
    tube([0, 0, z], [0, 0, z + height], radius, radius, dark, 'metal', 16);
    tube([0, 0, z + .006], [0, 0, z + .013], radius + .003, radius + .003, rim, 'edge', 16);
  }
  return finish('雷神之锤 · 银钢雷纹');
}
