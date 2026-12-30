import * as T from 'three';
import {altitudes,altitudeLabel,gateElevations} from '../application/snow-course.js';

const red = '#de3429', black = '#202f3e', blue = '#006eb6', pearl = '#f9fcff';
const colors = [red, black, blue], amber = '#ffce49';
function texture(canvas) {
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export function safetyMesh() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(252,55,18,.08)';
  ctx.fillRect(0, 0, 96, 96);
  ctx.strokeStyle = '#ed411a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) {
    ctx.moveTo(i * 96, 0); ctx.lineTo((i + 1) * 96, 96);
    ctx.moveTo(i * 96, 0); ctx.lineTo((i - 1) * 96, 96);
  }
  ctx.stroke();
  const map = texture(canvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.name = '雪道边网 · 菱形编织';
  return map;
}

// Print the entire race into one atlas. This remains legible when zoomed
// in, even when the game is opened from an offline single-file build.
export function trailSigns() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const rect = (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const type = (text, x, y, h, color = pearl, align = 'left', maxWidth = canvas.width) => {
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    ctx.font = '800 ' + h + 'px "Avenir Next","PingFang SC","Microsoft YaHei",sans-serif';
    ctx.fillText(text, x, y, maxWidth);
  };
  const poly = (points, color) => {
    ctx.beginPath();
    for (const [x,y] of points) ctx.lineTo(x, y);
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  };
  const logo = (x, y, size, color) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
    poly([[0,.72],[.42,0],[.63,.37],[.71,.24],[1,.72],[.81,.72],
      [.71,.55],[.61,.72],[.43,.38],[.22,.72]], color);
    poly([[.32,.72],[.43,.53],[.54,.72]], color);
    ctx.restore();
  };
  function stamp(x, y, w, h, draw) {
    ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.rect(0,0,w,h); ctx.clip();
    draw(w, h);
    ctx.restore();
    return [(x + 2) / 2048, 1 - (y + h - 2) / 1024,
      (x + w - 2) / 2048, 1 - (y + 2) / 1024];
  }
  const banners = [0,1].map(i => stamp(1024 * i + 3, 2, 1016, 152, (w,h) => {
    rect(0, 0, w, h, red);
    for (const x of [0,w - 114]) {
      for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) {
        rect(x + 38*a, 38*b, 38, 38, (a+b) % 2 ? pearl : black);
      }
    }
    logo(145,31,120,pearl);
    type(i ? '终  点' : '霁雪岭', 288, 80, 77);
    rect(557, 31, 4, 90, '#f7ad9c');
    type(i ? 'FINISH' : 'START', 594, 60, 60);
    type(altitudeLabel(altitudes[i ? 2 : 0])+'  M', 597, 116, 27);
  }));
  const labels = ['风脊','冰川雪盆','岩门回旋','横坡长弯','松林连弯','谷地冲线','岩门陡槽','松林缓线'];
  const elevations = [0,1,2,3,4,5,2,4].map(index=>gateElevations[index]);
  const codes = ['A','B','C','D','E','F','C+','E−'];
  const names = labels.map((name, i) => stamp((i % 4) * 512 + 3, 163 + (i >> 2) * 175,
    504, 166, (w,h) => {
      const fill = i < 6 ? red : colors[i - 5];
      rect(0,0,w,h,pearl); rect(7,7,w-14,h-14,black);
      if (i === 6) {
        // The diamond identifies the expert route. The accent is reserved
        // for the challenge target so it cannot read as a speed limit.
        poly([[20,83],[75,15],[130,83],[75,151]],pearl);
        poly([[29,83],[75,26],[121,83],[75,140]],black);
        type('C+',75,86,40,pearl,'center');
        type(name,150,43,53);
        type('120',145,117,79,amber,'left',145);
        type('km/h',297,125,35,amber,'left',86);
        type('挑战',392,117,44,amber);
        return;
      }
      rect(12,12,126,142,fill);
      type(codes[i],74,86,i < 6 ? 95 : 72,pearl,'center');
      type(name,161,64,67);
      type(elevations[i] + ' M',165,126,30,'#aad9ec');
      logo(422,104,54,pearl);
    }));
  const summit = stamp(3,520,522,405,(w,h) => {
    rect(0,0,w,h,pearl); rect(6,6,w-12,h-12,black);
    rect(6,6,w-12,94,red);
    logo(33,23,78,pearl); type('霁 雪 岭',145,57,52);
    type(altitudeLabel(altitudes[0]),28,193,118); type('m',397,214,52);
    rect(35,269,451,3,'#999ba1');
    type('A',37,336,67);
    type('风脊',117,336,51);
    type('540 m',289,339,39,'#acd8f1');
    poly([[417,320],[450,320],[450,350],[478,350],[433,383],[390,350],[417,350]],pearl);
  });
  const pennants = colors.map((color,i) => stamp(540 + i * 130,520,122,496,(w,h) => {
    rect(0,0,w,h,color);
    for (let j = 0; j < 3; j++) {
      const y = 18 + 32 * j;
      poly([[0,y],[w,y + 34],[w,y + 51],[0,y+17]],i === 1 ? amber : pearl);
    }
    if (i === 1) {
      type('C+',61,189,57,amber,'center');
      type('挑',61,274,75,pearl,'center');
      type('战',61,357,75,pearl,'center');
      logo(15,412,92,amber);
      return;
    }
    type('霁',61,203,68,pearl,'center');
    type('雪',61,278,68,pearl,'center');
    type('岭',61,355,68,pearl,'center');
    logo(15,412,92,pearl);
  }));
  const arrows = colors.map((color,i) => stamp(940 + 362 * i,520,350,156,(w,h) => {
    rect(0,0,w,h,pearl); rect(5,5,w-10,h-10,color);
    for (let j = 0; j < 2; j++) {
      const a = 44 + 140 * j;
      poly([[a,19],[a+68,19],[a+131,78],[a+68,137],[a,137],[a+63,78]],pearl);
    }
  }));
  const markers = colors.map((color,i) => stamp(940 + 362 * i,684,350,143,(w,h) => {
    rect(0,0,w,h,color);
    logo(34,28,111,pearl);
    poly([[239,0],[277,0],[227,h],[189,h]],pearl);
    poly([[298,0],[335,0],[285,h],[248,h]],pearl);
  }));
  const forks = [0,1].map(i => stamp(940 + i * 551,843,542,173,(w,h) => {
    rect(0,0,w,h,pearl);
    rect(6,6,w-12,79,red); rect(6,88,w-12,79,colors[i+1]);
    type(i ? '↖    E    松林连弯' : '↖    C    岩门回旋',22,47,48);
    if (i) {
      type('↗    E−  松林缓线',22,131,48);
    } else {
      type('↗ C+',16,130,40,pearl,'left',100);
      type('岩门陡槽',124,130,38);
      type('120 km/h 挑战',407,130,37,amber,'center',242);
    }
  }));
  const slow = stamp(3,932,522,84,(w,h) => {
    rect(0,0,w,h,black); rect(5,5,w-10,h-10,amber);
    poly([[12,73],[50,10],[88,73]],black);
    type('!',50,53,46,amber,'center');
    type('减速',98,46,65,black);
    rect(245,13,4,58,black);
    type('前方汇流',268,46,56,black);
  });
  const map = texture(canvas);
  map.name = '霁雪岭 · 赛会导视';
  return { map, banners, names, summit, pennants, arrows, markers, forks, slow };
}
