import { ivoryBlade } from '../../../characters/rendering/human/attire.js';
import { sculpt } from '../equipment-models.js';
import dao from './dao.js';
import qiang from './qiang.js';
import jian from './jian.js';
import ji from './ji.js';
import fu from './fu.js';
import yue from './yue.js';
import gou from './gou.js';
import cha from './cha.js';
import bian from './bian.js';
import mace from './mace.js';
import chui from './chui.js';
import zhua from './zhua.js';
import tang from './tang.js';
import gun from './gun.js';
import shuo from './shuo.js';
import bang from './bang.js';
import guai from './guai.js';
import liuxing from './liuxing.js';
import jingubang from './jingubang.js';
import mjolnir from './mjolnir.js';
import erlang from './erlang.js';

// Keep only models actually handled by this visitor. The stand borrows the
// same geometry and materials as the grip, never a baked screenshot.
const makers = { dao, qiang, jian, ji, fu, yue, gou, cha, bian, mace, chui, zhua, tang, gun, shuo, bang, guai, liuxing, jingubang, mjolnir, erlang };
export function racks() {
  const mounted = new Map();
  return {
    get(id, avatar) {
      if (!Object.hasOwn(makers, id)) return null;
      // White-scabbard variant has the same socket, +Z axis and reach.
      // This is still the jian slot, with the original stats and cooldown.
      const curved = id === 'jian' && avatar === 'zoro';
      const key = curved ? 'ivory' : id;
      if (!mounted.has(key)) mounted.set(key, curved ? ivoryBlade() : makers[id](sculpt()));
      return mounted.get(key);
    },
    dispose() {
      for (const model of mounted.values()) {
        model.removeFromParent();
        model.traverse(o => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); });
      }
      mounted.clear();
    },
  };
}
