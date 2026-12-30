import * as THREE from 'three';
import {angularFrequency} from '../../../world/water/domain/mechanics.js';
import {wetOptics} from '../../../world/water/rendering/optics.js';

// Dispersion and analytic surface derivatives for the shallow courtyard pond.
const pondModes=[[2.3,3.9,.0071],[4.7,-5.8,.0048],[-8.1,-10.4,.0027],[-1.2,16.2,.0013],
  [13.6,5.7,.0016],[4.7,-19.1,.0014],[-.72,-5.1,.0036],[11.6,-11.3,.0011]];
const pondSurface=pondModes.map(([x,z,h])=>{
  const omega=angularFrequency(Math.hypot(x,z),.54);
  return `{
    vec2 k=vec2(${x.toFixed(3)},${z.toFixed(3)});
    float phase=dot(k,p)-time*${omega.toFixed(6)};
    float a=${h}*(1.-smoothstep(1.1,3.1,fwidth(phase)));
    slope+=k*a*cos(phase);
    level+=a*sin(phase);
  }`;
}).join('\n');

// All motifs are drawn locally, so the island also works without an asset server.
export function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

const TAU = Math.PI * 2;
const font = '"STKaiti","Kaiti SC","KaiTi","Songti SC","Noto Serif CJK SC",serif';
const ink = '#133b41';
const gold = '#f7cc77';

function drawing(width, height = width) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

function texture(ctx, repeat = false, anisotropy = 4) {
  const map = new THREE.CanvasTexture(ctx.canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = anisotropy;
  if (repeat) map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

function fade(c, x, y, x1, y1, ...colors) {
  const g = c.createLinearGradient(x, y, x1, y1);
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
  return g;
}

function rect(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}

function frame(c, color, x, y, w, h, width) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.strokeRect(x, y, w, h);
}

function circle(c, x, y, r, fill, stroke, width = 1) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}

function turn(c, x, y, angle, fn) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  fn();
  c.restore();
}

function rosette(c, x, y, r, count, dark, light) {
  turn(c, x, y, 0, () => {
    for (let i = 0; i < count; i++) {
      c.rotate(TAU / count);
      c.beginPath();
      c.moveTo(0, 0);
      const w = r * 4 / count;
      c.bezierCurveTo(-w, -0.4 * r, -w * 0.55, -0.72 * r, 0, -r);
      c.bezierCurveTo(w * 0.55, -0.72 * r, w, -0.4 * r, 0, 0);
      c.fillStyle = dark;
      c.fill();
      c.strokeStyle = light;
      c.lineWidth = Math.max(1, r / 25);
      c.stroke();
    }
    circle(c, 0, 0, r * 0.21, light, dark, 2);
  });
}

function clouds(c, x, y, scale, color, width = 5) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-105, 24);
  c.bezierCurveTo(-66, 27, -73, -20, -37, -13);
  c.bezierCurveTo(-25, -76, 55, -64, 54, -19);
  c.bezierCurveTo(93, -22, 92, 24, 60, 19);
  c.bezierCurveTo(43, 17, 52, -1, 62, 6);
  c.moveTo(-82, 32);
  c.bezierCurveTo(-48, 28, -56, 5, -24, 9);
  c.bezierCurveTo(-31, -39, 38, -51, 34, -8);
  c.bezierCurveTo(30, 18, -8, 13, 1, -6);
  c.bezierCurveTo(6, -17, 25, -12, 14, -4);
  c.moveTo(-40, 35);
  c.bezierCurveTo(-2, 2, 63, 59, 107, 14);
  c.stroke();
  c.restore();
}

function grain(c, rng, strength) {
  const noise = drawing(128);
  const pixels = noise.createImageData(128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = rng() > 0.5 ? 255 : 0;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
    pixels.data[i + 3] = Math.floor(rng() * strength);
  }
  noise.putImageData(pixels, 0, 0);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  rect(c, c.createPattern(noise.canvas, 'repeat'), 0, 0, c.canvas.width, c.canvas.height);
  c.restore();
}

