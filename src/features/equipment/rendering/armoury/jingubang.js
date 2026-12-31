export const staffEnds = [-.63, 1.35];

export default function jingubang({ tube, wire, finish }) {
  const [heel, tip] = staffEnds;
  const gold = 0xe7a132, gilt = 0xffdf82, bronze = 0x84421c;
  tube([0, 0, heel], [0, 0, tip], .027, .027, 0x781d18, 'wood', 24);
  for (const [end, sign] of [[heel, 1], [tip, -1]]) {
    tube([0, 0, end], [0, 0, end + sign * .24], .042, .042, gold, 'metal', 24);
    for (const depth of [.012, .225]) {
      tube([0, 0, end + sign * depth], [0, 0, end + sign * (depth + .012)], .046, .046, gilt, 'edge', 24);
    }
    for (let i = 0; i < 8; i++) {
      const from = i * Math.PI / 4;
      const scroll = Array.from({ length: 17 }, (_, j) => {
        const t = j / 16, a = from + .23 * Math.sin(t * Math.PI * 2);
        return [.042 * Math.cos(a), .042 * Math.sin(a), end + sign * (.043 + .15 * t)];
      });
      wire(scroll, .0027, i % 2 ? bronze : gilt, 'edge');
    }
  }
  for (const grip of [0, .42]) {
    tube([0, 0, grip - .074], [0, 0, grip + .074], .028, .028, 0x341b17, 'soft', 24);
  }
  return finish('如意金箍棒 · 定海神珍');
}
