import * as T from 'three';
import { seedStream } from '../domain/snow-forest-layout.js';

function canvas(w, h) {
  const layer = document.createElement('canvas');
  layer.width = w;
  layer.height = h;
  return layer.getContext('2d');
}

function texture(ctx, name) {
  const map = new T.CanvasTexture(ctx.canvas);
  map.name = name;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 2;
  return map;
}

// Four spray patterns, from wind-scoured to snow-laden. Each tile contains
// both a plan view and hanging side shoots. Snow traces individual twigs,
// leaving the spaces between them open to the sky.
export function boughAtlas() {
  const ctx = canvas(1024, 1024);
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.setTransform(.5, 0, 0, .5, (i % 2) * 512, (i >> 1) * 512);
    ctx.beginPath();
    ctx.rect(0, 0, 1024, 1024);
    ctx.clip();
    paintBough(ctx, i);
    ctx.restore();
  }
  return texture(ctx, 'snow / spruce branch sprays');
}

function paintBough(ctx, variant) {
  const rnd = seedStream(517221 + variant * 781);
  const colors = ['#122f2f', '#20413b', '#2c5049', '#355649', '#4a685a',
    '#617f70', '#719888', '#97b7aa'];
  const frost = ['#657c89', '#7f9caa', '#92aaba', '#a5bac7', '#b8cbd4',
    '#c9d8e1', '#d8e6eb', '#ecf3f5'];
  function stroke(x, y, u, v, width, color) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(u, v);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function brush(x, y, u, v, tone, dust) {
    const a = Math.atan2(v - y, u - x);
    const count = 7 + Math.ceil(Math.hypot(v - y, u - x) / 3.6);
    stroke(x, y, u, v, 6 + 3 * rnd(), colors[tone]);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const bx = x + (u - x) * t, by = y + (v - y) * t;
      const dir = a + (i % 2 ? 1 : -1) * (.44 + .79 * rnd()) * (1 - .59 * t);
      const r = (9 + 13 * rnd()) * (1 - .41 * t);
      stroke(bx, by, bx + r * Math.cos(dir), by + r * Math.sin(dir),
        1.9 + 1.65 * rnd(), colors[tone + Math.floor(2.9 * rnd())]);
    }
    if (dust > .04) {
      const reach = .36 + .58 * rnd(), width = 2 + 13 * dust;
      const ex = x + (u - x) * reach, ey = y + (v - y) * reach;
      stroke(x, y - 3, ex, ey - 2, width * 1.6, frost[1]);
      stroke(x, y - 5, ex, ey - 5, width, frost[3 + Math.floor(4 * rnd())]);
      for (let k = 0; k < 12; k++) {
        const t = rnd();
        const px = x + t * (u - x), py = y + t * (v - y) - 5;
        const offset = (rnd() - .5) * .95;
        const r = 4 + 14 * rnd();
        stroke(px, py, px + r * Math.cos(a + offset), py + r * Math.sin(a + offset),
          2 + 4 * rnd(), frost[Math.floor(2 + 6 * rnd())]);
      }
    }
  }
  ctx.lineCap = 'round';
  for (let panel = 0; panel < 2; panel++) {
    const cy = panel ? 646 : 256;
    stroke(14, cy, 975, cy, 8, '#463d34');
    const rank = 28 + Math.floor(7 * rnd());
    for (let j = 0; j < rank; j++) {
      const t = (j + .81 * rnd()) / rank, bx = 56 + t * 873;
      const side = j % 2 ? 1 : -1;
      const sign = panel && j % 5 ? 1 : side;
      const spread = Math.pow(Math.sin(Math.PI * (.084 + .89 * t)), .57);
      const length = spread * (.46 + .55 * rnd());
      const dx = (panel ? 128 : 181) * length + 3;
      const dy = sign * (panel ? sign > 0 ? 314 : 66 : 188) * length;
      const y0 = cy + 11 * (rnd() - .5);
      const slant = Math.atan2(dy, dx);
      stroke(bx, y0, bx + dx, y0 + dy, 6, '#243933');
      const load = (.095 + .27 * variant) * (.56 + .65 * rnd()) *
        (panel && sign > 0 ? .42 : 1);
      for (let k = 0; k < 8; k++) {
        const u = .04 + k * .127;
        const x = bx + dx * u, y = y0 + dy * u;
        const angle = slant + (k % 2 ? 1 : -1) * (.4 + rnd() * .63) * (1 - u * .3);
        const len = (26 + rnd() * 48) * (.45 + .55 * length);
        const tone = Math.min(5, Math.floor(rnd() * 2.3 + u * 1.4 + (sign < 0 ? 1.1 : 0)));
        const dust = rnd() < load * (1.2 - .46 * u) ? load * (.54 + .73 * rnd()) : 0;
        brush(x, y, x + Math.cos(angle) * len, y + Math.sin(angle) * len, tone, dust);
      }
      if (load > .24) {
        for (let k = 0; k < 23; k++) {
          const u = .02 + rnd() * .82;
          const x = bx + dx * u, y = y0 + dy * u;
          const r = load * (1 - .63 * u);
          stroke(x, y, x + 27 * r, y + dy * .092, 8 + 14 * r, frost[1]);
          stroke(x, y - 4, x + 25 * r, y + dy * .09 - 6,
            5 + 10 * r, frost[Math.floor(3 + 5 * rnd())]);
        }
      }
    }
    brush(877, cy, 978, cy - 5, 4, .15 * variant);
  }
}