function paving(rng, aniso) {
  const c = drawing(1024);
  rect(c, '#6d777a', 0, 0, 1024, 1024);
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 4; i++) {
      const x = i * 256 - (j % 2) * 128;
      const y = j * 128;
      const v = 194 + Math.floor(rng() * 23);
      const fill = 'rgb(' + (v + 8) + ',' + (v + 7) + ',' + (v + 3) + ')';
      const veins = [];
      for (let k = 0; k < 20; k++) {
        veins.push([rng() * 260 - 30, rng() * 135, rng() * 61 + 19, rng() * 23 - 15]);
      }
      for (const a of x < 0 ? [x, x + 1024] : [x]) {
        rect(c, fill, a + 1, y + 1, 254, 126);
        rect(c, '#faf5e8', a + 2, y + 2, 253, 1.5);
        rect(c, '#f3eede', a + 2, y + 3, 1.5, 123);
        rect(c, '#8e9192', a + 2, y + 125, 252, 2);
        c.save();
        c.beginPath();
        c.rect(a + 2, y + 3, 251, 122);
        c.clip();
        for (const [u, w, length, h] of veins) {
          c.beginPath();
          c.moveTo(a + u, y + w);
          c.bezierCurveTo(a + u + 20, y + w + h * 0.8, a + u + length / 2, y + w, a + u + length, y + w + h);
          c.lineWidth = 0.8 + length * 0.042;
          c.strokeStyle = 'rgba(109,111,107,.078)';
          c.stroke();
        }
        c.restore();
      }
    }
  }
  grain(c, rng, 19);
  return texture(c, true, aniso);
}

function roofTiles(rng, aniso) {
  const c = drawing(512);
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 8; i++) {
      const x = i * 64, y = j * 64;
      const glazed = fade(c, x, y, x + 64, y,
        '#91928b', '#b2b4ab', '#dcddd3', '#faf8df', '#e4e1cb', '#797d75', '#555e60', '#6f7472');
      rect(c, glazed, x, y, 64, 64);
      rect(c, 'rgba(38,28,21,' + (rng() * 0.1) + ')', x, y, 64, 64);
      rect(c, 'rgba(27,16,2,.54)', x, y, 64, 5);
      rect(c, 'rgba(255,251,219,.37)', x, y + 60, 64, 2.5);
      const roll = fade(c, x + 44, y, x + 64, y,
        '#5e625a', '#c3c5b5', '#fffcea', '#c1c3b8', '#6b6b66', '#494841');
      rect(c, roll, x + 44, y, 20, 64);
      rect(c, 'rgba(38,25,11,.44)', x + 44, y + 53, 20, 4);
      rect(c, 'rgba(255,255,223,.46)', x + 44, y + 57, 20, 2);
    }
  }
  grain(c, rng, 12);
  return texture(c, true, aniso);
}

// Sixteen panels, indexed from the top left. A six pixel gutter keeps mip levels clean.
export const PANEL = {
  BEAM: 0, LATTICE: 1, RAIL: 2, LACQUER: 3,
  THRONE: 4, GATE: 5, WEST: 6, EAST: 7,
  BANNER: 8, COFFER: 9, PIER: 10, BRONZE: 11,
  MOON: 12, LOTUS: 13, WINDOW: 14, SILK: 15,
};

