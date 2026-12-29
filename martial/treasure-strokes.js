import ziya from '../skills/art/ziya.js';
import yang from '../skills/art/yang.js';
import nezha from '../skills/art/nezha.js';
import lei from '../skills/art/lei.js';
import yun from '../skills/art/yun.js';
import taiyi from '../skills/art/taiyi.js';
import jing from '../skills/art/jing.js';
import wenzhong from '../skills/art/wenzhong.js';
import gongming from '../skills/art/gongming.js';
import qiong from '../skills/art/qiong.js';
import bi from '../skills/art/bi.js';
import longji from '../skills/art/longji.js';
import tuxing from '../skills/art/tuxing.js';
import huang from '../skills/art/huang.js';
import deng from '../skills/art/deng.js';
import palm from '../skills/art/palm.js';
import { goldenPalm } from './golden-palm.js';
import { jadeDragon } from './jade-dragon.js';

// Keep the offline build self-contained. No model, texture, or batch is
// allocated until an ability is used for the first time in this scene.
export const performances=Object.freeze({
  rulai:goldenPalm,xianglong:jadeDragon,palm,
  ziya,yang,nezha,lei,yun,taiyi,jing,wenzhong,gongming,qiong,bi,longji,tuxing,huang,deng
});
