import * as T from 'three';
import { makeAnimal } from '../../hunting/rendering/wildlife-mesh.js';
import { attachCharacter } from './character-models.js';
import { sculpt } from './character-sculpt.js';
import { attachYangJian } from './yang-jian.js';

const primateMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: .68, metalness: .16 });

function primate(strong) {
  const root = new T.Group(), body = new T.Group();
  root.add(body);
  const author = sculpt({primate: true});
  const { egg, plate, tube } = author;
  const fur = strong ? 0x333132 : 0x87452c;
  const back = strong ? 0x777474 : 0xa66240;
  const face = strong ? 0x51433b : 0xcf9271;
  const belly = strong ? 0x575052 : 0xbd7753;
  const y = strong ? .92 : .57;
  const h = strong ? 1.18 : .93;
  egg('body', fur, [0, y, -.12], [strong ? .34 : .208, .36, .44]);
  egg('body', back, [0, y + .12, -.27], [strong ? .31 : .16, .245, .27]);
  egg('body', belly, [0, y + .074, .087], [strong ? .255 : .14, .25, .23]);
  egg('head', fur, [0, .036, 0], [strong ? .205 : .153, strong ? .202 : .147, .144]);
  egg('head', face, [0, -.016, .104], [strong ? .143 : .113, .11, .076]);
  egg('head', face, [0, -.052, .162], [.09, .06, .049]);
  egg('head', 0x2e2522, [0, -.023, .201], [.041, .017, .016]);
  tube('head', 0x3e2e27, [[-.046, -.067, .197], [0, -.075, .208], [.046, -.067, .197]], .0045, 7);
  for (const s of [-1, 1]) {
    egg('head', face, [s * (strong ? .184 : .14), .04, .004], [strong ? .034 : .054, strong ? .048 : .069, .031]);
    egg('head', 0xe6c292, [s * .052, .036, .148], [.025, .012, .014]);
    egg('head', 0x251c1b, [s * .052, .036, .16], [.010, .01, .007]);
    plate('head', fur, [s * .064, .063, .139], [.06, .018, .033], [0, 0, s * .19]);
    const arm = 'arm' + s, leg = 'leg' + s;
    const armY = strong ? 1.09 : .58, legY = strong ? .68 : .43;
    egg(arm, fur, [0, -armY * .23, .045], [strong ? .136 : .06, armY * .32, strong ? .141 : .066]);
    egg(arm, fur, [0, -armY * .64, .006], [strong ? .127 : .049, armY * .34, strong ? .119 : .057]);
    egg(arm, face, [0, -armY + .049, .056], [strong ? .119 : .056, .054, strong ? .116 : .066]);
    egg(leg, fur, [0, -legY * .32, .009], [strong ? .125 : .077, legY * .49, strong ? .141 : .085]);
    egg(leg, fur, [0, -legY * .75, -.022], [strong ? .083 : .049, legY * .24, strong ? .091 : .055]);
    egg(leg, face, [0, -legY + .034, .066], [strong ? .089 : .058, .043, strong ? .119 : .079]);
  }
  if (!strong) tube('tail', fur, [[0, 0, 0], [.02, -.048, -.19], [.07, .035, -.40],
    [.10, .19, -.54], [.06, .34, -.60], [-.01, .39, -.55]], .037);
  const pieces = author.finish(), meshes = {};
  for (const [part, geometry] of Object.entries(pieces)) {
    const mesh = new T.Mesh(geometry, primateMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    body.add(mesh);
    meshes[part] = mesh;
  }
  meshes.head.position.set(0, h, strong ? .235 : .183);
  meshes.tail?.position.set(0, y, -.48);
  for (const s of [-1, 1]) {
    meshes['arm' + s].position.set(s * (strong ? .287 : .151), strong ? 1.09 : .58, .18);
    meshes['leg' + s].position.set(s * (strong ? .19 : .128), strong ? .68 : .43, -.33);
  }
  return {
    root, stride: strong ? 1.10 : .73,
    pose(t, phase, speed) {
      const move = Math.min(1, speed / 1.3);
      body.position.y = .018 * Math.cos(phase * 2) * move;
      meshes.head.rotation.y = .1 * Math.sin(t * 1.5);
      if (meshes.tail) meshes.tail.rotation.y = .32 * Math.sin(t * 4.5);
      for (const s of [-1, 1]) {
        const gait = s * Math.sin(phase) * move;
        meshes['arm' + s].rotation.x = gait * .48;
        meshes['leg' + s].rotation.x = -gait * .60;
      }
    },
  };
}

function animalModel(id) {
  if (id === 'monkey' || id === 'gorilla') return primate(id === 'gorilla');
  const animal = makeAnimal(id);
  animal.root.rotation.y = -Math.PI / 2;
  if (id === 'giraffe') animal.root.scale.setScalar(.52);
  return animal;
}

export function characterAppearance(rig) {
  const suits = new Map(), animals = new Map();
  const bodyLayer = rig.mesh.layers.mask;
  let selected = 'default', shape = '', first = false, unarmed = true, swordDrawn = false, casting = false, current, distance = 0, time = 0;
  function refresh() {
    rig.mesh.layers.mask = selected === 'default' ? bodyLayer : 0;
    for (const [id, setVisible] of suits) setVisible(id === selected && !shape, first, unarmed, casting, swordDrawn);
    if (current) current.root.visible = !first;
  }
  return {
    select(id) {
      selected = id;
      if (id !== 'default' && !suits.has(id)) {
        suits.set(id, id === 'yang' ? attachYangJian(rig) : attachCharacter(id, rig));
      }
      refresh();
    },
    transform(id) {
      shape = id;
      if (current) current.root.visible = false;
      if (id && !animals.has(id)) {
        const animal = animalModel(id);
        animal.root.name = id + ' · 七十二变';
        rig.mesh.add(animal.root);
        animals.set(id, animal);
      }
      current = animals.get(id);
      distance = 0;
      current?.pose(0, 0, 0, 0, 0);
      refresh();
    },
    view(isFirst) {
      first = isFirst;
      refresh();
    },
    cast(on) {
      casting = on;
      refresh();
    },
    pose(dt, speed, kind, formId) {
      const empty = !kind || kind === 'none';
      const drawn = formId === 'jian';
      if (empty !== unarmed || drawn !== swordDrawn) {
        swordDrawn = drawn;
        unarmed = empty;
        refresh();
      }
      if (current) {
        time += dt;
        distance += speed * dt;
        const scale = current.root.scale.x;
        current.pose(time, distance / (current.stride * scale) * 2 * Math.PI, speed / scale, .3, 0);
        for (const limb of rig.limbs) limb.shadow.visible = false;
      }
    },
  };
}