function atlas(rng, aniso) {
  const sheet = drawing(2048);
  const c = drawing(512);
  const labels = { 4: '凌霄宝殿', 5: '南天门', 6: '瑶池仙阙', 7: '玉虚宫', 12: '望月楼', 13: '莲华阁' };
  for (let i = 0; i < 16; i++) {
    c.save();
    rect(c, ink, 0, 0, 512, 512);
    if (labels[i]) {
      const label = labels[i];
      rect(c, fade(c, 0, 0, 0, 512, '#053038', '#1f5155', '#081f2c'), 0, 0, 512, 512);
      frame(c, '#6f341e', 8, 9, 496, 494, 16);
      frame(c, gold, 18, 26, 476, 460, 10);
      frame(c, '#a58847', 29, 49, 454, 414, 4);
      for (const x of [36, 476]) {
        for (const y of [56, 456]) rosette(c, x, y, 26, 8, '#95703c', gold);
      }
      c.save();
      c.scale(1, 2.1);
      c.font = 'bold ' + (label.length === 3 ? 137 : 106) + 'px ' + font;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#34170b';
      c.fillText(label, 259, 132, 442);
      c.fillStyle = fade(c, 0, 70, 0, 189, '#fff2a0', '#ffda79', '#e8a537');
      c.fillText(label, 256, 128, 442);
      c.restore();
      clouds(c, 256, 82, 0.55, gold, 4);
      clouds(c, 256, 429, 0.55, gold, 4);
    } else if (i === PANEL.BEAM) {
      rect(c, fade(c, 0, 0, 0, 512, '#122934', '#1b7378', '#154860', '#10383d'), 0, 0, 512, 512);
      for (const y of [38, 474]) {
        rect(c, '#ad4c2e', 0, y - 30, 512, 60);
        rect(c, gold, 0, y - 8, 512, 16);
      }
      for (const sx of [-1, 1]) {
        c.save();
        c.translate(256, 256);
        c.scale(sx, 1);
        clouds(c, 151, -16, 0.95, '#57b99f', 11);
        turn(c, 150, 100, Math.PI, () => clouds(c, 0, 0, 0.9, gold, 8));
        turn(c, 137, -112, 0, () => clouds(c, 0, 0, 0.74, gold, 8));
        c.restore();
      }
      c.translate(256, 256);
      c.scale(0.59, 1);
      circle(c, 0, 0, 153, '#123b42', gold, 10);
      rosette(c, 0, 0, 141, 12, '#ab5338', gold);
      rosette(c, 0, 0, 74, 8, '#177472', '#fff1bb');
    } else if (i === PANEL.LATTICE || i === PANEL.WINDOW || i === PANEL.LACQUER) {
      rect(c, '#743025', 0, 0, 512, 512);
      frame(c, '#ad512e', 23, 20, 466, 472, 30);
      frame(c, '#dfb261', 37, 32, 438, 448, 6);
      if (i === PANEL.LACQUER) {
        rect(c, '#a23c27', 50, 52, 412, 408);
        for (let x = 78; x < 490; x += 89) {
          for (let y = 80; y < 480; y += 88) {
            circle(c, x, y + 4, 13, '#6d221b');
            circle(c, x, y, 12, '#da9042', gold, 2);
            circle(c, x - 4, y - 5, 4, '#fff1a7');
          }
        }
        rosette(c, 256, 256, 74, 12, '#ad6e29', '#ffce76');
        circle(c, 256, 298, 38, null, gold, 9);
      } else {
        const bottom = i === PANEL.LATTICE ? 347 : 461;
        rect(c, fade(c, 0, 55, 0, bottom, '#301c19', '#98633d', '#f1b869'), 50, 47, 412, bottom - 47);
        c.save();
        c.beginPath();
        c.rect(50, 47, 412, bottom - 47);
        c.clip();
        turn(c, 256, 212, Math.PI / 4, () => {
          for (let j = -350; j < 390; j += 52) {
            rect(c, '#632c1c', j, -390, 10, 785);
            rect(c, '#b37839', j, -390, 2, 785);
            rect(c, '#632c1c', -390, j, 785, 10);
            rect(c, '#e0a958', -390, j, 785, 2);
          }
        });
        c.restore();
        for (const x of [144, 355]) {
          rect(c, '#5b2d1b', x, 47, 14, bottom - 47);
          rect(c, '#c88941', x + 3, 47, 3, bottom - 47);
        }
        if (i === PANEL.LATTICE) {
          frame(c, '#a77740', 54, 364, 404, 97, 4);
          clouds(c, 163, 413, 0.66, '#dfaa55', 5);
          clouds(c, 354, 413, 0.66, '#dfaa55', 5);
        }
      }
    } else if (i === PANEL.RAIL || i === PANEL.PIER) {
      rect(c, fade(c, 0, 0, 0, 512, '#918c7e', '#f9f5e9', '#dbd9d0', '#b3b3ab'), 0, 0, 512, 512);
      frame(c, '#8d9188', 25, 32, 462, 448, 11);
      frame(c, '#f9f9ee', 31, 39, 450, 434, 8);
      const main = i === PANEL.RAIL ? 108 : 155;
      for (const sign of [-1, 1]) {
        c.save();
        c.translate(256, 256);
        c.scale(sign * 0.7, 1.36);
        for (const y of [-74, 77]) {
          clouds(c, 174, y + 5, 1.04, '#959889', 9);
          clouds(c, 174, y, 1.04, '#f8f8ee', 7);
        }
        c.restore();
      }
      rosette(c, 258, 263, main, 12, '#aaa99e', '#848881');
      rosette(c, 256, 254, main, 12, '#d6d7cd', '#fbfbf3');
      rosette(c, 256, 254, main / 2, 8, '#aaa99e', '#f6f6ef');
    } else {
      const red = i === PANEL.BANNER || i === PANEL.SILK;
      rect(c, red ? '#a13424' : '#174f53', 0, 0, 512, 512);
      for (let x = 20; x < 528; x += 80) {
        for (let y = 21; y < 550; y += 80) {
          rosette(c, x, y, 40, 8, red ? '#a23c2e' : '#124045', red ? '#c44e33' : '#247171');
        }
      }
      frame(c, gold, 18, 19, 476, 474, 9);
      frame(c, '#d29243', 35, 35, 442, 442, 3);
      if (i === PANEL.BANNER || i === PANEL.BRONZE) {
        clouds(c, 261, 103, 1.25, gold);
        clouds(c, 261, 407, 1.25, gold);
        rosette(c, 256, 256, 114, 12, '#99552b', gold);
        rosette(c, 256, 256, 63, 8, '#243b39', '#ffe29e');
      } else {
        rosette(c, 256, 256, 211, 16, red ? '#852719' : '#5b341e', gold);
        rosette(c, 256, 256, 145, 12, red ? '#b95124' : '#168184', '#ffe5a4');
        rosette(c, 256, 256, 87, 8, '#9f301a', gold);
      }
      if (i === PANEL.BANNER) {
        for (let x = 0; x < 512; x += 64) {
          rect(c, fade(c, x, 0, x + 64, 0, '#29050450', '#ffeaab18', '#29050450'), x, 0, 64, 512);
        }
      }
    }
    c.restore();
    grain(c, rng, 12);
    const left = (i % 4) * 512, top = Math.floor(i / 4) * 512;
    sheet.drawImage(c.canvas, left, top, 512, 512);
    sheet.drawImage(c.canvas, left + 6, top + 6, 500, 500);
  }
  return texture(sheet, false, aniso);
}

