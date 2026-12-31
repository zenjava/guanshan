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
    get(id) {
      if (!Object.hasOwn(makers, id)) return null;
      if (!mounted.has(id)) mounted.set(id, makers[id](sculpt()));
      return mounted.get(id);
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
