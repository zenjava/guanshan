import { marineForms } from '../domain/marine-forms.js';
import { marineForm } from './marine-form.js';
import { playerHuman } from './human/player.js';
import { Box3, MathUtils } from 'three';
import { strideScale } from '../../hunting/domain/wildlife-gait.js';
import { gameSpecies } from '../../hunting/domain/wildlife-range.js';
import { makeAnimal } from '../../hunting/rendering/wildlife-mesh.js';
import { swallowForm } from './swallow-form.js';
import { attachCharacter } from './character-models.js';
import { attachYangJian } from './yang-jian.js';

function animalModel(id) {
  if (Object.hasOwn(marineForms, id)) return marineForm(id);
  const animal = id === 'swallow' ? swallowForm() : makeAnimal(id);
  animal.pose(0, 0, 0, 0, 0, 0, 0);
  const bounds = new Box3().setFromObject(animal.root, id === 'swallow');
  const length = bounds.max.x - bounds.min.x, height = bounds.max.y - bounds.min.y;
  // Keep the smallest silhouettes legible and the giants within a third-person camera boom.
  const scale = Math.min(5, 2.5 / height, 3.65 / length, Math.max(1, .52 / height));
  if (id === 'swallow') {
    // Include its real wingspan in the portrait without scaling the bird by
    // the padded morph-target bounds used for frustum culling.
    for (const t of [.02, .08, .13]) {
      animal.pose(t, 0, 1);
      bounds.expandByObject(animal.root, true);
    }
    animal.pose(0, 0, 0);
  }
  animal.root.scale.setScalar(scale);
  animal.root.rotation.y = -Math.PI / 2;
  animal.portrait = {
    center: scale * (bounds.min.x + bounds.max.x) / 2,
    height: scale * (bounds.max.y + bounds.min.y) / 2,
    halfHeight: scale * (bounds.max.y - bounds.min.y) / 2,
    radius: scale * Math.hypot((bounds.max.x - bounds.min.x) / 2, Math.max(-bounds.min.z, bounds.max.z)),
  };
  return animal;
}

export function characterAppearance(rig, detailed = false) {
  const human = detailed ? playerHuman(rig) : null;
  let loaded = false;
  const suits = new Map(), animals = new Map();
  const bodyLayer = rig.mesh.layers.mask;
  let selected = 'default', shape = '', first = false, unarmed = true, swordDrawn = false, casting = false, current, phase = 0, time = 0;
  function refresh() {
    loaded = !!human?.loaded;
    const dressed = human?.select(shape ? '' : selected, first, casting, swordDrawn);
    rig.mesh.layers.mask = !dressed && selected === 'default' ? bodyLayer : 0;
    for (const [id, setVisible] of suits) setVisible(id === selected && !shape, first, unarmed, casting, swordDrawn, dressed);
    if (current) current.root.visible = !first;
  }
  refresh();
  return {
    get humanStatus() { return human?.status; },
    get marine() { return current?.marine; },
    get portrait() { return current?.portrait; },
    stormGlow(power) { suits.get('thor')?.stormGlow(power); human?.glow(power); },
    inspect(on) { human?.inspect(on); },
    sync(dt, wind, speed, run, cycle, pose) {
      if (!human) return;
      if (loaded !== human.loaded) refresh();
      human.update(dt, wind, speed, run, cycle, pose);
    },
    select(id) {
      selected = id;
      if (id !== 'default' && !suits.has(id)) {
        suits.set(id, id === 'yang' ? attachYangJian(rig) : attachCharacter(id, rig));
      }
      refresh();
    },
    transform(id) {
      shape = id;
      current?.root.removeFromParent();
      if (id && !animals.has(id)) {
        const animal = animalModel(id);
        animal.root.name = id + ' · 七十二变';
        animals.set(id, animal);
      }
      current = animals.get(id);
      time = phase = 0;
      if (current) {
        rig.mesh.add(current.root);
        current.pose(0, 0, 0, 0, 0, 0, 0);
      }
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
    pose(dt, speed, kind, formId, flying = false, swimming = false) {
      const empty = !kind || kind === 'none';
      const drawn = formId === 'jian';
      if (empty !== unarmed || drawn !== swordDrawn) {
        swordDrawn = drawn;
        unarmed = empty;
        refresh();
      }
      if (current) {
        time += dt;
        for (const limb of rig.limbs) limb.shadow.visible = false;
        if (current.marine) {
          const { beat, speed:cruise } = current.marine;
          phase = (phase + dt * beat * (.54 + 1.06 * Math.min(1, Math.abs(speed)/cruise))) % 1;
          current.pose(time, phase, speed, swimming);
          return;
        }
        const localSpeed = flying && shape === 'swallow' ? 1 : speed / current.root.scale.x;
        const traits = gameSpecies[shape] ?? (shape === 'tiger' ? gameSpecies.leopard : null);
        const stretch = traits ? strideScale(traits, localSpeed) : 1;
        phase = (phase + localSpeed * dt * 2 * Math.PI / (current.stride * stretch)) % (2 * Math.PI);
        const activity = MathUtils.smoothstep(localSpeed, .03, traits?.walk ?? 1);
        const alert = .16 + .55 * MathUtils.smoothstep(localSpeed, traits?.walk ?? 1, traits?.run ?? 3.5);
        const forage = traits && (traits.hoof || ['pig','hare','badger','ringneck','quail'].includes(shape))
          ? (1-activity)*MathUtils.smoothstep(time,.8,2)*MathUtils.smoothstep(Math.sin(.69*time),.24,.91) : 0;
        current.pose(time, phase, localSpeed, alert, forage, 0, 0);
      }
    },
  };
}