function bagua(rng, aniso) {
  const c = drawing(2048);
  const jade = '#2e5659', bronze = '#af7634', pale = '#eee8d4';
  const line = '#e7bc6d';
  rect(c, '#dad8ce', 0, 0, 2048, 2048);
  c.save();
  c.translate(1024, 1024);
  for (let j = 0; j < 48; j++) {
    c.rotate(TAU / 48);
    c.fillStyle = ['#d4d4c9', '#deded3', '#cccfc8', '#e3e1d4'][Math.floor(rng() * 4)];
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 1030, 0, TAU / 48);
    c.fill();
    c.strokeStyle = '#949891';
    c.lineWidth = 2;
    c.stroke();
  }
  for (const [r, w, color] of [[1010, 24, jade], [991, 8, bronze], [978, 8, line],
    [921, 3, bronze], [898, 31, jade], [911, 4, line], [886, 6, line],
    [860, 4, bronze], [797, 3, bronze], [752, 9, bronze], [740, 4, line],
    [478, 18, jade], [466, 6, line], [428, 3, bronze], [359, 7, bronze], [342, 20, jade]]) {
    circle(c, 0, 0, r, null, color, w);
  }
  for (let i = 0; i < 96; i++) {
    c.rotate(TAU / 96);
    rect(c, bronze, -2, -969, 4, i % 4 === 0 ? 36 : 16);
    if (i % 4 === 0) {
      circle(c, 0, -898, 6, line);
      clouds(c, 0, -822, 0.77, '#977a47', 3);
    }
    if (i % 2 === 0) {
      circle(c, 0, -394, 13, bronze);
      circle(c, 0, -394, 9, line);
    }
  }
  // Earlier Heaven trigram pairs are diametrically opposite.
  const trigrams = [7, 6, 2, 4, 0, 1, 5, 3];
  const names = '乾巽坎艮坤震離兌';
  for (let i = 0; i < 8; i++) {
    turn(c, 0, 0, i * TAU / 8, () => {
      for (let j = 0; j < 3; j++) {
        const y = -691 + j * 55;
        const bars = trigrams[i] & (1 << (2 - j)) ? [[-142, 284]] : [[-142, 124], [18, 124]];
        for (const [x, w] of bars) {
          rect(c, '#a5702f', x - 3, y - 3, w + 6, 41);
          rect(c, jade, x, y, w, 35);
          rect(c, '#173334', x, y, w, 5);
        }
      }
      c.font = 'bold 45px ' + font;
      c.textAlign = 'center';
      c.fillStyle = bronze;
      c.fillText(names[i], 0, -493);
      turn(c, 0, 0, TAU / 16, () => {
        rect(c, '#c29253', -2, -728, 4, 235);
        rosette(c, 0, -621, 41, 8, jade, line);
      });
    });
  }
  circle(c, 0, 0, 327, pale, line, 7);
  c.beginPath();
  c.arc(0, 0, 323, -Math.PI / 2, Math.PI / 2);
  c.arc(0, 161.5, 161.5, Math.PI / 2, -Math.PI / 2, true);
  c.arc(0, -161.5, 161.5, Math.PI / 2, -Math.PI / 2);
  c.fillStyle = jade;
  c.fill();
  circle(c, 0, -161.5, 49, pale, line, 4);
  circle(c, 0, 161.5, 49, jade, line, 4);
  c.restore();
  grain(c, rng, 17);
  return texture(c, false, aniso);
}

