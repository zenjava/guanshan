import {createGallery} from './flora/gallery.js';
import {startup} from './startup.js';
import * as T from 'three';
import { weather,air,climate } from './weather.js';
import {createRigidWorld} from './rigid.js';
import {createWalker} from './walker.js';
import {wayfinder} from './atlas/navigation.js';
import {makeAtlas} from './atlas/index.js';
import {sampleLand} from './atlas/ranges.js';
import {mapGround} from './map-ground.js';
import {tourGuide} from './guide.js';
import {bindChickEntrance} from './chick/src/village.js';
import {createHeritageHosts} from './heritage-hosts.js';
import {createEquipment} from './equipment.js';
import {updateDoors,gateState} from './heritage-doors.js';
import {createArena} from './arena.js';
import {createBattleSkills} from './battle-skills.js';
import {directMatch} from './arena-layouts.js';
import {lakeWorld,isLakeRoute} from './lake-world.js';
import {createRaft,isRaftRoute} from './rafting/index.js';
import {isLake} from './watershed.js';
import {createBasketball} from './basketball.js';
import {createFireworks} from './fireworks.js';
import {stormDanger} from './storm-danger.js';
import {courtLayout,courtToWorld,worldToCourt} from './court-layout.js';
import {lootUi} from './loot-ui.js';
import {plantHeritage} from './heritage-garden.js';
import {updateCanola} from './canola.js';
import {createOrchards} from './spring-orchards.js';
import {createBamboo} from './spring-bamboo.js';
import {findSite} from './tour-places.js';
import {orientStars} from './night-ephemeris.js';
import {createWildlife} from './wildlife.js';
import {inRange,outposts} from './wildlife-range.js';
import {cameraHandoff} from './camera-handoff.js';
import {swordFlight} from './sword.js';
import {createRides,rideIds} from './rides.js';
import {createSkyJourney} from './sky-journey.js';
import {createSnowWorld} from './snow-world.js';
import {createDrift} from './drift/index.js';
import {snowTarget} from './snow-lookout.js';
import {createRaceWorld} from './race/index.js';
import {dropMap} from './cartography.js';
import {inspector} from './focus.js';
import { atmosphere } from './atmosphere.js';
import {shadowRegion} from './shadow-region.js';
import {rideShadow} from './ride-shadow.js';
import {arenaRidge} from './arena-ridge.js';
import {arenaPacing} from './arena-pacing.js';
import {arenaCover} from './arena-cover.js';
import { scene, V, textures, flush, pi, tau } from './model.js';
import {mountFanzai} from './fanzai.js';
import { views, album } from './photos.js';
import {photoRegister} from './photo-register.js';
import {soundWorld} from './soundscape.js';
import { creek,birds, garden, animate, walkingPose, stages, ground, walkLane, stairPoint, sampleGround } from './land.js';
const $ = (s) => document.querySelector(s),
  canvas = $('canvas'),
  dialog = $('dialog'),
  modes = [...document.querySelectorAll('nav button')];
const camera = new T.PerspectiveCamera(39, 1, 0.055, 7200),
  clamp = T.MathUtils.clamp;
const handoff=cameraHandoff(camera);
const lens=inspector(camera,canvas,(u,v)=>render.pick(u,v));
let gallery,guide,equipment,wildlife,plantTick,loot,duel,hosts,drawShadows,drawArena,drawRide,basketball,starOrigin,starReturn;
let fireworks,danger,rides,journey,snow,battleSkills,water,atlas,journeys;
const rideRoute=id=>id==='rides'||id==='dragon-hunt'||id==='dragon-arena'||rideIds.includes(id);
let race;
let rafting;
let drift;
const gated=()=>drift?.active||rafting?.active||race?.active||journeys?.active||water?.active||snow?.active||journey?.active||duel?.active||basketball?.active||danger?.active||picker?.active||dialog.open||!$('#light').hidden;
function clearPanels(){
  guide?.reset();equipment.cancel();handoff.cancel();keys.clear();fingers.clear();
  if(!$('#climate').hidden)$('#shutWeather').click();
  if(!$('#sound-panel').hidden)$('#sound-close').click();
  if(nearCourt)showCourt(false);
}
function transport(id='rides',origin){
  if(gated())return;
  const cancel=id==='rides'&&!rides.active
    ? origin||rememberView(rideRoute(location.hash.slice(1))?'':location.hash)
    : null;
  clearPanels();
  if(!rides.active)enterWalk();
  const dragonRoute=id==='dragon-arena'||id==='dragon-hunt';
  const started=id==='rides'?rides.open(undefined,cancel):rides.start(dragonRoute?'dragon':id);
  if(started&&id==='dragon-arena')duel.start(8,null,rides.suspend());
  else if(started&&id==='dragon-hunt')rides.activity('hunt');
  if(!started)cancel?.();
  return started;
}
function ascend(dragon=false){
  if(gated())return false;
  clearPanels();
  if(!dragon&&!flight.active){enterWalk();flight.start()}
  return journey.start(dragon);
}
let spring;
function landscapes(dt){
  spring.orchards.update(dt,elapsed);
  spring.bamboo.update(dt,elapsed);
  updateCanola(camera,!duel?.active&&!basketball?.active);
}
async function gardenViews(lily,step){
  const config={scene,camera,terrain,air};
  const orchards=createOrchards(config);
  await step('orchards',.902);
  const bamboo=createBamboo(config);
  await step('bamboo',.92,'正在安置村民与动物');
  const field={id:'canola',eye:[-15.68,-7.04,36.06],target:[-14.71,-7.45,37.62],fov:38,
    entry:[-15.65,-8.6,35.8],heading:.56,aerial:{eye:[-18,14,28],target:[-4,-3,83],fov:43}};
  for(const h of [field,lily,...orchards.places,...bamboo.places]){
    const site=findSite(h.id);
    Object.assign(site,{arrival:h.entry,orientation:h.heading,aerial:h.aerial});
    if(h.macro){
      for(const key of ['eye','target','fov']){
        Object.defineProperty(site,key,{enumerable:true,configurable:true,get:()=>h.macro()[key]});
      }
    }else Object.assign(site,{eye:h.eye,target:h.target,fov:h.fov});
  }
  return {orchards,bamboo};
}
function watchSky(dir){
  const moon=climate.state.moon;
  if(dir==='moon'&&(!moon||moon.alt<2)){
    notice('月亮尚在地平线下，已回到晴夜 21:00');
    $('#watchStars').click();
  }
  if(dir!=='stars'&&fireworks?.active)showFireworks(false);
  const direction=climate.state.moon;
  const framing=dir==='moon'||dir==='galaxy';
  if(framing){
    const d=V(direction.x,direction.y,direction.z);
    if(dir==='galaxy'){
      const spin=new T.Matrix3();
      orientStars(spin,direction);
      d.set(.15084,-.97886,-.13818).normalize().applyMatrix3(spin.transpose());
    }
    azimuth=Math.atan2(d.x,d.z)+pi;
    tilt=-Math.asin(clamp(d.y,-1,1))+(dir==='galaxy'?.21:0);
    const fov=dir==='moon'?3.3:63;
    zoom=Math.tan(fov*pi/360)/(Math.tan(39.2*pi/360)*Math.max(1,1.37/camera.aspect));
    lens.activate(V(0,dir==='moon'?57:34,0));
  }else{
    const bearing=direction?.alt>0?Math.atan2(direction.x,direction.z):-.85;
    azimuth=bearing+pi-(camera.aspect<1?.11:.30);
    tilt=-.441;
    zoom=1.78;
    lens.activate(V(0,20.15,0));
  }
  distance=19;
  $('#stargaze-mode').value=dir;
  $('.tip span').textContent=dir==='moon'?(innerWidth<720?'月面近观 · 双指缩放':'月面近观 · 滚轮调焦'):dir==='galaxy'?'银河星野 · 拖动寻星':'拖动环顾 · 在天气面板推移时刻';
  pose();
}
function showFireworks(on){
  document.querySelector('main').classList.toggle('night-show',on);
  if(!on){
    fireworks?.stop();
    audioWorld?.stopFireworks();
  }else{
    camera.updateMatrixWorld();
    fireworks??=createFireworks({scene,camera,onSound:audioWorld.firework,air,ground});
    fireworks.start($('#firework-mode').value);
  }
  $('#fireworks').setAttribute('aria-pressed',String(on));
  $('#fireworks span').textContent=on?'停止燃放':'燃放烟花';
}
let renderer,audioWorld, changeSky,walker,simulateWorld,sun,shadowTime=-1,terrain,picker,flight,
  render,
  mode = 0,
  azimuth,
  tilt,
  distance,
  zoom,
  along,
  manual = 0,
  auto = false,
  elapsed = 0,
  previous = 0;
const keys = new Set(),
  fingers = new Map(),
  corners = [];
// A closed centreline keeps the visitor within both covered galleries.
for (let i = 0; i < 4; i++)
  for (let v of [6.45, 3.8, 0, -3.8, -6.45])
    corners.push(V(v, 0, 7.23).applyAxisAngle(V(0, 1, 0), (-i * pi) / 2));
