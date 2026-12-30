import * as T from 'three';
import { tailor } from './snow-rig-mesh.js';

const { PI, cos, sin, abs, max, sqrt } = Math;
const { clamp, smoothstep } = T.MathUtils;
const ink = 0x111c32, blue = 0x184365, ice = 0xe6f4f2, steel = 0x8da6b4;
const flame = 0xff4723, sun = 0xffbd45, aqua = 0x31c5d6;
export const stance = .27, skiMount = -.04, soleHeight = .037;

// In rider space +Z is the nose and +X is the rider's left. Binding centres
// are constant along the rigid waist. Only the unsupported ends can flex.
function makeDeck(single, material) {
  const { vertex, join, finish } = tailor();
  const length = single ? .79 : .88;
  const samples = 64, radius = single ? .132 : .046;
  function section(i) {
    const t = sin((i / samples - .5) * PI), u = abs(t), front = t > 0;
    const b = max(0, (u - (single ? .78 : .83)) / (single ? .22 : .17));
    const sidecut = (single ? .02 : front ? .02 : .014) * smoothstep(u, .08, .84);
    const w = (radius + sidecut) * sqrt(max(.0001, 1 - b * b));
    const limit = single ? .825 : front ? .855 : .78;
    const lift = (single ? .071 : front ? .085 : .035) * (max(0, u - limit) / (1 - limit)) ** 2.36;
    return [t * length, w, lift, .013 - .005 * smoothstep(u, .62, 1), t];
  }
  // Color bands, edge steel, a dark base and a full sidewall form one shell.
  for (const surface of [true, false]) {
    for (let i = 0; i <= samples; i++) {
      const [z, w, y, h, t] = section(i);
      for (const u of [-1, -.96, -.85, -.8, -.47, -.12, .34, .74, .83, .93, 1]) {
        const stripe = abs(t) - .057 * u * Math.sign(t);
        let paint = !surface ? ink : stripe > .935 ? (t > 0 ? flame : aqua)
          : stripe > .89 ? ice : stripe > .74 ? blue : stripe > .69 ? aqua
          : stripe > .52 ? (t > 0 ? flame : ice) : ink;
        if (surface && abs(u) > .92) paint = steel;
        if (surface && abs(u) > .8 && abs(u) < .92) paint = ice;
        if (!surface && abs(t) > .68) paint = abs(t) > .79 ? flame : sun;
        vertex(null, paint, u * w, y + (surface ? h : 0), z);
      }
    }
    join(10, samples + 1, 0, surface);
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i <= samples; i++) {
      const [z, w, y, h] = section(i);
      vertex(null, steel, s * w, y, z);
      vertex(null, ink, s * w, y + .003, z);
      vertex(null, flame, s * w, y + h, z);
    }
    join(2, samples + 1, 0, s < 0);
  }
  const deck = finish(single ? '霁雪岭 · 双翘单板' : '霁雪岭 · 雪道双板', material);
  const g = deck.geometry, p = g.attributes.position;
  const shapes = Array.from({ length: 4 }, () => new Float32Array(p.count * 3));
  const waist = single ? .39 : .26;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i), front = z > 0, row = single ? .655 : front ? .757 : .687;
    const distance = smoothstep(abs(z), waist, row);
    shapes[front ? 0 : 1][3*i+1] = .04 * distance;
    const torsion = shapes[front ? 2 : 3];
    torsion[3*i] = -.1 * distance * p.getY(i);
    torsion[3*i+1] = .1 * distance * p.getX(i);
  }
  g.morphTargetsRelative = true;
  g.morphAttributes.position = shapes.map(shape => new T.BufferAttribute(shape, 3));
  deck.updateMorphTargets();
  return deck;
}