function blossoms(rng) {
  const c = drawing(512);
  for (let i = 0; i < 19; i++) {
    const a = rng() * TAU, r = 80 + rng() * 133;
    const x = 256 + r * Math.cos(a), y = 256 + r * Math.sin(a);
    c.beginPath();
    c.moveTo(256, 256);
    c.quadraticCurveTo(x, (256 + y) / 2, x, y);
    c.strokeStyle = '#774938';
    c.lineWidth = 3;
    c.stroke();
    for (let j = 0; j < 5; j++) {
      const d = rng();
      const u = 256 * d + x * (1 - d) + (rng() - 0.5) * 78;
      const v = 256 * d + y * (1 - d) + (rng() - 0.5) * 78;
      turn(c, u, v, rng() * TAU, () => {
        c.fillStyle = rng() < 0.6 ? '#487c44' : '#84a14f';
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(12, -16, 45, 0);
        c.quadraticCurveTo(24, 13, 0, 0);
        c.fill();
      });
    }
  }
  for (let i = 0; i < 188; i++) {
    const r = Math.sqrt(rng()) * 218, a = rng() * TAU;
    const x = 256 + r * Math.cos(a), y = 256 + r * Math.sin(a);
    const size = 5 + rng() * 11;
    turn(c, x, y, rng() * TAU, () => {
      for (let p = 0; p < 5; p++) {
        c.rotate(TAU / 5);
        c.beginPath();
        c.ellipse(0, size * 0.64, size * 0.53, size * 0.71, 0, 0, TAU);
        c.fillStyle = i < 46 ? '#b24d61' : i < 140 ? '#f89ea5' : '#ffe0da';
        c.fill();
      }
      circle(c, 0, 0, size * 0.38, '#c34753');
      circle(c, 1, 0, size * 0.19, '#ffd271');
    });
  }
  return texture(c, false, 2);
}

export function palaceMaterials(renderer) {
  const rng = seeded(32717);
  const aniso = Math.min(renderer?.capabilities?.getMaxAnisotropy?.() ?? 4, 8);
  const material = (map = null, roughness = 0.82, metalness = 0.04) =>
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, map, metalness, roughness });
  const mats = {
    solid: material(),
    gilt: material(null, 0.37, 0.34),
    paving: material(paving(rng, aniso)),
    tile: material(roofTiles(rng, aniso), 0.47, 0.11),
    art: material(atlas(rng, aniso), 0.6, 0.08),
    bagua: material(bagua(rng, aniso), 0.67, 0.07),
    flowers: material(blossoms(rng)),
    light: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    water: new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      side: THREE.DoubleSide,
      vertexShader: `
        varying vec3 point;
        varying vec2 plane;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.);
          point = world.xyz;
          plane = position.xz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform float time;
        varying vec3 point;
        varying vec2 plane;
        ${wetOptics}
        void main() {
          vec2 p = plane;
          vec2 slope=vec2(0.);
          float level=0.;
          ${pondSurface}
          vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
          vec3 eye = normalize(cameraPosition-point);
          float sky = fresnelWater(dot(n,eye));
          vec3 base = mix(vec3(.018,.225,.218), vec3(.42,.72,.77), sky);
          float glitter = pow(max(0.,dot(reflect(-eye,n),normalize(vec3(.4,.66,-.5)))),96.);
          gl_FragColor = vec4(base*(1.+level*2.9)+glitter*vec3(1.,.87,.53),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  };
  mats.flowers.alphaTest = 0.4;
  return mats;
}