const route = new T.CatmullRomCurve3(corners, true);
route.arcLengthDivisions = 1200;
const length = route.getLength();
let match = -1;
const stops = [...document.querySelectorAll('#stops button')];
const finish = stages.at(-1);
let activeStop = -1;
function leg(i) {
  lens.clear();
  run(false);
  along = stages[i];
  azimuth = tilt = 0;
  zoom = 1;
  keys.clear();
  manual = 0;
}
stops.forEach((b, i) => (b.onclick = () => leg(i)));
function markStage() {
  const i = stages.reduce((k, s, j) => (along >= s - 0.02 ? j : k), 0);
  if (i === activeStop) return;
  activeStop = i;
  stops.forEach((b, j) => b.setAttribute('aria-current', i === j));
  $('.tip span').textContent =
    (i === 5 ? '左巷为推估 · ' : i === 4 ? '楼后通道为推估 · ' : '拖动环顾 · ') + '按住 ↑ ↓ 行走';
}
const showPhoto = album(selectPhoto, () => setMode(0));
const registration=photoRegister({camera,openAlbum:selectPhoto,returnToOrbit:()=>setMode(0)});
function selectPhoto(i) {
  if (duel?.active) return;
  setMode(0);
  match = i;
  azimuth = tilt = 0;
  showPhoto(i);
  registration.availability();
  modes[0].setAttribute('aria-pressed', 'false');
  $('#auto').hidden = true;
  $('.tip span').textContent = '拖动环顾 · 点击照片放大 · R 复位';
}
function reset() {
  if (duel?.active) return;
  if(mode===5){if(flight?.active)flight.stop();walker.reset();}
  else if (match >= 0) selectPhoto(match);
  else if (mode === 4) leg(Math.max(0, activeStop));
  else setMode(mode);
}
function inside() {
  return mode === 1 || mode === 2 || mode === 4;
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt((w < 750 ? 1300000 : 3150000) / (w * h))));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if(snow?.active)snow.resize();
  if(drift?.active)drift.resize();
  if(race?.active)race.resize();
  if(basketball?.active)basketball.invalidate();
  // Changing the drawing buffer clears its last frame. Redraw just that
  // frame while the paused simulation and its animation loop are stopped.
  if (duel?.paused) {
    camera.updateProjectionMatrix();
    render();
  }
}
function run(on) {
  auto = on && match < 0 && mode!==5;
  on = auto;
  if (on && mode === 4 && along >= finish - 0.01) along = 0;
  const title = on ? '暂停漫游' : mode === 4 ? '自动步行' : inside() ? '沿廊漫游' : '自动环绕';
  $('#auto').title = $('#auto span').textContent = title;
  $('#auto').setAttribute('aria-pressed', String(on));
  $('#auto path').setAttribute('d', on ? 'M8 5V19M16 5V19' : 'M7 4L20 12L7 20Z');
}
function setMode(id, detail = false) {
  if(drift?.active)return;
  if(rafting?.active)return;
  if(race?.active)return;
  if(journeys?.active||danger?.active||journey?.active||snow?.active||water?.active)return;
  if(rides?.active)rides.stop();
  if (duel?.active || basketball?.active) return;
  if(nearCourt)showCourt(false);
  if(starReturn){starReturn=null;air.uStargazing.value=0;$('#stars-back').hidden=true;showFireworks(false)}
  registration.close();
  handoff.cancel();
  clearTimeout(jumpTimer);$('#jump-note').hidden=true;
  equipment?.cancel();
  guide?.reset();
  birds?.watchSwallow?.(false);birds?.watch?.(false);
  if(flight?.active)flight.stop();
  picker?.close();
  match = -1;
  showPhoto(-1);
  $('#auto').hidden = false;
  mode = id;
  if(mode!==5&&byLake){
    byLake=false;
    $('#lake-open').lastChild.textContent='青潭';
  }
  lens.clear();
  camera.near=.055;
  camera.up.set(0,1,0);
  if(camera.view?.enabled)camera.clearViewOffset();
  walker.setActive(mode===5);
  document.body.classList.toggle('on-foot',mode===5);
  $('#fly').hidden=false;
  renderer.shadowMap.needsUpdate=true;
  $('#pins').hidden=mode===5;
  run(false);
  manual = 0;
  keys.clear();
  zoom = 1;
  modes.forEach((m, i) => m.setAttribute('aria-pressed', String(i === mode)));
  if(mode===5){
    $('#auto').hidden=$('#stops').hidden=$('#walk').hidden=true;
    $('.tip span').textContent=innerWidth<760?'摇杆行走 · 拖动转向':'WASD 移动 · 空格跑步 · K 跳跃';
    return;
  }
  azimuth = inside() ? (detail ? pi / 2 : 0.105) : mode === 0 ? -.417 : -.55;
  tilt = match >= 0 || inside() ? (detail ? 0.658 : 0.056) : mode === 0 ? .154 : .91;
  distance = mode === 3 ? 64 : 36.2;
  along = detail ? 6.45 : mode === 2 ? 3.72 : 1.18;
  $('#stops').hidden = mode !== 4;
  activeStop = -1;
  if (mode === 4) leg(2);
  $('#walk').hidden = !inside();
  $('.tip span').textContent = inside()
    ? mode === 4
      ? '拖动环顾 · 按住 ↑ ↓ 上下石阶'
      : '拖动环顾 · 按住 ↑ ↓ 沿廊行走'
    : '拖动旋转 · 指向缩放 · 双击聚焦';
}
const exhibits = [
  [
    '石柱与红砖拱券',
    '一层廊柱下半段用方形石柱，上半段用红砖砌筑。拱券将相邻的廊柱连成一排，屋檐下就有了一条遮阳避雨的通道。',
    '进到廊下，可以近看绿辉石门框与圆形镂空门楣。',
    '走到一层门前',
    1,
  ],
  [
    '为高必因',
    '二楼门楣上的「为高必因」取自《孟子·离娄上》。站在二层回廊，转过身就能越过栏墙望见远山。',
    '沿着楼外的回廊，可以绕主楼走一整圈。',
    '近看二楼门楣',
    2,
  ],
  [
    '四坡瓦顶',
    '从高处看，主楼屋面分成四个坡面，雨水顺着瓦垄向四边排出。',
    '转动视角，还能看到主楼左侧的双脊副楼和连接两楼的石桥。',
    '从高空俯瞰',
    3,
  ],
  [
    '观山村番仔楼',
    '福建南安眉山乡观山村的池塘湖番仔楼，又称李功藏番仔楼。方形主楼建在高台上，两层各有一圈回廊。两层共 56 道拱。点「实景对照」切换实拍机位或打开走访视频。尺寸、遮挡处与远景根据照片估算，未经测绘。',
    '拖动旋转，双击聚焦，右键拖动平移，滚轮或双指缩放。选中楼层后，按住画面左侧箭头或 W / S 沿廊移动。浏览时按空格切换自动漫游，R 复位，M 查看山地，H 收起界面，U 静音。',
    '回到全景',
    0,
  ],
];
function terrainTour(){
  if (duel?.active) return;
  setMode(3);
  azimuth=-.94;tilt=.812;distance=714;
  $('.tip span').textContent='高程地形 · 双击选定位置 · 滚轮向前靠近';
}
function introduce(i) {
  const [name, desc, more, action, dest] = exhibits[i];
  run(false);
  keys.clear();
  manual = 0;
  $('h2').textContent = name;
  $('#desc').textContent = desc;
  $('#more').textContent = more;
  const help=$('#play-guide');
  help.hidden=i!==3;
  for(const d of help.querySelectorAll('details[open]')) d.open=false;
  $('#visit').textContent = action;
  $('#visit').onclick = () => {
    dialog.close();
    setMode(dest, i < 2);
  };
  dialog.showModal();
  dialog.scrollTop=0;
}
const spots = [
  [-4.55, 3.65, 8.86],
  [0.0, 7.59, 8.84],
  [4.2, 9.17, 5.73],
].map((a, i) => {
  const el = document.createElement('button');
  el.className = 'pin';
  el.innerHTML = '<span>' + exhibits[i][0] + '</span>';
  el.onclick = (e) => {
    if (!e.detail || !didDrag) introduce(i);
  };
  $('#pins').append(el);
  return { el, point: V(...a) };
});
function placePins() {
  camera.updateMatrixWorld();
  for (let { el, point } of spots) {
    const p = point.clone().project(camera);
    el.hidden =
      match >= 0 || lens.active ||
      inside() ||
      Math.cos(azimuth) < 0.54 ||
      tilt > 0.64 ||
      Math.abs(p.x) > 0.84 ||
      Math.abs(p.y) > 0.62 ||
      zoom < 0.68;
    if (!el.hidden) {
      el.style.left = (p.x + 1) * 50 + '%';
      el.style.top = (1 - p.y) * 50 + '%';
    }
  }
}
function turn(dx, dy) {
  run(false);lens.release();
  if(flight?.active)return flight.turn(dx,dy);
  if(mode===5)return walker.turn(dx,dy);
  azimuth += dx * (match >= 0 || inside() ? 0.004 : -0.005) * zoom;
  tilt += dy * 0.0037 * zoom;
  tilt = match >= 0 || inside() ? clamp(tilt, -1.22, 1.22) : clamp(tilt, lens.active?-1.537:-.117, 1.54);
}
function magnify(factor,x=innerWidth*.5,y=innerHeight*.5,immediate=false) {
  if(!renderer||!walker)return;
  if(!immediate&&gallery?.active)return gallery.zoom(factor,x,y);
  if(!immediate||auto)run(false);
  if(starReturn){
    zoom=clamp(zoom*factor,.031/Math.max(1,1.37/camera.aspect),2.33);
    pose();return;
  }
  if(flight?.active)return flight.zoom(factor);
  if(mode===5)return walker.zoom(factor);
  if(inside()||match>=0){
    zoom=clamp(zoom*factor,.139,1.4);
    lens.fixedZoom(x,y,pose);
    return;
  }
  const orbit=lens.dolly(factor,x,y,distance);
  if(orbit){
    if(!immediate)renderer.shadowMap.needsUpdate=true;
    [azimuth,tilt,distance]=orbit;
    if(immediate)return;
    $('.tip span').textContent='双击聚焦 · 右键平移 · R 复位';
    pose();
  }
}
function focusPoint(x,y){
  if(!renderer||!walker||duel?.active)return;
  run(false);
  let orbit=lens.inspect(x,y);
  if(!orbit)return;
  if(mode===5||inside()||match>=0){
   const selected=lens.centre.clone(), before=camera.fov;
   setMode(0);
   lens.activate(selected);
   zoom=clamp(Math.tan(before*pi/360)/(Math.tan(39.2*pi/360)*Math.max(1,1.37/camera.aspect)),.125,1);
  }
  [azimuth,tilt,distance]=orbit;
  renderer.shadowMap.needsUpdate=true;
  $('.tip span').textContent='拖动环视 · 右键平移 · R 复位';
  pose();
}
function pose() {
  const ratio = camera.aspect;
  camera.up.set(0, 1, 0);
  if (camera.view?.enabled) camera.clearViewOffset();
  if(registration.project())return;
  if (match >= 0 || mode === 4) {
    if (match >= 0) {
      const [key, , , eye, target, fov] = views[match];
      camera.position.set(...eye);
      if (key === '8-0') camera.up.set(-0.866, 0, 0.5);
      camera.lookAt(...target);
      camera.fov = clamp(
        (2 * Math.atan(Math.tan((fov * pi) / 360) * Math.max(1, 1.15 / ratio) * zoom) * 180) / pi,
        5.3,
        116,
      );
      if (innerWidth > 760)
        camera.setViewOffset(
          innerWidth,
          innerHeight,
          Math.min(innerWidth * 0.134, 210),
          0,
          innerWidth,
          innerHeight,
        );
      else if (innerHeight > 515)
        camera.setViewOffset(innerWidth, innerHeight, 0, -innerHeight * 0.115, innerWidth, innerHeight);
    } else {
      const [p, v] = walkingPose(along);
      markStage();
      camera.position.copy(p);
      v.applyAxisAngle(V(0,1,0),-azimuth);
      camera.lookAt(p.add(v));
      camera.fov = clamp((68 + Math.max(0, 1 - ratio) * 54) * zoom, 8, 113);
    }
    if(match>=0)camera.rotateY(-azimuth);
    camera.rotateX(tilt);
  } else if (inside()) {
    const u = T.MathUtils.euclideanModulo(along, length) / length,
      p = route.getPointAt(u),
      v = route.getTangentAt(u);
    p.y = (mode === 1 ? 0.72 : 4.46) + 1.59;
    if (p.z > 6.9) {
      p.z += 0.52 * (1 - T.MathUtils.smoothstep(Math.abs(p.x), 0, 1.78));
    }
    camera.position.copy(p);
    v.applyAxisAngle(V(0, 1, 0), -azimuth).multiplyScalar(Math.cos(tilt));
    v.y = Math.sin(tilt);
    camera.lookAt(p.add(v));
    camera.fov = clamp((74 + Math.max(0, 1 - ratio) * 54) * zoom, 8, 115);
  } else {
    const focus = lens.active?lens.centre:V(mode===0?-1.97:0, mode === 0 ? 4.35 : 2.72, mode === 0 ? 1.15 : -1.8);
    const a = azimuth,
      r = distance * Math.cos(tilt);
    camera.position.set(r * Math.sin(a), distance * Math.sin(tilt), r * Math.cos(a)).add(focus);
    const p = camera.position,
      rear = T.MathUtils.smoothstep(-p.z, 4, 19),
      side = T.MathUtils.smoothstep(p.x, 6, 17),
      wing = T.MathUtils.smoothstep(-p.x, 12, 24);
    if(!lens.active)p.y = Math.max(p.y, 2 + rear * (12 + side * 5) + wing * 10 * (1 - rear));
    camera.lookAt(focus);
    const fov = mode === 0 ? 39.2 : 54;
    const angle=lens.active&&guide?.angle;
    const margin=gallery?.active?1.02:angle==='figure'||angle==='reverse'?.81:angle==='face'?.97:angle?1.08:1.37;
    camera.fov = clamp(
      (2 * Math.atan(Math.tan((fov * pi) / 360) * Math.max(1, margin / ratio) * zoom) * 180) / pi,
      starReturn?1.2:5,
      108,
    );
  }
  
  if(lens.active&&guide?.angle&&ratio<1.16){
    const compact=clamp((1.16-ratio)/.51,0,1);
    camera.setViewOffset(innerWidth,innerHeight,innerWidth*.051*compact,innerHeight*.053*compact,innerWidth,innerHeight);
  }
  camera.near=lens.active?clamp(distance*.00062,.055,2.2):mode===3&&!inside()&&match<0?clamp((camera.position.y-28)*.0025,.055,2.5):.055;
  camera.updateProjectionMatrix();
  if(inside()||match>=0)lens.applyLens();
  placePins();
}
let jumpTimer;
function notice(message){
 if (duel?.active) return duel.announce(message, 1.65);
 const el=$('#jump-note');
 el.textContent=message;
 el.hidden=false;
 clearTimeout(jumpTimer);
 jumpTimer=setTimeout(()=>el.hidden=true,2800);
}
function openMap(){
 if(duel?.active)return;
 equipment?.cancel();guide?.reset();
 if(!picker||picker.active||dialog.open||!$('#light').hidden)return;
 if(!$('#climate').hidden)$('#shutWeather').click();
 if(mode!==5)setMode(5);
 if(flight?.active)flight.stop();
 if(walker.portrait)walker.togglePortrait(false);
 run(false);keys.clear();fingers.clear();
 if(nearCourt)showCourt(false);
 picker.begin();
}
function flightToggle(){
  if(duel?.active)return;
  equipment?.cancel();
  guide?.reset();
  if(flight.active){flight.toggle();return;}
  const fromWalk=mode===5;
  if(!fromWalk){
    const p=camera.position.clone(),q=camera.quaternion.clone(),f=camera.fov;
    setMode(5);
    if(p.distanceTo(camera.position)<116){
      camera.position.copy(p);camera.quaternion.copy(q);camera.fov=f;
      handoff.start(.91);
    }
  }else handoff.start(.46);
  flight.start();
}
function toggleLock(){
  if(mode!==5)return;
  handoff.start(.33);
  const on=!walker.viewLocked;
  walker.setViewLock?.(on);flight.align();
  showHeadingLock(on);
  notice(on?'镜头跟随人物朝向 · 拖动转身':'已恢复自由环视');
}
function showHeadingLock(on){
  const b=$('#heading-lock');
  b.setAttribute('aria-pressed',String(on));
  b.title=on?'恢复自由环视 (L)':'镜头跟随人物面向 (L)';
  b.querySelector('span').textContent=on?'已锁定':'锁朝向';
}
const shadowOrigin=V(0,0,0),shadowCentre=V(0,0,0),lightX=V(),lightY=V(),upAxis=V(0,1,0);
let anchored=false;
let walkingShadow=false;
function stableShadows(t,courtFocus){
 const moving=mode===5;
 const focus=courtFocus||(moving?walker.position:lens.active&&distance<130?lens.centre:shadowOrigin);
 if(!anchored||focus.distanceToSquared(shadowCentre)>110||!moving&&focus.distanceToSquared(shadowCentre)>.1){
  shadowCentre.copy(focus);anchored=true;renderer.shadowMap.needsUpdate=true;
 }
 upAxis.set(0,1,0);
 const walking=moving&&!flight?.active&&!duel?.active&&
   (rides?.active||!equipment?.armed&&(walker.running||walker.velocity.lengthSq()>.01));
 // Flush the whole map once on stopping or entering combat
 // so that previously moving casters never leave stale depth behind.
 if(walkingShadow&&!walking)renderer.shadowMap.needsUpdate=true;
 walkingShadow=walking;
 const local=walking&&!renderer.shadowMap.needsUpdate;
 // Pin the shadow camera to whole light-space pixels while moving.
 // Walking no longer sweeps the texel lattice across the ground each frame.
 if(moving&&(rides?.active||walker.running||walker.velocity.lengthSq()>.01||flight?.active||t-shadowTime>.133)){
    renderer.shadowMap.needsUpdate=true;
 }
 if(renderer.shadowMap.needsUpdate){
   shadowTime=t;
   const mainDirection=air.uMainLight.value;
   lightX.crossVectors(upAxis,mainDirection).normalize();
   lightY.crossVectors(mainDirection,lightX).normalize();
   const texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
   const target=sun.target.position.copy(shadowCentre);
   for(const axis of [lightX,lightY]){
     const value=target.dot(axis);
     target.addScaledVector(axis,Math.round(value/texel)*texel-value);
   }
 }
 sun.position.add(sun.target.position);
 return local;
}
const lastEye=V(),lastQuat=new T.Quaternion();let lastFov=55;
let animationFrame, pacing, firstVillageFrame=true;
const courtFocus=courtToWorld(7,0,0),courtLocal=V(),playHere=$('#court-play');
let nearCourt=false;
function showCourt(on){
  if(nearCourt===on)return;
  nearCourt=on;playHere.hidden=!on;basketball.near=on;
}
function courtPrompt(){
  const p=walker.position;
  if(Math.abs(p.x-courtLayout.center[0])>23||Math.abs(p.z-courtLayout.center[1])>18||
     flight.active||walker.airborne||walker.portrait||equipment.open||equipment.aiming||guide.open){
    if(nearCourt)showCourt(false);
    return;
  }
  const v=worldToCourt(p,courtLocal);
  showCourt(Math.abs(v.y)<.6&&Math.abs(v.x)<courtLayout.outerHalfLength+1&&
    Math.abs(v.z)<courtLayout.outerHalfWidth+1&&!dialog.open&&$('#climate').hidden&&$('#sound-panel').hidden);
}
function enterCourt(origin){
  const restore=origin||rememberView();
  if(dialog.open)dialog.close();
  if(!$('#light').hidden)$('#light').click();
  if(!$('#climate').hidden)$('#shutWeather').click();
  if(!$('#sound-panel').hidden)$('#sound-close').click();
  setMode(0);
  equipment.update(0,elapsed);
  fingers.clear();pacing.clear();anchored=false;
  return ()=>{
    previous=performance.now();
    camera.near=.055;camera.up.set(0,1,0);
    canvas.focus({preventScroll:true});
    if(restore)restore();
    else guide.visit('court-ground',true);
    anchored=false;renderer.shadowMap.needsUpdate=true;
  };
}
function courtFrame(now){
  if(document.hidden)return;
  const dt=basketball.update(now);
  battleSkills.update(Math.max(0,dt));
  if(dt<0)return;
  elapsed+=dt;
  changeSky(elapsed,dt,false);
  basketball.illuminate();
  scene.fog.density=Math.min(scene.fog.density,air.uHazeDensity.value*2.85);
  renderer.shadowMap.needsUpdate=true;
  stableShadows(elapsed,courtFocus);
  plantTick?.(elapsed,camera);
  landscapes(dt);
  animate(elapsed,camera);
  if(dt>0)audioWorld.step(dt);
  drawShadows(render,courtFocus,elapsed,false);
}
function pauseWorld(on) {
  if (on) {
    cancelAnimationFrame(animationFrame);
    pacing.clear();
    fingers.clear();
    keys.clear();
    manual=0;
  } else {
    previous=performance.now();
    animationFrame=requestAnimationFrame(frame);
  }
  audioWorld.pause(on);
}
function frame(now) {
  if (duel.paused) return;
  if (duel.lobby.visible||battleSkills.visible) return;
  if(drift?.active){
    const dt=Math.max(0,(now-previous)*.001);previous=now;
    journeys.tick(false,false);
    if(!document.hidden)drift.update(dt,()=>battleSkills.update(Math.min(.16,dt)));
    animationFrame=requestAnimationFrame(frame);return;
  }
  if(rafting?.active){
    const dt=clamp((now-previous)*.001,0,.16);previous=now;
    journeys.tick(false,false);
    battleSkills.update(document.hidden?0:dt);
    if(!document.hidden){elapsed+=dt;rafting.update(dt,elapsed)}
    animationFrame=requestAnimationFrame(frame);return;
  }
  if(race?.active){
    const dt=clamp((now-previous)*.001,0,.16);previous=now;
    journeys.tick(false,false);
    battleSkills.update(document.hidden?0:dt);
    if(!document.hidden)race.frame(dt);
    animationFrame=requestAnimationFrame(frame);return;
  }
  if(journeys.active){
    const dt=clamp((now-previous)*.001,0,.12);previous=now;
    journeys.tick(false,false);
    battleSkills.update(document.hidden||!journeys.cave.active?0:dt);
    if(!document.hidden&&journeys.cave.active){elapsed+=dt;journeys.cave.frame(dt,elapsed,render)}
    animationFrame=requestAnimationFrame(frame);return;
  }
  if(water.active||snow?.active||basketball.active||journey?.active||picker?.active)journeys.tick(false,false);
  if(water.active){
    const dt=clamp((now-previous)*.001,0,.16);previous=now;
    if(!document.hidden){
      elapsed+=dt;battleSkills.update(dt);water.update(dt,elapsed);
    }
    animationFrame=requestAnimationFrame(frame);return;
  }
  if(snow?.active){
    const dt=Math.max(0,(now-previous)*.001);
    previous=now;
    if(!document.hidden){battleSkills.update(Math.min(.2,dt));snow.update(dt)}
    animationFrame=requestAnimationFrame(frame);
    return;
  }
  if(basketball.active){courtFrame(now);animationFrame=requestAnimationFrame(frame);return}
  if (duel.active && equipment.aiming && pacing.busy(now-previous,equipment)) {
    animationFrame=requestAnimationFrame(frame);
    return;
  }
  const dt = clamp((now-previous)*.001,0,mode===5?.19:.08);
  previous = now;
  battleSkills.update(document.hidden||picker?.active||equipment.open?0:dt);
  if(journey?.active){
    if(!document.hidden){
      elapsed+=dt;
      journey.update(dt,elapsed);
      if(journey.active)audioWorld.step(dt,false,journey);
    }
    animationFrame=requestAnimationFrame(frame);return;
  }
  if(picker?.active){audioWorld?.step(dt,true);picker.redraw();animationFrame=requestAnimationFrame(frame);return;}
  if (!dialog.open && $('#light').hidden && !document.hidden) {
    elapsed += dt;
    if(danger.active){
      danger.update(dt);
    }else if(rides?.active){
      rides.update(dt,elapsed);
      if(water.active){animationFrame=requestAnimationFrame(frame);return}
    }else if(duel.mounted){
      duel.pilot(dt,elapsed);
    }else if(mode===5){
      equipment.beforeCamera(dt);
      handoff.restore();
      if(flight?.active){
        const before=flight.state;
        const leaving=before.landing||before.vy<.35;
        if(leaving){lastEye.copy(camera.position);lastQuat.copy(camera.quaternion);lastFov=camera.fov;}
        flight.update(dt,elapsed);
        if(!flight.active&&leaving){
          camera.position.copy(lastEye);camera.quaternion.copy(lastQuat);camera.fov=lastFov;
          handoff.start(.48);
          walker.update(0,elapsed,air);
        }
      }else if(!duel.frozen)walker.update(dt,elapsed,air);
      handoff.finish(dt);
      updateStance();
      camera.near=walker.portrait?.055:flight?.active?.19+.36*T.MathUtils.smoothstep(camera.position.y,240,1100):.095;
      camera.updateProjectionMatrix();
    }else{
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    const x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
      y = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown');
    if (match >= 0) {
      azimuth += x * dt * 1.3;
      tilt = clamp(tilt + y * dt, -1.22, 1.22);
    } else if (inside()) {
      along += ((manual || y) * 2.7 + (auto ? (mode === 4 ? 2.04 : 1.28) : 0)) * dt;
      if (mode === 4) {
        along = clamp(along, 0, finish);
        if (auto && along >= finish) run(false);
      }
      azimuth += x * dt * 1.3;
    } else {
      azimuth += (x * 0.79 + (auto ? 0.115 : 0)) * dt;
      tilt = clamp(tilt + y * 0.65 * dt, lens.active?-1.54:-.117, 1.54);
    }
    if(gallery?.active)gallery.update(dt);
    pose();
    }
    changeSky(elapsed,dt,match===6);
    if(fireworks?.active){
      fireworks.update(dt);
      if(!fireworks.active||!starReturn||air.uNight.value<.22)showFireworks(false);
    }
    const height=camera.position.y;
    scene.fog.density=Math.min(scene.fog.density,air.uHazeDensity.value*2.85);
    if(height>20)scene.fog.density=T.MathUtils.lerp(scene.fog.density,air.uHazeDensity.value*1.05,T.MathUtils.smoothstep(height,20,165));
    const localShadow=stableShadows(elapsed,rides.active?rides.shadowGroup.position:null);
    if(firstVillageFrame)performance.mark('guanshan:simulate');
    simulateWorld(mode===5?walker:null);
    wildlife.update(dt,elapsed);
    plantTick?.(elapsed,camera);
    landscapes(dt);
    updateDoors(dt,camera,walker);
    animate(elapsed, camera);
    duel.update(dt,elapsed,guide.open||!$('#climate').hidden||!$('#sound-panel').hidden||document.body.classList.contains('clean'));
    if(!duel.frozen&&!duel.mounted)equipment.update(dt,elapsed);
    loot.update();
    hosts.update(dt,elapsed,mode,match);
    if(mode===5&&!duel.active&&!danger.active&&!rides?.active)courtPrompt();
    const outdoors=mode===5&&!duel.active&&!danger.active&&!rides.active&&!guide.open&&!equipment.open&&!document.body.classList.contains('clean');
    const byHunt=outdoors&&!flight.active&&inRange(walker.position.x,walker.position.z,-1);
    if(huntButton.hidden===byHunt)huntButton.hidden=!byHunt;
    journeys.tick(outdoors&&flight.active,outdoors&&!flight.active);
    audioWorld.step(dt,danger.active);
    if(firstVillageFrame){
      firstVillageFrame=false;
      performance.mark('guanshan:draw');
    }
    if(rides.active)drawRide(rides.shadowGroup,elapsed,localShadow,rides.shadowRadius);
    else drawShadows(duel.active?drawArena:render,walker.position,elapsed,localShadow);
    if (duel.active && equipment.aiming) pacing.submit();
    else pacing.clear();
  }
  animationFrame=requestAnimationFrame(frame);
}
const huntButton=$('#hunt-guide');
let previousStance,byLake=false;
function updateStance(){
 const near=!flight.active&&!duel.active&&isLake(walker.position.x,walker.position.z,5);
 if(near!==byLake){
   byLake=near;
   $('#lake-open').lastChild.textContent=near?'下水游泳':'青潭';
 }
 if(previousStance===walker.stance)return;
 previousStance=walker.stance;
 for(const key of ['crouch','prone'])$('#'+key).setAttribute('aria-pressed',String(key===previousStance));
}
function focusSite(eye,target,fov,intermediate=false){
 if(duel?.active)return;
 if(!intermediate)setMode(0);
 const aim=V(...target),offset=V(...eye).sub(aim);
 lens.activate(aim);
 distance=offset.length();tilt=Math.asin(offset.y/distance);azimuth=Math.atan2(offset.x,offset.z);
 zoom=Math.tan(fov*pi/360)/Math.tan(39.2*pi/360);
 if(intermediate)return;
 renderer.shadowMap.needsUpdate=true;
 $('.tip span').textContent='拖动环视 · 滚轮聚焦 · B 村落导览';
 pose();
}
function enterWalk(){
 if(nearCourt)showCourt(false);
 if(mode!==5||flight?.active)setMode(5);
 if(walker.portrait)walker.togglePortrait(false);
 guide?.reset();canvas.focus({preventScroll:true});
}
function rememberView(hash=location.hash){
  if ($('main').hidden) return null;
  const registrationId=registration.id,cut=registrationId&&$('#registration-range').value;
  const stars=starReturn;
  const saved = { mode, match, azimuth, tilt, distance, zoom, along, auto, hash,
    tip:$('.tip span').textContent, clean:document.body.classList.contains('clean') };
  const restoreLens = lens.rememberView();
  const restoreGuide = guide.rememberView();
  const restoreWalker = walker.rememberView();
  const restoreFlight = flight.suspendForArena();
  const { selection:kind, aiming } = equipment;
  handoff.cancel();
  return () => {
    handoff.cancel();
    keys.clear(); fingers.clear(); manual=0;
    if(saved.mode===5&&mode!==5)setMode(5);
    // Equipping normally leaves the portrait camera. Do it before restoring
    // that camera, and retain the item stowed during flight or a site tour.
    if (kind !== 'none') equipment.equip(kind);
    // Keep the village player out of the arena even when the visible
    // return camera belongs to a building or an aerial view.
    restoreWalker();
    showHeadingLock(walker.viewLocked);
    if (saved.mode === 5) {
      if (restoreFlight) restoreFlight(elapsed);
      else if (aiming) equipment.aim(true);
    } else {
      if (restoreGuide) restoreGuide();
      else if (saved.match >= 0) selectPhoto(saved.match);
      else setMode(saved.mode);
      ({azimuth,tilt,distance,zoom,along}=saved);
      restoreLens();
      pose();
      run(saved.auto);
    }
    $('.tip span').textContent=saved.tip;
    document.body.classList.toggle('clean',saved.clean);
    const previous = saved.hash==='#cs'||directMatch(saved.hash.slice(1)) ? '' : saved.hash;
    history.replaceState(null,'',location.pathname+location.search+previous);
    if(registrationId){
      registration.show(registrationId);
      $('#registration-range').value=cut;$('#registration-range').oninput();
    }
    if(stars){
      starReturn=stars;air.uStargazing.value=1;$('#stars-back').hidden=false;
    }
    anchored=false;
    renderer.shadowMap.needsUpdate=true;
  };
}
function arrive(h){
 if(duel?.active)return;
 enterWalk();
 const [x,y,z]=h.arrival;
 const d=h.at?terrain.ground(x,z):walker.supportAt(x,z);
 walker.dropAt(x,z,d,false,true);
 walker.faceView(h.orientation,.127);
 notice(h.title+(h.aerial?' · 沿小路漫步':' · 门前步行'));
}
function goHunt(zone='camp'){
 if(duel?.active||!outposts.some(p=>p.kind===zone))return false;
 enterWalk();
 const ready=wildlife.enterPost(zone,equipment?.status?.kind);
 if(ready){
   anchored=false;renderer.shadowMap.needsUpdate=true;
   previous=performance.now();canvas.focus({preventScroll:true});
 }
 return ready;
}
function huntPost(zone){
 enterWalk();
 if(['none','sword'].includes(equipment.status.kind))equipment.equip('bow');
 if(!goHunt(zone)){notice('落点暂不可用，请在地图中选附近空地');return}
 history.replaceState(null,'',location.pathname+location.search+(zone==='camp'?'#hunt':'#hunt-'+zone));
 equipment.aim(true);
}
function goRaft(id='raft',origin=null){
  if(gated()||rides?.active||!isRaftRoute(id))return false;
  const restore=origin||rememberView(isRaftRoute(location.hash.slice(1))?'':location.hash)||
    (()=>{setMode(0);history.replaceState(null,'',location.pathname+location.search)});
  clearPanels();setMode(0);
  return rafting.enter(id,result=>{
    keys.clear();fingers.clear();manual=0;
    if(result!=='lake'||!goLake('lake',restore))restore();
    anchored=false;renderer.shadowMap.needsUpdate=true;previous=performance.now();
    if(result!=='lake')canvas.focus({preventScroll:true});
  });
}
function goLake(id='lake',origin=null,entry=null){
  if(gated())return false;
  const borrowed=rides.active&&id==='dragon-dive'?rides.suspend():null;
  if(rides.active&&!borrowed)return false;
  if(borrowed)borrowed.group.visible=false;
  const saved=borrowed?null:origin||rememberView(isLakeRoute(location.hash.slice(1))?'':location.hash);
  const restore=()=>{setMode(0);history.replaceState(null,'',location.pathname+location.search)};
  clearPanels();
  if(!borrowed)setMode(0);
  const start=entry||borrowed?.position;
  water.enter(id,rejoin=>{
    keys.clear();fingers.clear();manual=0;
    if(borrowed)borrowed.resume(elapsed,rejoin);
    else if(rejoin?.shore){
      enterWalk();
      const {x,z}=rejoin.shore;
      if(walker.dropAt(x,z)){
        walker.faceView(rejoin.yaw,.19);
        history.replaceState(null,'','#person');
        notice('已上岸 · 可从岸边再次下水');
      }else (saved||restore)();
    }
    else if(rejoin){enterWalk();if(!rides.fromLake(rejoin))(saved||restore)()}
    else (saved||restore)();
    anchored=false;renderer.shadowMap.needsUpdate=true;
    previous=performance.now();canvas.focus({preventScroll:true});
  },start,!borrowed);
  return true;
}
function goSnow(origin,hash=location.hash,target={weather:'snow'}){
 if(gated()||rides?.active){
   notice('请先结束当前活动，再前往霁雪岭');
   return false;
 }
 const restore=origin||rememberView(snowTarget(hash.slice(1))?'':hash)||(()=>{
   setMode(0);
   history.replaceState(null,'',location.pathname+location.search);
 });
 clearPanels();
 snow.enter(()=>{
   keys.clear();fingers.clear();manual=0;
   restore();
   anchored=false;renderer.shadowMap.needsUpdate=true;
   previous=performance.now();canvas.focus({preventScroll:true});
 },target);
 return true;
}
function goDrift(origin,hash=location.hash){
 if(gated()||rides?.active){
   notice('请先结束当前活动，再前往黄旗尖');
   return false;
 }
 const restore=origin||rememberView(hash==='#drift'?'':hash)||(()=>{
   setMode(0);
   history.replaceState(null,'',location.pathname+location.search);
 });
 clearPanels();
 drift.enter(()=>{
   keys.clear();fingers.clear();manual=0;
   restore();
   anchored=false;renderer.shadowMap.needsUpdate=true;
   previous=performance.now();canvas.focus({preventScroll:true});
 });
 return true;
}
function goRace(origin,hash=location.hash){
 if(gated()||rides?.active){
   notice('请先结束当前活动，再进入赛马场');
   return false;
 }
 const restore=origin||rememberView(hash==='#race'?'':hash)||(()=>{
   setMode(0);
   history.replaceState(null,'',location.pathname+location.search);
 });
 clearPanels();
 race.enter(()=>{
   keys.clear();fingers.clear();manual=0;
   restore();
   anchored=false;renderer.shadowMap.needsUpdate=true;
   previous=performance.now();canvas.focus({preventScroll:true});
 });
 return true;
}
function activity(id,origin){
 if(drift?.active)return;
 if(id==='drift')return goDrift(origin);
 if(rafting?.active)return;
 if(isRaftRoute(id))return goRaft(id,origin);
 if(race?.active)return;
 if(id==='race')return goRace(origin);
 if(duel?.active||basketball?.active||snow?.active)return;
 if(journeys.handle(id,undefined,origin))return;
 if(isLakeRoute(id))return goLake(id,origin);
 if(id==='snow')return goSnow(origin);
 if(rideRoute(id))return transport(id,origin);
 if(id==='sky'||id==='island')return ascend();
 if(id==='basketball')return basketball.open(origin);
 if(['stars','moon','galaxy','fireworks','drones','random-fireworks'].includes(id)){
   starOrigin=origin;
   $('#watchStars')?.click();
   if(id==='moon'||id==='galaxy')return watchSky(id);
   if(id!=='stars'&&starReturn){
     $('#firework-mode').value=id==='drones'?'drone':id==='random-fireworks'?'random':'classic';
     showFireworks(true);
   }
   return;
 }
 if(id==='arena')return duel.choose(origin);
 if(id==='arena-12'||id==='arena-16')return duel.start(Number(id.split('-')[1]),origin);
 if(id==='sword'){enterWalk();equipment.equip('sword');return}
 if(id==='swallow'||id==='pheasant'){
   const swallow=id==='swallow';
   const watch=swallow?birds.watchSwallow:birds.watch;
   watch(true);
   const centre=swallow?birds.swallowTarget:birds.target;
   const delta=swallow?V(.132,.064,.325):V(.29,.248,1.55);
   focusSite(centre.clone().add(delta).toArray(),centre.toArray(),swallow?28:29);watch(true);
   return;
 }
 if(id==='animals'){enterWalk();equipment.equip('none');wildlife.explore();return}
 if(id==='sky-hunt'){
   enterWalk();equipment.equip('sniper');goHunt();walker.setScopeFov?.(18);
   const target=birds.prepare();
   if(target){
      const p=walker.position,dx=target.x-p.x,dz=target.z-p.z;
      walker.faceView(Math.atan2(dx,dz),Math.atan2(p.y+1.41-target.y,Math.hypot(dx,dz)));
   }else notice('猎场的家燕还未归来');
   equipment.aim(true);return;
 }
 if(id==='hunt'){
   enterWalk();equipment.equip('bow');goHunt();equipment.aim(true);return;
 }
 if(id==='clouds'){window.dispatchEvent(new Event('guanshan-storm-view'));return}
 if(id==='drop'){openMap();return}
 if(id==='roof'||id==='roof-flight'){
  setMode(5);walker.dropAt(1.26,4.9,undefined,true,true);
  if(id==='roof-flight')flight.start();
 }else if(id==='fly'){setMode(5);flight.start()}
}
async function start() {
  const loading=$('#loading'),boot=startup(loading),{step}=boot;
  await step('boot',.61,'正在准备三维场景');
  // Fallback fonts already fit the UI. A failed or slow optional typeface
  // must not prevent geometry or the first interaction from becoming ready.
  document.fonts?.load('40px brush', '观山村番仔楼').catch(()=>{});
  // The HDR target already has 4x MSAA. The default framebuffer only
  // receives the final fullscreen resolve, with no additional edges.
  renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  boot.connect(renderer);
  pacing = arenaPacing(renderer.getContext());
  scene.background = new T.Color(0x55baff);
  scene.fog = new T.FogExp2(0xb3d6e4, 0.0034);
  sun = new T.DirectionalLight(0xffebcf, 4.4);
  sun.position.set(29, 41, 23);
  const hemi=new T.HemisphereLight(0xd0e4ff,0xffcd94,.88);scene.add(sun,hemi,sun.target);
  Object.assign(renderer.shadowMap, {
    enabled: true,
    type: T.PCFSoftShadowMap,
    autoUpdate: false,
    needsUpdate: true,
  });
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(innerWidth < 750 ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -25, right: 25, bottom: -25, top: 25, near: 1, far: 94 });
  sun.shadow.normalBias = 0.011;
  sun.shadow.bias = -0.000092;
  const closeups=new Set(['peach-flower','sakura-flower','lily']);
  render = atmosphere(renderer, camera, scene, air.uLamp,()=>mode===0&&lens.active&&(gallery?.active||closeups.has(guide?.id))?distance:0);
  await step('renderer',.64,'正在准备村庄材质');
  let elevation,samples;
  await textures(async()=>{
    await step('relief');
    elevation=await sampleGround(step);
    await step('elevation');
    samples=await sampleLand(step);
    await step('survey');
  });
  await step('tiles',.7,'正在搭建番仔楼');
  changeSky=weather(scene,renderer,sun,hemi,{ground,camera,danger:()=>danger});
  mountFanzai();
  // Warm the actual landing view while geometry is still being generated.
  boot.prepare(renderer,scene);
  await step('house',.729,'正在铺设村道与梯田');
  const lily=await garden(step,elevation);
  elevation=null;
  flush();
  await step('garden',.805);
  terrain=mapGround(scene,ground);
  await step('terrain',.819,'正在连接山岭与溪谷');
  atlas=await makeAtlas(scene,terrain,step,samples);
  samples=null;
  await step('atlas',.863,'正在铺设山林与田野');
  plantTick=plantHeritage({scene,ground,terrain});
  await step('heritage',.883);
  spring=await gardenViews(lily,step);
  drawShadows=shadowRegion(scene,renderer,sun);
  const ridge=arenaRidge(scene,terrain,sun);
  const cover=arenaCover(scene);
  const drawField=()=>cover(camera,render);
  const vehicleShadows=rideShadow(scene,renderer,sun,camera);
  drawRide=(group,elapsed,local,radius)=>vehicleShadows(drawField,group,elapsed,local,radius);
  drawArena=()=>ridge(camera,drawField);
  walker=createWalker({scene,camera,canvas,ground:terrain.ground,roofAt:terrain.roofAt,isBlocked:terrain.isBlocked,stairPoint,walkLane,walkingPose,stages});
  await step('walker',.928);
  picker=dropMap({scene,walker,renderer,render,terrain,onHunt:huntPost,onWater:entry=>goLake('swim',null,entry),onVisit:id=>guide.visit(id,true),onOpen:()=>{keys.clear();manual=0},onDrop:delta=>{
    anchored=false;previous=performance.now();canvas.focus({preventScroll:true});
    notice(walker.onRoof?'已降落在屋顶 · K 跳跃 · V 起飞':delta<.6?'已落地 · 按住空格跑步':'已落在附近可站立的地面 · 偏移 '+delta.toFixed(1)+' 米');
  }});
  flight=swordFlight({scene,walker,camera,terrain,notice,canvas,onAscend:()=>ascend()});
  audioWorld=soundWorld({camera,walker,flight,terrain,creek});
  performance.mark('guanshan:flight');
  basketball=createBasketball({scene,camera,audio:audioWorld,enter:enterCourt,night:()=>air.uNight.value});
  playHere.onclick=()=>activity('basketball');
  guide=tourGuide({focus:focusSite,walk:arrive,close:()=>setMode(0),activity,blocked:()=>!!rafting?.active||!!duel?.active||!!basketball?.active||!!journey?.active||!!rides?.active||!!snow?.active,
    rememberAim:()=>equipment?.aiming?rememberView():null});
  performance.mark('guanshan:guide');
  wildlife=createWildlife({scene,terrain,walker,camera,notice});
  birds.connect(wildlife,terrain.ground);
  await step('actors',.94,'正在准备游览路线');
  duel=createArena({scene,terrain,camera,walker,enterWalk,rememberView,flight,notice,canvas,pauseWorld,
    borrowMount:temporary=>rides.suspend(temporary)});
  equipment=createEquipment({scene,renderer,camera,walker,flight,terrain,wildlife,birds,duel,canvas,render,notice,enterWalk,goHunt,goBirds:()=>guide.visit('sky-hunt',true),
    blocked:()=>mode!==5||flight.active||snow?.active||journey?.active||rides?.active||duel?.mounted||danger?.active||picker.active||dialog.open||guide.open||!$('#light').hidden||!$('#climate').hidden||!$('#sound-panel').hidden});
  rides=createRides({scene,camera,walker,terrain,canvas,air,notice,audioWorld,wildlife,birds,boost:()=>ascend(true),
    water:id=>goLake(id),
    arena(){
      rides.clearSkillInput();
      duel.choose(null,true);
    },
    onExit(){
      vehicleShadows.invalidate();
      renderer.shadowMap.needsUpdate=true;
      if(rideRoute(location.hash.slice(1)))history.replaceState(null,'','#person');
    }});
  $('#ride-open').onclick=()=>transport();
  journey=createSkyJourney({canvas,camera,renderer,scene,render,flight,rides,walker,terrain,gear:equipment.travellingGear,
    drawLow(dt){
      changeSky(elapsed,dt,false);
      stableShadows(elapsed);
      plantTick?.(elapsed,camera);landscapes(dt);
      animate(elapsed,camera);
      drawShadows(render,walker.position,elapsed,false);
    },
    onFinish(cs,dragon,transfer){
      keys.clear();fingers.clear();previous=performance.now();
      if(['#sky','#island'].includes(location.hash))history.replaceState(null,'',dragon?'#dragon':'#fly');
      if(cs){
        if(rides.active)rides.stop();
        if(flight.active)flight.stop();
        duel.choose(rememberView('#person'),false,true);
      }else if(transfer)notice(dragon?'已进入低空 · Q 下降 · E 下龙':'已进入低空 · Q 下降 · V 落地');
      else notice(dragon?'已返回 · E 下龙':'已返回起飞处 · 按 V 收剑落地');
    },
  });
  $('#ascend').onclick=()=>ascend();
  snow=createSnowWorld({canvas,renderer,render,environment:scene.environment,audio:audioWorld,notice});
  drift=createDrift({canvas,renderer,render,environment:scene.environment,audio:audioWorld,notice});
  $('#drift-open').onclick=()=>goDrift();
  $('#snow-open').onclick=()=>goSnow();
  race=createRaceWorld({canvas,renderer,render,environment:scene.environment,audio:audioWorld,notice});
  $('#race-open').onclick=()=>goRace();
  bindChickEntrance($('#chick-open'));
  water=lakeWorld({scene,canvas,camera,render,audio:audioWorld,
    surface(p,dt,t){
      changeSky(t,dt,false,true);stableShadows(t,p);
      plantTick?.(t,camera);landscapes(dt);animate(t,camera);render();
    }});
  rafting=createRaft({scene,canvas,camera,air,audio:audioWorld,
    surface(p,dt,t){
      changeSky(t,dt,false,true);stableShadows(t,p);
      plantTick?.(t,camera);landscapes(dt);animate(t,camera);render();
    }});
  journeys=wayfinder({camera,terrain,walker,flight,notice,visit:guide.visit,goSnow,goLake,goRaft,walk:enterWalk,clear:clearPanels,
    reset:()=>setMode(0),snapshot:rememberView,blocked:()=>gated()||!!rides.active,
    back(){keys.clear();fingers.clear();manual=0;previous=performance.now();anchored=false;
      canvas.focus({preventScroll:true});renderer.shadowMap.needsUpdate=true}
  });
  $('#raft-open').onclick=()=>{
    if(!goRaft()&&rides?.active)notice('请先下车或下坐骑，再进入漂流');
  };
  $('#lake-open').onclick=()=>mode===5&&byLake?goLake('swim',null,walker.position.clone()):goLake();
  danger=stormDanger({camera,walker,terrain,flight,canvas,notice,
    allowed:()=>mode===5&&!duel.active&&!basketball.active&&!journey?.active&&!rides?.active&&!picker.active&&!dialog.open&&!guide.open&&
      !equipment.open&&$('#light').hidden&&$('#climate').hidden&&$('#sound-panel').hidden,
    enter(){
      if(duel.active||basketball.active||picker.active)return;
      if(mode!==5)setMode(5);
      if(walker.portrait)walker.togglePortrait(false);
      guide.reset();
    },
    cancelActions(){
      equipment.cancel();handoff.cancel();keys.clear();fingers.clear();manual=0;
      if(nearCourt)showCourt(false);
      if(!$('#climate').hidden)$('#shutWeather').click();
    },
  });
  duel.attach(equipment);
  const lightPanel=$('#light'),weatherPanel=$('#climate'),soundPanel=$('#sound-panel');
  battleSkills=createBattleSkills({scene,camera,canvas,walker,terrain,wildlife,birds,flight,
    rides,duel,journey,equipment,pauseWorld,notice,
    getStage(mode){
      if(journeys.cave.active)return journeys.cave.skillStage;
      if(water.active)return water.skillStage;
      if(snow.active)return snow.skillStage;
      if(basketball.active)return basketball.skillStage;
      if(journey.active)return journey.skillStage;
      if(mode==='ride')return rides.skillStage;
      if(mode==='raft')return {scene,camera,origin:rafting.skillOrigin,lift:1.2,follow:true,freePitch:true};
      if(mode==='race')return race.skillStage;
      if(mode==='drift')return drift.skillStage;
      if(mode==='scenic')return {scene,camera};
    },
    clearStage(){
      if(journeys.cave.active)journeys.cave.clearSkillInput();
      if(water.active)water.clearSkillInput();
      if(snow.active)snow.clearSkillInput();
      if(basketball.active)basketball.clearSkillInput();
      if(rafting?.active)rafting.clearInput();
      if(race?.active)race.clearInput();
      if(drift?.active)drift.clearInput();
    },
    getMode(){
      if(danger.active||picker.active||dialog.open||duel.lobby.visible)return '';
      if(journeys.active)return journeys.cave.skillContext;
      if(rafting?.active)return rafting.skillContext;
      if(race?.active)return race.skillContext;
      if(drift?.active)return drift.skillContext;
      if(water.active)return water.skillContext;
      if(snow.active)return snow.skillContext;
      if(basketball.active)return basketball.skillContext;
      if(duel.active)return !duel.frozen||duel.paused?'arena':'';
      if(journey.active)return journey.skillContext;
      if(rides.active)return rides.skillContext;
      if(equipment.open||guide.open||!lightPanel.hidden||
        !weatherPanel.hidden||!soundPanel.hidden||document.body.classList.contains('clean'))return '';
      return mode===5&&walker.active?(flight.active?'fly':'hunt'):'scenic';
    }});
  hosts=createHeritageHosts({scene,camera,walker,terrain,canvas,guide,duel,equipment,flight,enterWalk});
  loot=lootUi({camera,walker,canvas,wildlife,equipment,notice});
  for(const key of ['crouch','prone'])$('#'+key).onclick=()=>{
    if(!walker.setStance(walker.stance===key?'stand':key))notice('落地后可改变姿势');
    updateStance();canvas.focus({preventScroll:true});
  };
  if(new URLSearchParams(location.search).has('inspect')){
    if(drift.preview)window.driftStep=drift.preview;
    if(new URLSearchParams(location.search).get('qa')==='hydro'&&window.parent!==window)window.raftStep=rafting.preview;
    const point=b=>b&&{x:b.x,y:b.y,z:b.z};
    window.villageStatus=()=>({
      drift:drift.status,
      rafting:rafting.status,
      race:race?.status,
      atlas:atlas.status(),cave:journeys.cave.active?journeys.cave.status():null,skills:battleSkills.status,
      sky:{hour:climate.state.hour,day:climate.state.day,sun:climate.state.sun.alt,moon:climate.state.moon?.alt,cloud:climate.state.cloud,wind:climate.state.wind,night:air.uNight.value,lamp:air.uLamp.value,moonPower:air.uMoonPower.value,
        meteor:air.uMeteorHead.value.w,fireworks:fireworks?.active?fireworks.elapsed:null,
        display:fireworks?.mode,drones:fireworks?.droneCount},strike:danger.status,
      basketball:basketball?.status,ride:rides?.status,realm:journey?.status,snow:snow.status,water:water.status,
      comparison:registration.id,hosts:hosts.status,gates:gateState(),facing:point(camera.getWorldDirection(V())),mode,time:elapsed,match,active:flight.active,site:guide.id,stance:walker.stance,gear:equipment.status,duel:duel.status,wildlife:wildlife.status,birds:birds.inspect(),pitch:walker.viewPitch,scopeFov:walker.scopeFov,flying:flight.state,
      locked:!!walker.viewLocked,viewYaw:walker.viewYaw,character:point(walker.position),speed:point(walker.velocity),heading:walker.heading,running:walker.running,
      roof:walker.onRoof,jumping:walker.airborne,under:terrain.roofAt(walker.position.x,walker.position.z),
      eye:point(camera.position),ground:walker.supportAt(walker.position.x,walker.position.z),fov:camera.fov,
      sound:audioWorld.status,calls:renderer.info.render.calls,roofStats:terrain.roofAt.stats,shadows:rides.active?vehicleShadows.stats:drawShadows.stats,
    });
  }
  $('#fly').onclick=flightToggle;
  $('#heading-lock').onclick=toggleLock;
  $('#jump-open').onclick=openMap;
  $('#hunt-guide').onclick=()=>{openMap();if(picker.active)picker.focusHunt()};
  simulateWorld=createRigidWorld({scene,ground,stairPoint});
  await step('events',.955,'正在准备光影');
  resize();
  setMode(0);
  window.addEventListener('guanshan-storm-view',()=>observeClouds());
  window.addEventListener('guanshan-star-view',()=>{
    if(duel?.active||basketball?.active||picker.active)return;
    const leave=starReturn||starOrigin||rememberView()||(()=>{setMode(0);history.replaceState(null,'',location.pathname+location.search)});
    starOrigin=null;
    if(!$('#climate').hidden)$('#shutWeather').click();
    setMode(0);
    starReturn=leave;
    air.uStargazing.value=1;
    watchSky('stars');
    $('#stars-back').hidden=false;
  });
  $('#stargaze-mode').onchange=e=>watchSky(e.target.value);
  $('#firework-mode').onchange=()=>{
    if(fireworks?.active){audioWorld.stopFireworks();showFireworks(true)}
  };
  $('#fireworks').onclick=()=>{
    if(!starReturn)return;
    if(!fireworks?.active&&$('#stargaze-mode').value!=='stars')watchSky('stars');
    if(!fireworks?.active&&air.uNight.value<.22)$('#watchStars').click();
    showFireworks(!fireworks?.active);
  };
  $('#stars-back').onclick=()=>{
    showFireworks(false);
    const restore=starReturn;
    $('#stars-back').hidden=true;starReturn=null;air.uStargazing.value=0;
    restore?.();
  };
  function observeClouds(){
    if(duel?.active)return;
    setMode(0);
    const target=V(0,25,0);
    lens.activate(target);distance=47;tilt=-.309;azimuth=-.58;zoom=1.37;
    $('.tip span').textContent='拖动环顾 · 天气面板可调风向与风速';
    pose();
  }
  gallery=createGallery({scene,focus:focusSite,remember:rememberView,reset:()=>setMode(0),
    read:()=>({eye:camera.position.toArray(),target:lens.centre.toArray(),fov:2*Math.atan(zoom*Math.tan(39.2*pi/360))*180/pi}),
    dolly:(factor,x,y)=>magnify(factor,x,y,true)});
  $('#flora-open').onclick=()=>{
    guide.menu(false);
    gallery.open();
  };
  const anchor=(event)=>{
    if(rafting.active)return rafting.navigate(location.hash.slice(1));
    if(water.active)return water.keepRoute();
    if(battleSkills.visible)battleSkills.close();
    if(drift.active)return drift.keepRoute();
    if(duel.lobby.visible)duel.lobby.cancel();
    if(snow.active)return snow.navigate(snowTarget(location.hash.slice(1)));
    if(race?.active)return race.keepRoute();
    if(danger.active||journey.active){
      if(event?.oldURL)history.replaceState(null,'',event.oldURL);
      return;
    }
    if(duel.active) return duel.keepRoute();
    if(basketball?.active)return basketball.keepRoute();
    const key=location.hash.slice(1),at=views.findIndex(v=>v[0]===key);
    if(key==='plants'||key.startsWith('plant-')){
      if(rides.active)rides.stop();
      if(picker.active)picker.close();
      gallery.open(key==='plants'?'peach':key.slice(6),event?.oldURL?new URL(event.oldURL).hash:'');
      return;
    }
    if(gallery.active)gallery.close(false);
    if(key.startsWith('hunt-')&&outposts.some(p=>p.kind===key.slice(5)))return huntPost(key.slice(5));
    if(key==='drift'){
      if(!goDrift(null,event?.oldURL?new URL(event.oldURL).hash:'')&&event?.oldURL)
        history.replaceState(null,'',event.oldURL);
      return;
    }
    if(!event&&(key==='atlas'||key==='river-map')){
      changeSky(elapsed,0,false);
      pose();render();
    }
    if(journeys.handle(key,event?.oldURL?new URL(event.oldURL).hash:undefined))return;
    if(isRaftRoute(key)){
      if(rides.active)rides.stop();
      return goRaft(key,event?.oldURL?rememberView(new URL(event.oldURL).hash):null);
    }
    if(isLakeRoute(key)){
      if(rides.active&&key!=='dragon-dive')rides.stop();
      return goLake(key,event?.oldURL?rememberView(new URL(event.oldURL).hash):null);
    }
    if(snowTarget(key)){
      if(!goSnow(null,event?.oldURL?new URL(event.oldURL).hash:'',snowTarget(key))&&event?.oldURL)
        history.replaceState(null,'',event.oldURL);
      return;
    }
    if(key==='race'){
      if(!goRace(null,event?.oldURL?new URL(event.oldURL).hash:'')&&event?.oldURL)
        history.replaceState(null,'',event.oldURL);
      return;
    }
    if(rideRoute(key))return transport(key);
    if(rides.active)rides.stop();
    if(key==='island'||key==='sky')return ascend();
    if(key==='thunder'){
      setMode(5);
      walker.dropAt(1.26,4.9,undefined,true,true);
      flight.start();
      document.querySelectorAll('.presets button')[3].click();
      $('#beckon').click();
      return;
    }
    if(key.endsWith('-air')&&findSite(key.slice(0,-4))?.aerial)return guide.visit(key.slice(0,-4),false,false);
    if(['basketball','stars','moon','galaxy','fireworks','random-fireworks','drones'].includes(key)){
      const origin=rememberView(event?.oldURL?new URL(event.oldURL).hash:'');
      return activity(key,origin);
    }
    const direct=directMatch(key);
    if (direct||key==='cs') {
      const previousHash = event?.oldURL ? new URL(event.oldURL).hash : '';
      if(!event&&(key==='cs'||key==='arena')){
        setMode(0);
        changeSky(elapsed,0,false);pose();render();
      }
      const before=rememberView(previousHash)||(()=>{history.replaceState(null,'',location.pathname+location.search);setMode(0)});
      if(key==='cs'||key==='arena')duel.choose(before,false,true);
      else duel.start(direct.n,before,direct.dragon?rides.suspend(true):null,direct.map);
      return;
    }
    registration.close();
    const plate=key==='sculta'?'8-2':key.startsWith('sculta-')?key.slice(7):'';
    if(registration.has(plate)){
      selectPhoto(views.findIndex(v=>v[0]===plate));registration.show(plate);return;
    }
    if(guide.visit(key))return;
    if(key==='guide'){guide.menu(true);return}
    if(at>=0)selectPhoto(at);else if(key==='clouds')observeClouds();else if(key==='terrain')terrainTour();else if(key==='roof'||key==='roof-flight'){
      setMode(5);walker.dropAt(1.26,4.9,undefined,true,true);
      if(key==='roof-flight')flight.start();
    }else if(key==='drop')openMap();else if(key==='fly'){setMode(5);flight.start();}else if(key==='portrait'){setMode(5);walker.togglePortrait(true);}else if(key==='orbit')setMode(0);else if(key==='path')setMode(4);else if(key==='person'&&modes.length>5)setMode(5)};
  anchor();window.addEventListener('hashchange',anchor);
  performance.mark('guanshan:route');
  frame(performance.now());
  boot.guard();
  $('main').hidden = false;
  loading.finish();
  window.addEventListener('resize', resize);
}
modes.forEach((el, i) => (el.onclick = () => setMode(i)));
$('#info').onclick = () => introduce(3);
$('#close').onclick = () => dialog.close();
dialog.onclick = (e) => {
  if (e.target === dialog && !dialog.matches(':hover')) dialog.close();
};
$('#auto').onclick = () => run(!auto);
$('#home').onclick = reset;
$('#plus').onclick = () => magnify(0.82);
$('#minus').onclick = () => magnify(1 / 0.82);
function hide() {
  if (duel?.active) return;
  document.body.classList.toggle('clean');
}
$('#hide').onclick = $('#restore').onclick = hide;
function fullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(() => {});
}
$('#full').hidden = !document.fullscreenEnabled;
$('#full').onclick = fullscreen;
document.onfullscreenchange = () => {
  const active = !!document.fullscreenElement;
  $('#full').title = active ? '退出全屏' : '全屏';
  $('#full').setAttribute('aria-label', $('#full').title);
  $('#full path').setAttribute(
    'd',
    active ? 'M8 3V8H3M21 8H16V3M3 16H8V21M16 21V16H21' : 'M3 9V4H8M16 4H21V9M3 15V20H8M16 20H21V15',
  );
};
for (let [selector, direction] of [
  ['#forward', 1],
  ['#back', -1],
]) {
  const btn = $(selector);
  btn.onpointerdown = (e) => {
    run(false);
    btn.setPointerCapture(e.pointerId);
    manual = direction;
    along += direction * 0.14;
  };
  btn.onlostpointercapture = () => (manual = 0);
  btn.onclick = (e) => {
    if (!e.detail) {
      run(false);
      along += direction * 0.55;
    }
  };
}
// Stop village shortcuts before the guide or equipment can consume them.
// Let the browser keep its own modified shortcuts and allow combat controls.
const villageShortcuts = new Set(['KeyV', 'KeyJ', 'KeyM', 'KeyB', 'KeyR', 'KeyH', 'Digit6']);
window.addEventListener('keydown', (e) => {
  // A direct vehicle/sky URL may receive a key before any pointer event.
  // Unlock here, before the active mode takes exclusive ownership of input.
  if(!e.repeat&&!e.metaKey&&!e.ctrlKey&&!e.altKey)audioWorld?.unlock();
  if(battleSkills?.key(e))return;
  if(drift?.active)return drift.key(e);
  if(journeys?.active)return;
  if(water?.active)return water.key(e);
  if(rafting?.active)return rafting.key(e);
  if(duel?.lobby.key(e))return;
  if(snow?.active)return snow.key(e);
  if(race?.active)return race.key(e);
  if(journey?.active)return journey.key(e);
  if(rides?.active)return rides.key(e);
  if(danger?.active){
    if(!e.metaKey&&!e.ctrlKey&&!['Tab','Enter','Space'].includes(e.code))e.preventDefault();
    e.stopImmediatePropagation();
    return;
  }
  if (!duel?.active || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code==='Escape'||e.key==='Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) duel.pause(true);
    return;
  }
  if (duel.frozen) {
    // Leave native Tab/Enter activation to the dialog. Ignore movement,
    // weapon and camera shortcuts until an explicit menu action.
    e.stopImmediatePropagation();
    if (e.code==='Space') e.preventDefault();
    return;
  }
  if (duel.mounted&&duel.key(e))return;
  // The movement handler consumes WASD during capture. Request the initial
  // lock here without eating or replaying that first movement.
  if (e.isTrusted && !e.repeat && /^(Key[WASDVCZRKQEX]|Digit[0-5]|Arrow(Up|Down|Left|Right)|Space)$/.test(e.code))
    equipment.engageMouse();
  if (!villageShortcuts.has(e.code)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.code==='KeyV'||e.code==='KeyR') {
    if(!e.repeat)duel.changeView(e.code);
    return;
  }
  if (!e.repeat && !duel.frozen && !equipment.open) notice('对战中 · 退出对战后可使用村庄功能');
}, true);
window.onkeydown = (e) => {
  if(rafting?.active)return;
  if(journeys?.active||$('main').hidden||e.target.tagName==='INPUT')return;
  if (!$('#light').hidden) {
    if (e.key === 'Escape') $('#light').click();
    return;
  }
  if (e.key === 'Escape' && match >= 0 && !document.body.classList.contains('clean')) {
    setMode(0);
    return;
  }
  if (
    (e.target.tagName === 'SELECT' && e.key.startsWith('Arrow')) ||
    dialog.open ||
    e.metaKey ||
    e.ctrlKey ||
    e.altKey
  )
    return;
  if (mode!==5&&['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)) {
    e.preventDefault();
    run(false);
    keys.add(e.code);
  }
  if (e.repeat||picker?.active) return;
  if (e.code === 'KeyR') reset();
  if(e.code==='KeyV'&&flight)flightToggle();
  if(e.code==='KeyI'&&rides&&!equipment?.open)transport();
  if(e.code==='KeyL')toggleLock();
  if(e.code==='KeyJ'||mode===5&&e.code==='KeyM')openMap();
  else if (e.code === 'KeyM') terrainTour();
  if (e.code === 'KeyH' || (e.key === 'Escape' && document.body.classList.contains('clean'))) hide();
  if (e.code === 'KeyF' && !loot?.take()) fullscreen();
  if (mode!==5&&e.code === 'Space' && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'SELECT') {
    e.preventDefault();
    run(!auto);
  }
  if(mode===5&&/^Digit[0-5]$/.test(e.code))return;
  if (/^Digit[1-6]$/.test(e.code)) setMode(Number(e.code.slice(-1)) - 1);
};
window.addEventListener('keyup',e=>{if(water?.active)water.key(e);else if(snow?.active)snow.key(e);else if(race?.active)race.key(e)},true);
window.onkeyup = (e) => keys.delete(e.code);
window.addEventListener('keyup',e=>{if(drift?.active)drift.key(e)},true);
window.addEventListener('keyup',e=>{if(rafting?.active)rafting.key(e)},true);
window.onblur = () => {
  keys.clear();
  manual = 0;
  fingers.clear();
};
function gap() {
  const [a, b] = [...fingers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
}
let didDrag = false,
  startPoint;
for (const surface of [canvas, ...spots.map((s) => s.el)]) {
  surface.onpointerdown = (e) => {
    if (journeys?.active||duel?.frozen) return;
    run(false);
    surface.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, e);
    didDrag = fingers.size > 1;
    startPoint = e;
  };
  surface.onlostpointercapture = (e) => fingers.delete(e.pointerId);
  surface.onpointermove = (e) => {
    if (duel?.frozen) return;
    const old = fingers.get(e.pointerId);
    if (!old) return;
    if (!didDrag && Math.hypot(e.x - startPoint.x, e.y - startPoint.y) < 4) return;
    didDrag = true;
    if (fingers.size === 2) {
      const dist = gap();
      fingers.set(e.pointerId, e);
      const [first,second]=[...fingers.values()];
      magnify(Math.max(1, dist) / Math.max(1, gap()),.5*(first.x+second.x),.5*(first.y+second.y));
    } else {
      if(mode!==5&&match<0&&!inside()&&(e.buttons===2||e.buttons===4||e.shiftKey)){
       [azimuth,tilt,distance]=lens.pan(e.x-old.x,e.y-old.y,distance);
       pose();
      }else turn(e.x - old.x, e.y - old.y);
      fingers.set(e.pointerId, e);
    }
  };
  surface.onwheel = (e) => {
    e.preventDefault();
    if(journeys?.active||duel?.frozen||equipment?.aiming)return;
    const delta=e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?innerHeight:1);
    magnify(Math.exp(clamp(delta*(e.ctrlKey?.009:.00155),-1.33,1.33)),e.clientX,e.clientY);
  };
}
canvas.oncontextmenu=e=>e.preventDefault();
canvas.ondblclick = e => {
  if(journeys?.active)return;
  // A click sequence can finish after the weapon has lowered or changed.
  // Deciding from the reticle alone let a shot call setMode(0) and end a match.
  if (duel?.active || (mode === 5 && equipment?.armed)) {
    e.preventDefault();
    return;
  }
  focusPoint(e.clientX, e.clientY);
};
start().catch((e) => {
  $('#loading')?.fail(e);
  console.error(e.stack);
});
