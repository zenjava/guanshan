import {bambooPortrait} from '../rendering/bamboo-portrait.js';
import { findSite } from '../../tour/application/tour-places.js';
import { samples } from '../domain/catalogue.js';
import {galleryPanel} from '../ui/gallery-panel.js';
import { plantCamera } from '../rendering/camera.js';
import { understoryViews } from '../domain/understory-views.js';
import { fujianGroups } from '../../../world/flora/domain/fujian-species.js';

// These are views of plants rooted in the village. Returning to any view
// recomputes the lens from the same sample, including on a second visit.
const entries = [
  ['peach', '桃花', '桃花岛', '从花心细看金黄的花药，再沿着花枝，找一找还没张开的花苞。'],
  ['sakura', '樱花', '樱花大道', '花瓣顶端有一道浅浅的缺口。转到侧面，细长的花梗就露出来了。'],
  ['canola', '油菜花', '溪畔梯田', '四片花瓣排成十字。顺着田埂望远，花穗连成一道道金色的弧线。'],
  ['lily', '睡莲', '青潭栈桥', '粉色花瓣在水面层层展开，留意浮叶边缘随波起落的倒影。'],
  ['bamboo', '毛竹', '竹海小径', '沿石径抬头看，竹节一圈圈向上，风从细长的竹叶间穿过。'],
  ['tea', '铁观音', '田边茶垄', '茶垄顶端的新梢颜色浅，向下看，老叶更厚，背光处能看见叶脉。'],
  ['osmanthus', '桂花', '番仔楼旁', '小朵金桂藏在叶柄与枝条之间，绕到枝头外侧看得更清楚。'],
  ['persimmon', '柿树', '楼后坡地', '果实把细枝压出一点弧度。沿着果梗往下，能找到贴着柿肩的萼片。'],
  ['camellia', '山茶', '前埕两侧', '叶面迎光时泛起柔和的亮色，转动视角，留意中脉两侧的起伏。'],
  ['pine', '松树', '门前山坡', '松针沿着枝梢向外散开，粗糙的树皮下，细枝和针尖各自迎风。'],
  ['fir', '杉木', '屋后林地', '看侧枝怎样沿树干一层层舒展，枝梢上细长的叶片交错排列。'],
  ['shade', '阔叶树', '古厝四周', '从树干抬眼往上，枝条逐级变细，叶片在枝梢交叠着接住阳光。'],
  ['ivy', '垂藤', '前埕石墙', '藤蔓从石墙上垂下，叶片错落铺开，边缘的细齿在逆光处最清楚。'],
  ['fern_02', '蕨丛', '林下', '沿着弯曲的叶轴看，羽片向两侧铺开，到了末端渐渐变小。'],
  ['shrub_02', '灌木', '林缘', '叶片挤在枝尖，近看枝叶间的空隙，再拉远看整丛灌木的轮廓。'],
  ['shrub_03', '矮灌丛', '坡脚', '低矮的叶簇在地面上铺开，叶面有深浅不同的脉纹。'],
  ['grass_medium_02', '野草', '草坡', '草叶从根部向四周散开，风过时，叶尖比根部摆动得更明显。'],
].map(([key, title, place, note]) => ({ key, title, place, note }));
for(const {place,species} of fujianGroups){
  for(const {id:key,name:title,note} of species)entries.push({key,title,place,note});
}

const wide = {
  tea: {eye:[-15.4,-5.36,29.6],target:[-14.62,-8.15,34.62],fov:50},
  ivy: {eye:[3.75,.51,18.73],target:[2,-1.12,13],fov:48},
  pine: {eye:[-.94,3.34,32.4],target:[-4.5,-.48,20.89],fov:56},
};
const lens = (eye,target,fov) => ({eye,target,fov});
const pullBack = ({eye,target},factor,fov) =>
  lens(target.map((q,i)=>q+(eye[i]-q)*factor),target,fov);

