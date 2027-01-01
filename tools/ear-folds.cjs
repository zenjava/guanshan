// Sculpt on the connected surface in millimetres. Coordinates are measured
// from the centre of the concha in side projection. Ridge widths vary along a path.
function fold(controls) {
  let pts = [];
  for (let i = 0; i < controls.length - 1; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map(j => controls[Math.max(0, Math.min(controls.length - 1, i + j))]);
    for (let k = 0; k < 10; k++) {
      const t = k / 10;
      pts.push(
        b.map(
          (p, j) =>
            0.5 *
            (2 * p +
              (-a[j] + c[j]) * t +
              (2 * a[j] - 5 * p + 4 * c[j] - d[j]) * t * t +
              (-a[j] + 3 * p - 3 * c[j] + d[j]) * t * t * t)
        )
      );
    }
  }
  return (x, y) => {
    let best = 80,
      index = -1;
    for (let j = 0; j < pts.length; j++) {
      let p = pts[j],
        dx = p[0] - x,
        dy = p[1] - y,
        d = dx * dx + dy * dy;
      if (d < best) {
        best = d;
        index = j;
      }
    }
    if (index < 0) return 0;
    let p = pts[index],
      w = p[3];
    return p[2] * Math.exp(-best / (w * w));
  };
}
const branch = [
  // Comma-shaped antihelix, and slightly unequal upper crura.
  fold([
    [-4.6, -12.45, 0, 2],
    [-2, -11.7, 1.47, 2.21],
    [1.3, -10.5, 1.41, 2.26],
    [5, -7.4, 1.17, 2.54],
    [7.3, -2.7, 1.52, 2.64],
    [7.95, 2, 1.94, 2.73],
    [6.6, 7, 1.61, 2.71],
    [5.2, 10.75, 1.25, 2.36],
    [3.4, 14.1, 1.15, 2.14],
    [1.26, 16, 0.37, 2.3],
    [-3, 16.2, 0, 2.4],
  ]),
  fold([
    [-6.1, 11.1, 0, 2],
    [-3.8, 11, 0.83, 1.67],
    [-0.6, 10, 1.7, 1.7],
    [2.6, 8.8, 1.45, 1.95],
    [5, 8.3, 1.17, 1.87],
    [8, 7.6, 0, 2.3],
  ]),
  // Triangular fossa. The scapha is longest at the posterior margin.
  fold([
    [-5.35, 12.5, 0, 1.84],
    [-2, 13.45, -0.66, 2.35],
    [0.4, 12.68, -1.32, 1.68],
    [2.7, 11.17, -0.15, 1.42],
  ]),
  fold([
    [-8, 17.31, 0, 1.5],
    [-5.7, 18.9, -0.68, 1.45],
    [-1.2, 19.7, -0.55, 1.61],
    [3.4, 17.7, -0.88, 1.45],
    [7.8, 14.47, -1.04, 1.59],
    [10.4, 10.3, -1.54, 1.92],
    [11.68, 5.4, -1.32, 1.97],
    [11.51, 0.6, -0.97, 1.95],
    [9.6, -5.41, -0.63, 1.45],
    [6.45, -11.2, -0.18, 1.26],
    [3.65, -15.6, 0, 1.5],
  ]),
  // Helical root emerges forward and then travels inward over the concha.
  fold([
    [-11.31, 12.5, 0, 1.75],
    [-9.41, 9.3, 1.25, 1.96],
    [-9, 6.1, 1.85, 1.83],
    [-7, 3.67, 2, 1.74],
    [-4.1, 2.1, 1.42, 1.57],
    [-0.8, 0.47, 0.57, 1.29],
    [2, -1, 0, 1.33],
  ]),
  fold([
    [-8, 9.2, 0, 1],
    [-6.7, 6.4, -0.42, 1.4],
    [-3.6, 5.8, -0.65, 2.15],
    [0.65, 6.94, -1.12, 1.7],
    [3.5, 5.84, -0.46, 1.68],
    [5.8, 5.45, 0, 1.78],
  ]),
  // Folded rim immediately above the tragus, forming a supratragic notch.
  fold([
    [-12, 1.74, 0, 1.59],
    [-9.8, 1.19, -0.93, 1.49],
    [-7.3, 0.45, -0.79, 1.2],
    [-5.49, 0.12, 0, 1.23],
  ]),
  fold([
    [-10.4, -8.44, 0, 2.5],
    [-9.45, -6.59, 1.96, 2.13],
    [-8.55, -4.67, 2.11, 2.22],
    [-9.34, -2.5, 1.22, 2.03],
    [-10.5, 0.4, 0, 2.3],
  ]),
  fold([
    [-10.4, -11, 0, 1.83],
    [-8.17, -10.13, -1.12, 1.72],
    [-6.97, -11, -1.95, 1.47],
    [-5.73, -12.14, -1.11, 1.47],
    [-3.09, -14.7, -0.42, 1.38],
    [-1.7, -16.9, 0, 1.69],
  ]),
  fold([
    [-1.5, -8.5, 0, 2],
    [-0.04, -6.23, -1.27, 2.42],
    [1.6, -2.47, -1.4, 2.88],
    [2.1, 2.54, -1.12, 2.35],
    [0.4, 5.45, 0, 2.25],
  ]),
];
const smooth = (x, a, b) => {
  let t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
module.exports = (points, normals) => {
  for (let i = 0; i < points.length; i++) {
    let [, y, z, seam] = points[i],
      a = -z;
    const G = (s, t) => Math.exp(-s * s - t * t);
    const weight = smooth(normals[i][0], -0.38, 0.41) * (1 - smooth(seam, 0.05, 0.79));
    let d = 0;
    for (let k = 0; k < branch.length; k++) d += branch[k](a, y);
    const tragus = G((z - 8.9) / 3.1, (y + 5.41) / 4.01);
    let lobe = G((a + 3.33) / 7.4, (y + 19.67) / 5.77);
    points[i][0] += weight * (d + 1.37 * lobe);
    points[i][1] += smooth(-y, 17.7, 28) * 0.69 - weight * (0.67 * lobe + 0.39 * tragus);
    points[i][2] -= 0.79 * tragus * weight + 0.22 * lobe * (1 - seam);
  }
};
