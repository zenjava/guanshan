// Construct reflectance and detail channels from the embedded hand reference.
// Lighting is added by the renderer, and the original game asset stays untouched.
export function palmData(bytes, w, h) {
  if (w !== 1254 || h !== 1254 || bytes.length !== w * h * 4) throw new Error('手部贴图尺寸与投影不符');
  const len = w * h,
    lo = new Float32Array(len),
    local = new Float32Array(len),
    dist = new Uint8Array(len);
  const { max, min, round } = Math;
  const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
  function smooth(x, a, b) {
    let t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  const sample = bytes,
    kill = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    let o = 4 * i,
      r = sample[o],
      g = sample[o + 1],
      b = sample[o + 2];
    dist[i] = r - b > 29 && r - g > 16 ? 99 : 0;
  }
  // Soft guard band inside every chart, including the narrow cusps between fingers.
  for (let i = w + 1; i < len - 1; i++) if (dist[i]) dist[i] = min(dist[i], min(dist[i - w], dist[i - 1]) + 1);
  for (let i = len - w - 2; i > 0; i--) if (dist[i]) dist[i] = min(dist[i], min(dist[i + w], dist[i + 1]) + 1);
  function box(x, y, n) {
    let j = x + w * y,
      s = 0;
    for (let k = -n; k <= n; k++) s += 0.64 * sample[(j + k * w) * 4] + 0.36 * sample[(j + k * w) * 4 + 1];
    return s / (n * 2 + 1);
  }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) lo[y * w + x] = box(x, y, 1);
  for (let i = w + 1; i < len - w - 1; i++) local[i] = (lo[i - 1] + lo[i] + lo[i + 1]) / 3;
  // Isotropic dark centers differ from a long line. Preserve through-going
  // ridges by comparing the response in six directions at two distances.
  const axes = [6, 5 + 3 * w, 3 + 5 * w, 6 * w, -3 + 5 * w, -5 + 3 * w];
  const mark = (x, y, r) => {
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++) {
        const j = (y + a) * w + b + x;
        const m = 1 - smooth(a * a + b * b, (r * 0.44) ** 2, r * r);
        kill[j] = max(kill[j], m);
      }
  };
  let hits = 0;
  for (let y = 348; y < h - 18; y++)
    for (let x = 14; x < 609; x++) {
      let i = y * w + x;
      if (dist[i] < 11 || local[i] > 193) continue;
      if (local[i] > min(local[i - 1], local[i + 1], local[i - w], local[i + w]) + 0.25) continue;
      let avg = 0,
        weak = 1e4,
        weak2 = 1e4;
      for (const a of axes) {
        let t = 0.5 * (local[i - a] + local[i + a]) - local[i];
        avg += t;
        if (t < weak) {
          weak2 = weak;
          weak = t;
        } else weak2 = min(weak2, t);
      }
      const finger = y < (x > 475 ? 527 : 427);
      if (avg > 6 * (finger ? 22.5 : 15.85) && weak2 > (finger ? 13 : 9.4) && weak > 1.1) {
        mark(x, y, avg > 6 * 25 ? 7 : 5);
        hits++;
      }
    }
  // Thumbnail-sized flecks below the ridge threshold on the thenar and
  // wrist are excluded from the reflected-light samples at all mip levels.
  const freckles = [
    [211, 731, 9],
    [246, 765, 9],
    [248, 750, 6],
    [192, 745, 7],
    [176, 701, 6],
    [288, 703, 6],
    [247, 618, 7],
    [305, 625, 7],
    [303, 567, 8],
    [274, 541, 7],
    [253, 472, 7],
    [284, 488, 8],
    [430, 405, 8],
    [211, 419, 6],
    [352, 670, 6],
    [484, 714, 7],
    [519, 672, 8],
    [402, 955, 9],
    [510, 652, 6],
    [429, 869, 6],
    [1000, 1081, 8],
    [1019, 1017, 7],
    [262, 837, 7],
  ];
  for (let [x, y, r] of freckles) mark(x, y, r);
  const out = new Uint8Array(bytes),
    depot = new Int32Array(len),
    queue = new Uint32Array(len);
  let count = 0,
    covered = 0;
  for (let i = w; i < len - w; i++) {
    if (dist[i] < 4) continue;
    depot[i] = i;
    if (dist[i] === 4) queue[count++] = i;
    if (kill[i] > 0) {
      covered++;
      const k = 4 * i;
      for (let j = 0; j < 3; j++) {
        let tot = 0,
          base = 0;
        for (let z = -11; z <= 11; z += 2)
          for (let a = -11; a <= 11; a += 2) {
            let n = i + z * w + a;
            if (dist[n] < 4 || kill[n] > 0.05) continue;
            const wt = 1 / (2 + a * a + z * z);
            base += sample[n * 4 + j] * wt;
            tot += wt;
          }
        if (tot) {
          // Replace only the local pigment component. Keep fine skin variation
          // using real high-pass samples from an adjacent patch.
          let near = i + 12 * w + 6;
          if (dist[near] < 5 || kill[near] > 0.04) near = i - 13 * w + 5;
          const grain =
            dist[near] > 4 && !kill[near]
              ? clamp(sample[near * 4 + j] - local[near] - (j === 0 ? 16 : j === 1 ? -30 : -61), -8, 8)
              : 0;
          const m = kill[i];
          out[k + j] = round(sample[k + j] * (1 - m) + m * (base / tot + grain * 0.67));
        }
      }
    }
    out[4 * i + 3] = round(255 * smooth(dist[i], 3, 11));
  }
  // Pad each chart from its own edge before generating mipmaps.
  const stride = [-w, -1, 1, w];
  for (let a = 0; a < count; a++) {
    let i = queue[a];
    for (let d of stride) {
      let j = i + d;
      if (j < 0 || j >= len || depot[j]) continue;
      depot[j] = depot[i];
      queue[count++] = j;
      let k = depot[i] * 4;
      out[4 * j] = out[k];
      out[4 * j + 1] = out[k + 1];
      out[4 * j + 2] = out[k + 2];
      out[4 * j + 3] = 0;
    }
  }
  // Fine epidermis relief. Four reflected half tiles remove directional
  // seams, with two scales and a non-axis-aligned projection in the shader.
  const n = 192,
    tile = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const X = x < n / 2 ? x : n - 1 - x,
        Y = y < n / 2 ? y : n - 1 - y;
      const p = (y * n + x) * 4;
      let id = 759 + X + (727 + Y) * w,
        other = 339 + X + (762 + Y) * w;
      let center = id - 2 * w - 2;
      const channel = i => out[4 * i] * 0.65 + out[4 * i + 1] * 0.35;
      function band(i, k) {
        const mean =
          0.125 *
          (channel(i - k) +
            channel(i + k) +
            channel(i - w * k) +
            channel(i + w * k) +
            channel(i + w * k + k) +
            channel(i + w * k - k) +
            channel(i - w * k + k) +
            channel(i - w * k - k));
        return channel(i) - mean;
      }
      tile[p] = clamp(round(128 + band(id, 3) * 4.15), 0, 255);
      tile[p + 1] = clamp(round(128 + band(other, 4) * 4.8), 0, 255);
      tile[p + 2] = clamp(round(128 + band(center, 1) * 6.18), 0, 255);
      tile[p + 3] = 255;
    }
  return { out, tile, n, hits, covered };
}