function sampleLenses(key, sample) {
  if (!sample) return [];
  if (sample.views) return sample.views;
  const {x,y,z,h,detail} = sample;
  const relative = (u,v,w) => [x+h*u,y+h*v,z+h*w];
  const tall = ['fir','shade','persimmon','osmanthus','camellia'].includes(key);
  const far = tall
    ? lens(relative(.43,.92,1.48),relative(0,.54,0),48)
    : lens(relative(.42,1.64,1.98),relative(0,.42,0),53);
  let close;
  if (sample.eye&&detail) {
    // 11 cm horizontal field for the 8–10 mm flowers. The village lens
    // already widens vertically on narrow screens to protect the subject.
    const ratio=Math.max(1.02,innerWidth/innerHeight);
    const fov=key==='osmanthus'?2*Math.atan(.055/(.156*ratio))*180/Math.PI:30;
    close=lens(sample.eye,detail,fov);
  } else if (detail) {
    const [X,Y,Z] = detail;
    const radius = Math.hypot(X-x,Z-z);
    const d = key==='persimmon'?.47:key==='osmanthus'?.32:.45;
    const u = radius>.001?(X-x)/radius:0, w = radius>.001?(Z-z)/radius:1;
    close = lens([X+d*u,Y+d*.29,Z+d*w],detail,35);
  } else if (key==='fir') {
    close = lens(relative(.084,.56,.39),relative(.04,.5,.12),38);
  } else if (key==='shade') {
    close = lens(relative(.22,.72,.52),relative(.071,.66,.18),36);
  } else {
    close = lens(relative(.23,1.02,.90),relative(.02,.55,.07),41);
  }
  if(tall){
    const pull=sample.pull||2;
    const fov=Math.min(64,43*Math.max(1,1.7/pull));
    return [close,pullBack(close,pull,fov),far];
  }
  return [close,far];
}
function frames(key,scene) {
  const site = findSite(key);
  if (!site?.eye) return sampleLenses(key,samples[key]);
  if (key==='peach'||key==='sakura') {
    const blossom = findSite(key+'-flower');
    if (blossom?.eye && site.aerial) return [blossom,site,site.aerial];
  }
  if (key==='canola'&&samples.canola?.eye&&samples.canola?.detail&&site.aerial) {
    const {eye,detail,fov}=samples.canola;
    return [lens(eye,detail,fov||29),site,site.aerial];
  }
  if (key==='lily') {
    const {eye,target} = site;
    const overview = target.map((q,i) => q+(eye[i]-q)*(i===1?6.3:9));
    return [site,pullBack(site,2.72,49),lens(overview,target,56)];
  }
  if(key==='bamboo'&&scene)return [bambooPortrait(scene,site,lens),site,site.aerial].filter(Boolean);
  const fov = {tea:40,canola:27}[key];
  const close = fov?lens(site.eye,site.target,fov):site;
  if(wide[key])return [close,pullBack(close,key==='ivy'?2:1.62,46),wide[key]];
  return [close,site.aerial||wide[key]].filter(Boolean);
}

export function createGallery({focus,remember,reset,dolly,read,scene}) {
  let selected,views,saved,available;
  const camera=plantCamera(focus,dolly,read);
  const undergrowth=understoryViews(scene);
  const panel=galleryPanel({select,frame,step,close,cancel:()=>camera.cancel()});
  const setHash = hash => {
    if (location.hash!==hash) history.replaceState(null,'',location.pathname+location.search+hash);
  };
  function frame(index,transition=true){
    camera.frame(views[index],transition,panel.veil);
    panel.frameControls(index,views.length);
  }
  function select(key) {
    panel.drawer();
    const index=Math.max(0,available.findIndex(p=>p.key===key||p.key.replaceAll('_','-')===key));
    selected=available[index];
    const sample=samples[selected.key];
    if(sample?.portrait){
      Object.assign(sample,sample.portrait());
      delete sample.portrait;
    }
    const patch=undergrowth(selected.key);
    views=patch?.views||frames(selected.key,scene);
    panel.describe(selected,index,available.length,patch);
    frame(0,false);
    setHash('#plant-'+selected.key.replaceAll('_','-'));
  }
  function step(direction) {
    const i=available.indexOf(selected);
    select(available[(i+direction+available.length)%available.length].key);
  }
  function open(id='peach',oldHash=location.hash) {
    if (!selected) {
      available=entries.filter(p=>frames(p.key).length);
      if(!available.length)return false;
      panel.begin(available);
      saved=remember(/^#(?:plants|plant-.*)$/.test(oldHash)?'':oldHash);
      panel.enter();
    }
    select(id);
    panel.focus();
    return true;
  }
  function close(restore=true) {
    if(!selected)return;
    panel.leave();
    camera.cancel();
    selected=null;
    const back=saved;
    saved=null;
    if (restore) {
      if (back) back();
      else {setHash('');reset()}
    }
    panel.restoreFocus(restore);
  }
  return {open,close,zoom:camera.zoom,update:camera.update,key:panel.key,
    get blocked(){return !!selected&&panel.blocked},
    get active(){return !!selected},get id(){return selected?.key||null}};
}
