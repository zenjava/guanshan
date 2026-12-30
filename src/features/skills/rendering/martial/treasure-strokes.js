import ziya from '../art/ziya.js';
import yang from '../art/yang.js';
import nezha from '../art/nezha.js';
import lei from '../art/lei.js';
import yun from '../art/yun.js';
import taiyi from '../art/taiyi.js';
import jing from '../art/jing.js';
import wenzhong from '../art/wenzhong.js';
import gongming from '../art/gongming.js';
import qiong from '../art/qiong.js';
import bi from '../art/bi.js';
import longji from '../art/longji.js';
import tuxing from '../art/tuxing.js';
import huang from '../art/huang.js';
import deng from '../art/deng.js';
import palm from '../art/palm.js';
import { goldenPalm } from './golden-palm.js';
import { jadeDragon } from './jade-dragon.js';

// Keep the offline build self-contained. No model, texture, or batch is
// allocated until an ability is used for the first time in this scene.
export const performances=Object.freeze({
  rulai:goldenPalm,xianglong:jadeDragon,palm,
  ziya,yang,nezha,lei,yun,taiyi,jing,wenzhong,gongming,qiong,bi,longji,tuxing,huang,deng
});