function makeBinding(single, material) {
  const parts = tailor(), { shell, oval, cord, finish } = parts;
  let firstStrap;
  const w = single ? .075 : .05;
  shell(null, ink, [[.012, w, .163], [.022, w, .162], [.03, w - .004, .158]], { power: .43 });
  shell(null, steel, [[.029, w - .004, .158], [soleHeight, w - .007, .159], [soleHeight, 0, 0]], { power: .43 });
  if (single) {
    // Heel cup with a split highback, two ratchet straps and their buckles.
    cord(null, blue, [[-.068,.063,-.049],[-.07,.107,-.122],[0,.128,-.16],[.07,.107,-.122],[.068,.063,-.049]], .014);
    for (const s of [-1, 1]) {
      cord(null, ink, [[s*.06,.089,-.119],[s*.047,.2,-.133],[s*.029,.258,-.119],[0,.262,-.121]], .016);
      cord(null, ice, [[s*.063,.075,-.062],[s*.045,.184,-.132],[s*.028,.237,-.12]], .005);
      oval(null, steel, s*.07,.09,-.086,.009,.014,.014);
    }
    firstStrap = parts.count;
    for (const [z, top] of [[.107,.126],[-.027,.183]]) {
      cord(null, ink, [[-.07,.045,z-.045],[-.066,top-.037,z],[0,top,z+.015],[.066,top-.037,z],[.07,.045,z-.045]],.019);
      cord(null, flame, [[-.059,top-.024,z+.018],[0,top+.016,z+.021],[.059,top-.024,z+.018]],.007);
      oval(null, steel,.061,top-.025,z+.012,.017,.013,.022);
    }
  } else {
    for (const s of [-1, 1]) {
      const z = s * .163;
      shell(null, ink, [[.013,.043,.044],[.034,.044,.05],[.059,.043,.035],[.073,.035,.029],[.074,0,0]], { z, n: 12, power: .58 });
      oval(null, flame, 0,.069,z,.037,.011,.027);
      cord(null, steel, [[-.035,.051,z],[-.026,.064,s*.144],[0,.066,s*.14],[.026,.064,s*.144],[.035,.051,z]],.006);
    }
    cord(null, steel, [[-.058,.02,-.15],[-.05,.039,-.091],[.05,.039,-.091],[.058,.02,-.15]], .004);
    oval(null, blue,0,.065,-.198,.029,.012,.046);
  }
  const binding = finish(single ? '单板 · 脚踝绑带和高背' : '双板 · 前后固定器', material);
  if (single) {
    // The free boot clears the open ratchets when skating or on the chair.
    const g = binding.geometry, p = g.attributes.position;
    const loose = new Float32Array(p.count*3);
    for (let i = firstStrap; i < p.count; i++) {
      const x = p.getX(i)+.07, y = p.getY(i)-.045;
      loose[3*i] = -.71*y-x;
      loose[3*i+1] = .8*x-y;
    }
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [new T.BufferAttribute(loose,3)];
    binding.updateMorphTargets();
  }
  return binding;
}

function makePole(material) {
  const { shell, cord, finish } = tailor();
  // The grip, shaft, ferrule and basket share the wrist's pivot.
  shell(null, ink, [[-1.158,0,0],[-1.138,.005,.005],[-1.064,.008,.008],[-1.02,.008,.008]], { n: 8 });
  shell(null, aqua, [[-1.034,.008,.008],[-.83,.008,.008]], { n: 8 });
  shell(null, blue, [[-.83,.008,.008],[-.46,.009,.009]], { n: 8 });
  shell(null, flame, [[-.46,.009,.009],[-.08,.01,.01]], { n: 8 });
  for (const y of [-.822,-.477,-.45,-.386]) {
    shell(null, ice, [[y,.0096,.0096],[y+.015,.0096,.0096]], { n: 8 });
  }
  const ring = [];
  for (let i = 0; i <= 15; i++) ring.push([.047 * sin(2*PI*i/15), -1.08, .047 * cos(2*PI*i/15)]);
  cord(null, ink, ring, .005, 0, 5);
  for (let i = 0; i < 5; i++) cord(null, blue, [[0,-1.075,0], ring[3*i]], .0045, 0, 5);
  shell(null, ink, [[-.108,.011,.011],[-.096,.021,.021],[-.08,.02,.018],[-.066,.016,.016],
    [.054,.018,.019],[.069,.022,.022],[.083,.021,.02],[.088,0,0]], { n: 10 });
  shell(null, sun, [[.068,.022,.023],[.075,.023,.023]], { n: 10 });
  cord(null, ink, [[0,.064,.01],[.042,.058,-.046],[.019,-.018,-.083],[-.034,-.05,-.059],[0,.054,-.006]], .005);
  return finish('雪杖 · 腕带与雪托', material);
}

export function createSnowGear(group) {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .21, side: T.DoubleSide });
  const ski = makeDeck(false, material), board = makeDeck(true, material);
  const alpine = makeBinding(false, material), strap = makeBinding(true, material);
  const pole = makePole(material), skis = [ski, ski.clone()], poles = [pole, pole.clone()];
  const straps = [strap, strap.clone()], clamps = [alpine, alpine.clone()];
  for (let i = 0; i < 2; i++) {
    skis[i].add(clamps[i]);
    clamps[i].position.z = skiMount;
    board.add(straps[i]);
    group.add(skis[i], poles[i]);
  }
  group.add(board);
  function configure(single, front, cabin, released) {
    board.visible = single && !cabin;
    for (let i = 0; i < 2; i++) {
      skis[i].visible = poles[i].visible = !single && !cabin;
      const lead = (i === 0 ? 1 : -1) * front;
      straps[i].position.z = lead * stance;
      straps[i].rotation.y = -front * (PI * .5 - (lead === 1 ? .29 : -.145));
      straps[i].morphTargetInfluences[0] = lead === 1 ? 0 : released;
    }
  }
  function bend(deck, blade) {
    const w = deck.morphTargetInfluences;
    if (!blade) { w.fill(0); return; }
    w[0] = clamp((blade.tipFlex ?? blade.flex ?? 0) / .04, -.36, 1);
    w[1] = clamp((blade.tailFlex ?? blade.flex ?? 0) / .04, -.36, 1);
    w[2] = clamp((blade.tipTwist ?? 0) / .1, -1, 1);
    w[3] = clamp((blade.tailTwist ?? 0) / .1, -1, 1);
  }
  function dispose() {
    for (const part of [board, ski, alpine, strap, pole]) part.geometry.dispose();
    material.dispose();
  }
  return { board, skis, poles, straps, clamps, configure, bend, dispose };
}
