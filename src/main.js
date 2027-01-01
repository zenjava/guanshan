import {createOcean} from './features/ocean/application/ocean.js';
import {geography} from './world/ocean/domain/geography.js';
let ocean;
const oceanKeys=["ocean","sea-map","fleet","flotilla","boat","surf","dive","reef","trench"];
import {createVillagePeople,forEachSceneEnemy,nearestMaskedTarget} from './features/people/application/village-people.js';
import {buildingDamage} from './world/village/application/building-damage.js';
import {vegetationDamage} from './world/flora/application/vegetation-damage.js';
import {villageVisibility} from './world/graphics/village-visibility.js';
import {bindVillageKeys,bindVillagePointer} from './app/input/village-input.js';
import {publishKeyHints} from './engine/platform/browser/keyboard-bindings.js';
import {createVillageShortcuts} from './app/input/village-shortcuts.js';
import {bindSceneMenu} from './app/routing/scene-menu.js';
import {listedScenes} from './app/routing/scene-catalog.js';
import {createGestures} from './engine/runtime/gestures.js';
import {createTimeline} from './engine/core/timeline.js';
import {createFrameLoop} from './engine/runtime/frame-loop.js';
import {browserFrames} from './engine/platform/browser/timing.js';
import {createNavigation} from './app/routing/navigation.js';
import {createActivities} from './app/routing/activities.js';
import {buildLandscape} from './app/startup/build-landscape.js';
import {createGallery} from './features/gallery/application/gallery.js';
import {startup} from './app/startup/startup.js';
import {prepareCharacters,primeVisitor} from './app/startup/character-entry.js';
import * as T from 'three';
import { air,climate } from './world/weather/application/weather.js';
import {createRigidWorld} from './features/player/application/rigid.js';
import {createWalker} from './features/player/application/walker.js';
import {wayfinder} from './features/atlas/application/navigation.js';
import {geometryJobs} from './app/startup/geometry-jobs.js';
import {tourGuide} from './features/tour/application/guide.js';
import {bindChickEntrance} from '../chick/src/village.js';
import {createHeritageHosts} from './features/tour/application/heritage-hosts.js';
import {updateDoors,gateState} from './world/village/rendering/heritage-doors.js';
import {createWorldSystems} from './app/routing/world-systems.js';
import {createSkillSession} from './features/skills/application/skill-session.js';
import {createCourtPresence} from './features/basketball/application/court-presence.js';
import {createBattleSkills} from './features/skills/application/battle-skills.js';
import {thunderstorm} from './features/characters/domain/characters.js';
import {stormSettings} from './features/characters/ui/storm-settings.js';
import {createThorStorm} from './features/characters/application/thor-storm.js';
import {directMatch} from './features/arena/domain/arena-layouts.js';
import {isLake} from './world/water/domain/watershed.js';
import {createBasketball} from './features/basketball/application/basketball.js';
import {createFireworks} from './features/fireworks/application/fireworks.js';
import {stormDanger} from './world/weather/application/storm-danger.js';
import {lionGuide} from './features/hunting/ui/lion-guide.js';
import {lootUi} from './features/hunting/ui/loot-ui.js';
import {updateCanola} from './world/flora/rendering/canola.js';
import {findSite} from './features/tour/application/tour-places.js';
import {orientStars} from './world/weather/domain/night-ephemeris.js';
import {createWildlife} from './features/hunting/application/wildlife.js';
import {inRange,outposts} from './features/hunting/domain/wildlife-range.js';
import {cameraHandoff} from './features/player/rendering/camera-handoff.js';
import {swordFlight} from './features/player/application/sword.js';
import {reliefHeight} from './world/terrain/application/relief.js';
import {mooring} from './world/ocean/domain/berths.js';
import {dropMap} from './features/tour/ui/cartography.js';
import {inspector} from './features/player/rendering/focus.js';
import {createVillageRenderer} from './app/startup/village-renderer.js';
import {shadowRegion} from './world/graphics/shadow-region.js';
import {rideShadow} from './features/rides/rendering/ride-shadow.js';
import {arenaRidge} from './features/arena/rendering/arena-ridge.js';
import {arenaCover} from './features/arena/rendering/arena-cover.js';
import { scene, V, pi, tau } from './world/graphics/model.js';
import { views, album } from './features/tour/ui/photos.js';
import {photoRegister} from './features/tour/ui/photo-register.js';
import {soundWorld} from './app/audio/soundscape.js';
import { creek,birds, animate, walkingPose, stages, ground, walkLane, stairPoint } from './world/terrain/application/land.js';
const $ = (s) => document.querySelector(s),
  canvas = $('canvas'),
  dialog = $('dialog'),
  modes = [...document.querySelectorAll('nav button')];
const shortcuts = createVillageShortcuts();
publishKeyHints(shortcuts);
let skillSession;
const walkKey = e => shortcuts.control(e,'walk');
const flightKey = e => shortcuts.control(e,'flight');
const walkScope = () => equipment?.travellingGear.form?.basic ? 'walk:armed' : 'walk';
function keyHint(id) {
  return shortcuts.label(id,walkScope());
}
const camera = new T.PerspectiveCamera(39, 1, 0.055, 7200),
  clamp = T.MathUtils.clamp;
const handoff=cameraHandoff(camera);
const lens=inspector(camera,canvas,(u,v)=>render.pick(u,v));
let drawVillageScene,gallery,guide,equipment,wildlife,people,plantTick,loot,duel,hosts,drawShadows,drawArena,drawRide,basketball,starOrigin,starReturn;
let fireworks,danger,rides,journey,activities,battleSkills,atlas,journeys;
let world,court,thorStorm;
const gated=()=>activities?.active||journeys?.active||world?.occupied||danger?.active||picker?.active||dialog.open||!$('#light').hidden;
function clearPanels(){
  guide?.reset();equipment.cancel();handoff.cancel();keys.clear();gestures.clear();
  if(!$('#climate').hidden)$('#shutWeather').click();
  if(!$('#sound-panel').hidden)$('#sound-close').click();
  court?.hide();
}
let spring;
const plantDamage=vegetationDamage(scene), buildings=buildingDamage(scene);
function landscapes(dt){
  const shifting=buildings.update(dt);
  if(shifting)renderer.shadowMap.needsUpdate=true;
  plantDamage.update(dt);
  spring.orchards.update(dt,timeline.elapsed);
  spring.bamboo.update(dt,timeline.elapsed);
  updateCanola(camera,!duel?.active&&!basketball?.active);
  return shifting;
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
  auto = false;
const timeline = createTimeline();
const loop = createFrameLoop(browserFrames, timeline, () => world.paused || battleSkills.visible, stepWorld);
const keys = new Set(),
  gestures = createGestures({
    zoom:magnify,
    drag(dx,dy,e){
      if(mode!==5&&match<0&&!inside()&&(e.buttons===2||e.buttons===4||e.shiftKey)){
        [azimuth,tilt,distance]=lens.pan(dx,dy,distance);
        pose();
      }else turn(dx,dy);
    },
  }),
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
  if(mode===5){ocean?.stop();if(flight?.active)flight.stop();walker.reset();}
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
  resizeDevice(w,h,devicePixelRatio);
  camera.aspect = w / h;
  activities?.resize();
  world?.resize();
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
  if(activities?.active||journeys?.active||danger?.active||world?.occupied)return;
  ocean?.stop();ocean?.close();
  if(rides?.active)rides.stop();
  court?.hide();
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
    $('#lake-open .scene-name').textContent='青潭';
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
    $('.tip span').textContent=movementTip();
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
    if (!e.detail || !gestures.dragged) introduce(i);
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
 run(false);keys.clear();gestures.clear();
 court?.hide();
 picker.begin();
}
function flightToggle(){
  if(duel?.active)return;
  ocean?.stop();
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
let resizeDevice, pacing, firstVillageFrame=true;
function enterCourt(origin){
  const restore=origin||rememberView();
  if(dialog.open)dialog.close();
  if(!$('#light').hidden)$('#light').click();
  if(!$('#climate').hidden)$('#shutWeather').click();
  if(!$('#sound-panel').hidden)$('#sound-close').click();
  setMode(0);
  equipment.update(0,timeline.elapsed);
  gestures.clear();pacing.clear();anchored=false;
  return ()=>{
    loop.reset();
    camera.near=.055;camera.up.set(0,1,0);
    canvas.focus({preventScroll:true});
    if(restore)restore();
    else guide.visit('court-ground',true);
    anchored=false;renderer.shadowMap.needsUpdate=true;
  };
}
const peopleView=V(), peopleGround=V();
function peopleAt(t, focus, map, step) {
  camera.getWorldDirection(peopleView);
  people.update(t,map,focus,Math.atan2(peopleView.x,peopleView.z),step);
}
function drawCourt(dt,elapsed){
  const courtFocus=court.focus;
  changeSky(elapsed,dt,false);
  basketball.illuminate();
  peopleAt(elapsed,courtFocus,'basketball',basketball.crowdStep);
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
    loop.pause();
    pacing.clear();
    resetInput();
  } else loop.resume();
  audioWorld.pause(on);
}
function stepSkills(dt) {
  thorStorm.advance(dt);
  battleSkills.update(dt);
}
function stepWorld(now,hidden){
  if(activities.active){
    const dt=timeline.take(now);
    journeys.tick(false,false);
    activities.tick(dt,hidden);
    return;
  }
  if(journeys.active){
    const dt=timeline.take(now,.12);
    journeys.tick(false,false);
    stepSkills(hidden||!journeys.cave.active?0:dt);
    if(!hidden&&journeys.cave.active)journeys.cave.frame(dt,timeline.advance(dt),render);
    return;
  }
  const owner=world.current;
  if(owner?.frame||picker?.active)journeys.tick(false,false);
  if(owner?.ownClock)return owner.frame(now,0,hidden);
  // A deferred aiming frame must not consume any simulation time.
  if(owner?.busy?.(timeline.interval(now)))return;
  const dt=timeline.take(now,mode===5?.19:.08);
  stepSkills(hidden||picker?.active||equipment.open?0:dt);
  if(owner?.frame)return owner.frame(now,dt,hidden);
  if(picker?.active){audioWorld?.step(dt,true);picker.redraw();return;}
  if (!dialog.open && !$('#scene-menu').open && $('#light').hidden && !hidden) {
    timeline.advance(dt);
    if(danger.active){
      danger.update(dt);
    }else if(owner?.pilot?.(dt,timeline.elapsed)){
      // The vehicle may have handed control to a different scene mid-step.
      if(activities.active)return;
    }else if(mode===5){
      updatePlayerCamera(dt);
    }else{
      updateTourCamera(dt);
    }
    drawVillage(dt);
  }
}
function updatePlayerCamera(dt){
  const elapsed=timeline.elapsed;
  equipment.beforeCamera(dt);
  handoff.restore();
  if(flight?.active){
    const before=flight.state;
    const leaving=!before.direct&&before.vy<.35;
    if(leaving){lastEye.copy(camera.position);lastQuat.copy(camera.quaternion);lastFov=camera.fov;}
    flight.update(dt,elapsed);
    if(!flight.active&&leaving){
      camera.position.copy(lastEye);camera.quaternion.copy(lastQuat);camera.fov=lastFov;
      handoff.start(.48);
      walker.update(0,elapsed,air);
    }
  }else if(!duel.frozen&&(duel.active||!ocean.pilot(dt)))walker.update(dt,elapsed,air);
  handoff.finish(dt);
  updateStance();
  camera.near=walker.portrait?.055:flight?.active?.19+.36*T.MathUtils.smoothstep(camera.position.y,240,1100):.095;
  camera.updateProjectionMatrix();
}
function updateTourCamera(dt){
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
function drawVillage(dt){
  const elapsed=timeline.elapsed;
  rides.updateEffects(dt);
  changeSky(elapsed,dt,match===6);
  if(fireworks?.active){
    fireworks.update(dt);
    if(!fireworks.active||!starReturn||air.uNight.value<.22)showFireworks(false);
  }
  ocean.update(dt,mode===5&&!duel.active&&!rides.active);
  const height=camera.position.y;
  scene.fog.density=Math.min(scene.fog.density,air.uHazeDensity.value*2.85);
  if(height>20)scene.fog.density=T.MathUtils.lerp(scene.fog.density,air.uHazeDensity.value*1.05,T.MathUtils.smoothstep(height,20,165));
  const localShadow=stableShadows(elapsed,rides.active?rides.shadowGroup.position:null);
  if(firstVillageFrame)performance.mark('guanshan:simulate');
  simulateWorld(mode===5?walker:null);
  wildlife.update(dt,elapsed);
  const position = (rides.active ? rides.shadowGroup?.position : walker.position) ?? walker.position;
  const personMap = duel.active || !terrain.isVillagePoint(position.x,position.z) ? null : inRange(position.x,position.z) ? 'hunt' : 'world';
  let personFocus = null;
  if (personMap && mode===5) {
    if (!flight.active && !rides.active) personFocus=position;
    else {
      const floor=terrain.ground(position.x,position.z);
      if (position.y-floor<22) personFocus=peopleGround.set(position.x,floor,position.z);
    }
  } else if (personMap && !inside() && camera.position.distanceToSquared(lens.centre)<48 ** 2) {
    const {x,z}=lens.centre;
    personFocus=peopleGround.set(x,terrain.ground(x,z),z);
  }
  peopleAt(elapsed,personFocus,personMap);
  plantTick?.(elapsed,camera);
  const stableBuildings=!landscapes(dt);
  updateDoors(dt,camera,walker);
  animate(elapsed, camera);
  world.updateCombat(dt,elapsed,guide.open||!$('#climate').hidden||!$('#sound-panel').hidden||document.body.classList.contains('clean'));
  loot.update();
  hosts.update(dt,elapsed,mode,match);
  if(mode===5&&!duel.active&&!danger.active&&!rides?.active)court.update();
  const outdoors=mode===5&&!duel.active&&!danger.active&&!rides.active&&!guide.open&&!equipment.open&&!document.body.classList.contains('clean');
  const byHunt=outdoors&&!flight.active&&inRange(walker.position.x,walker.position.z,-1);
  huntCompass.update(byHunt,wildlife);
  journeys.tick(outdoors&&flight.active,outdoors&&!flight.active);
  audioWorld.step(dt,danger.active,null,ocean.audioState());
  if(firstVillageFrame){
    firstVillageFrame=false;
    performance.mark('guanshan:draw');
  }
  if(rides.active)drawRide(rides.shadowGroup,elapsed,localShadow&&stableBuildings,rides.shadowRadius);
  else drawShadows(duel.active?drawArena:drawVillageScene,walker.position,elapsed,localShadow&&stableBuildings,
    mode===5&&!duel.active&&stableBuildings?people.shadowPositions:undefined);
  world.afterDraw();
}
const huntCompass=lionGuide($('#hunt-nav'));
let previousStance,byLake=false;
function updateStance(){
 const near=!flight.active&&!duel.active&&isLake(walker.position.x,walker.position.z,5);
 if(near!==byLake){
   byLake=near;
   $('#lake-open .scene-name').textContent=near?'下水游泳':'青潭';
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
 $('.tip span').textContent='拖动环视 · 滚轮聚焦 · '+keyHint('scene:guide')+' 村落导览';
 pose();
}
function enterWalk(){
 court?.hide();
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
    keys.clear(); gestures.clear(); manual=0;
    if(saved.mode===5&&mode!==5)setMode(5);
    // Equipping normally leaves the portrait camera. Do it before restoring
    // that camera, and retain the item stowed during flight or a site tour.
    if (kind !== 'none') equipment.equip(kind);
    // Keep the village player out of the arena even when the visible
    // return camera belongs to a building or an aerial view.
    restoreWalker();
    showHeadingLock(walker.viewLocked);
    if (saved.mode === 5) {
      if (restoreFlight) restoreFlight(timeline.elapsed);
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
 if(ready){people.arrive();resumeVillage()}
 return ready;
}
function huntPost(zone){
 enterWalk();
 if(['none','sword'].includes(equipment.status.kind))equipment.equip('bow');
 if(!goHunt(zone)){notice('落点暂不可用，请在地图中选附近空地');return}
 huntCompass.arrive(zone);
 history.replaceState(null,'',location.pathname+location.search+(zone==='camp'?'#hunt':'#hunt-'+zone));
 equipment.aim(true);
}
function resetInput(){
  keys.clear();gestures.clear();manual=0;
}
function resumeVillage(focus=true){
  anchored=false;renderer.shadowMap.needsUpdate=true;loop.reset();
  if(focus)canvas.focus({preventScroll:true});
}
function home(){
  setMode(0);history.replaceState(null,'',location.pathname+location.search);
}
function activity(id,origin){
 if(oceanKeys.includes(id))return ocean.go(id);
 if(activities.active)return;
 const item=activities.resolve(id);
 if(duel?.active||basketball?.active)return;
 if(!item?.beforeMap&&journeys.handle(id,undefined,origin))return;
 if(item)return activities.enter(id,{origin});
 if(world.resolve(id))return world.enter(id,{origin});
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
  const loading=$('#loading'),boot=startup(loading);
  let jobs;
  try {
    jobs=geometryJobs(loading);
    await startVillage(loading,boot,jobs);
  } catch(error) {
    loop.pause();
    throw error;
  } finally {
    jobs?.close();
    boot.close();
  }
}
async function startVillage(loading,boot,jobs){
  const {step}=boot;
  await step('boot',.61,'正在准备三维场景');
  const beforeActors=prepareCharacters();
  // Fallback fonts already fit the UI. A failed or slow optional typeface
  // must not prevent geometry or the first interaction from becoming ready.
  document.fonts?.load('40px brush', '观山村番仔楼').catch(()=>{});
  const closeups=new Set(['peach-flower','sakura-flower','lily']);
  const focusDistance=()=>mode===0&&lens.active&&(gallery?.active||closeups.has(guide?.id))?distance:0;
  function thunderTarget(stage, from, excluded, range) {
    const opponent = stage === scene ? duel?.lightningTarget(from,thunderstorm.damage,excluded,range)
      : journey?.lightningTarget(stage,from,thunderstorm.damage,excluded,range);
    const masked = nearestMaskedTarget(stage,from,excluded,range);
    return opponent && (!masked || opponent.distance <= masked.distance) ? opponent : masked;
  }
  let stormFrame;
  const view=createVillageRenderer({canvas,camera,scene,boot,lamp:air.uLamp,focusDistance,
    stormFrame(stage,lens) {
      thorStorm?.frame(stage,lens);
      return stormFrame?.(stage,thorStorm?.status?.age,thorStorm?.light);
    }});
  const {hemi}=view;
  resizeDevice=view.resize;
  ({renderer,sun,pacing}=view);
  render=(lens=camera,stage=scene,visibility)=>{
    const restore=battleSkills?.prepareRender(stage,lens);
    try { return view.render(lens,stage,visibility); }
    finally { restore?.(); }
  };
  render.pick=view.render.pick;
  await step('renderer',.64,'正在准备村庄材质');
  const landscape=await buildLandscape({boot,renderer,camera,sun,hemi,jobs,danger:()=>danger});
  ({changeSky,stormFrame,terrain,atlas,plantTick,spring}=landscape);
  plantDamage.configure(terrain.ground,air);
  drawShadows=shadowRegion(scene,renderer,sun);
  const visibility=villageVisibility(scene,atlas.mountains);
  drawVillageScene=()=>render(camera,scene,visibility);
  const ridge=arenaRidge(scene,terrain,sun);
  const cover=arenaCover(scene);
  const drawField=()=>cover(camera,render);
  const vehicleShadows=rideShadow(scene,renderer,sun,camera);
  drawRide=(group,t,local,radius)=>vehicleShadows(drawField,group,t,local,radius);
  drawArena=()=>ridge(camera,drawField);
  const marineGeo=geography(terrain,{relief:reliefHeight});
  mooring(terrain);
  await beforeActors(loading,renderer,boot.guard);
  walker=createWalker({scene,camera,canvas,ground:terrain.ground,roofAt:terrain.roofAt,isBlocked:terrain.isBlocked,stairPoint,walkLane,walkingPose,stages,walkKey});
  ocean=createOcean({geo:marineGeo,scene,terrain,camera,walker,air,climate,enterWalk,notice,openMap:()=>journeys.open(),unlockAudio:()=>audioWorld.unlock()});
  await step('walker',.928);
  picker=dropMap({geo:marineGeo,ocean,scene,walker,renderer,render,terrain,mapKey:e=>shortcuts.action(e,walkScope())==='map',onHunt:huntPost,onWater:entry=>activities.enter('swim',{entry}),onVisit:id=>guide.visit(id,true),onOpen:()=>{keys.clear();manual=0},onDrop:(delta,marineMessage)=>{
    anchored=false;loop.reset();canvas.focus({preventScroll:true});
    notice(marineMessage||(walker.onRoof?'已降落在屋顶 · '+keyHint('jump')+' 跳跃 · '+keyHint('flight')+' 起飞':delta<.6?'已落地 · 按住 '+keyHint('sprint')+' 跑步':'已落在附近可站立的地面 · 偏移 '+delta.toFixed(1)+' 米'));
  }});
  people=createVillagePeople({scene,camera,walker,terrain});
  flight=swordFlight({scene,walker,camera,terrain,people,notice,canvas,flightKey,movementTip,keyHint,silent:()=>audioWorld.silent,onAscend:()=>world.enter('sky'),onLand:()=>handoff.cancel()});
  audioWorld=soundWorld({camera,walker,flight,terrain,creek});
  performance.mark('guanshan:flight');
  basketball=createBasketball({scene,camera,audio:audioWorld,enter:enterCourt,night:()=>air.uNight.value});
  const playHere=$('#court-play');
  court=createCourtPresence(on=>{playHere.hidden=!on},basketball,walker,flight,()=>equipment.open||equipment.aiming||
    guide.open||dialog.open||!$('#climate').hidden||!$('#sound-panel').hidden);
  playHere.onclick=()=>activity('basketball');
  guide=tourGuide({focus:focusSite,walk:arrive,close:()=>setMode(0),activity,listedScenes,guideKey:()=>keyHint('scene:guide'),blocked:()=>!!activities?.current?.blocksGuide||!!world?.current,
    rememberAim:()=>equipment?.aiming?rememberView():null});
  performance.mark('guanshan:guide');
  wildlife=createWildlife({scene,terrain,walker,camera,notice});
  birds.connect(wildlife,terrain.ground);
  await step('actors',.94,'正在准备游览路线');
  const sessionPorts={
    notice,blocked:gated,clearPanels,walk:enterWalk,snapshot:rememberView,
    hash:()=>location.hash,replace:url=>history.replaceState(null,'',url),
    skills:stepSkills,advance:timeline.advance,
  };
  ({world,duel,equipment,rides,journey,people}=createWorldSystems({
    scene,camera,canvas,renderer,render,terrain,air,walker,flight,wildlife,birds,basketball,people,
  },{
    ...sessionPorts,audio:audioWorld,pacing,pauseWorld,goHunt,drawCourt,walkKey,
    gearChanged:()=>sceneMenu.refresh(),
    goBirds:()=>guide.visit('sky-hunt',true),water:id=>activities.enter(id),
    gearBlocked:()=>mode!==5||flight.active||activities?.current?.blocksEquipment||danger?.active||
      picker.active||dialog.open||guide.open||!$('#light').hidden||!$('#climate').hidden||!$('#sound-panel').hidden,
    invalidateRide(){vehicleShadows.invalidate();renderer.shadowMap.needsUpdate=true},
    returnRideHome(){
      document.body.classList.remove('clean');
      home();
      resumeVillage();
      loop.pause();
      loop.resume();
    },
    resetFlight(){keys.clear();gestures.clear();loop.reset()},
    primeArena(){setMode(0);changeSky(timeline.elapsed,0,false);pose();render()},
    arenaHome(){history.replaceState(null,'',location.pathname+location.search);setMode(0)},
    drawLow(dt){
      changeSky(timeline.elapsed,dt,false);
      stableShadows(timeline.elapsed);
      plantTick?.(timeline.elapsed,camera);landscapes(dt);
      animate(timeline.elapsed,camera);
      drawShadows(render,walker.position,timeline.elapsed,false);
    },
  }));
  $('#ride-open').onclick=()=>world.enter('rides');
  $('#ascend').onclick=()=>world.enter('sky');
  activities=createActivities({
    canvas,renderer,render,scene,camera,audio:audioWorld,air,people,
    surface(p,dt,t){
      changeSky(t,dt,false,true);stableShadows(t,p);
      peopleAt(t,p,'waterfront');
      plantTick?.(t,camera);landscapes(dt);animate(t,camera);render();
    },
  },{
    ...sessionPorts,rides,walker,resetInput,resume:resumeVillage,home,resetMode:()=>setMode(0),time:()=>timeline.elapsed,
  });
  activities.bind(id=>$('#'+id+'-open'),()=>mode===5&&byLake?walker.position.clone():null);
  bindChickEntrance($('#chick-open'));
  journeys=wayfinder({ocean,camera,terrain,walker,flight,notice,visit:guide.visit,
    goSnow:()=>activities.enter('snow'),goLake:()=>activities.enter('lake'),goRaft:()=>activities.enter('raft'),
    walk:enterWalk,clear:clearPanels,reset:()=>setMode(0),snapshot:rememberView,
    blocked:()=>gated()||!!rides.active,back(){resetInput();resumeVillage()},
  });
  danger=stormDanger({camera,walker,terrain,flight,canvas,notice,
    allowed:()=>mode===5&&!world.current&&!picker.active&&!dialog.open&&!guide.open&&
      !equipment.open&&$('#light').hidden&&$('#climate').hidden&&$('#sound-panel').hidden,
    enter(){
      if(duel.active||basketball.active||picker.active)return;
      if(mode!==5)setMode(5);
      if(walker.portrait)walker.togglePortrait(false);
      guide.reset();
    },
    cancelActions(){
      equipment.cancel();handoff.cancel();keys.clear();gestures.clear();manual=0;
      court?.hide();
      if(!$('#climate').hidden)$('#shutWeather').click();
    },
  });
  duel.attach(equipment);
  const lightPanel=$('#light'),weatherPanel=$('#climate'),soundPanel=$('#sound-panel');
  const session=createSkillSession({
    world,activities,journeys,duel,rides,journey,equipment,walker,flight,pauseWorld,scene,camera,
    focus:()=>canvas.focus({preventScroll:true}),
    blocked:()=>danger.active||picker.active||dialog.open||ocean?.atHelm, floorAt:terrain.ground,coastStage:()=>ocean?.skillStage,
    villageMode(allowHiddenHud){
      if(equipment.open||guide.open||gallery?.blocked||!lightPanel.hidden||
        !weatherPanel.hidden||!soundPanel.hidden||(!allowHiddenHud&&document.body.classList.contains('clean')))return '';
      return mode===5&&walker.active?(flight.active?'fly':'hunt'):'scenic';
    },
  });
  skillSession=session;
  const stormDomain=stormSettings(weatherPanel,$('#weather'),()=>walker.avatar==='thor',()=>thorStorm.status);
  thorStorm=createThorStorm({weather:landscape,target:thunderTarget,domain:stormDomain,
    liveStage:session.combatStage,announce:notice,
  });
  function stageEnemies(slot) {
    const list=[];
    const add=enemy=>list.push(enemy);
    forEachSceneEnemy(slot.scene,add);
    const practice=slot.provider?.pick?.();
    if(practice?.hit)list.push({id:practice.id??practice.name,p:practice.point,hp:1,
      hurt:()=>({hit:practice.hit(practice.point.clone())})});
    if(slot.scene===scene)duel.forEachSkillEnemy(add);
    else journey.forEachSkillEnemy(slot.scene,add);
    if(slot.scene===scene && ['hunt','fly','dragon-hunt'].includes(slot.mode)) {
      for(const animal of wildlife.animals) {
        if(!animal.huntable||!animal.alive||!animal.root.visible)continue;
        const direction=V();
        list.push({id:animal.id,p:animal.point,get hp(){return animal.alive?1:0;},
          exposed(from) {
            const d=direction.subVectors(animal.point,from).length();
            return d<.02 || walker.clearance(from,direction.multiplyScalar(1/d),d)>=d-.05;
          },
          hurt:from=>wildlife.hit({kind:'knife',id:animal.id,point:animal.point,
            direction:direction.subVectors(animal.point,from)}),
        });
      }
    }
    return list;
  }
  battleSkills=createBattleSkills({scene,camera,canvas,walker,terrain,wildlife,birds,people,equipment,notice,session,stageEnemies,
    settings:sceneMenu.settings,
    summonStorm(seconds,stage) {
      if(!landscape.summonStorm())return false;
      if(stage.launch)stage.hammerTip=out=>equipment.form?.id==='mjolnir'
        ? equipment.model?.localToWorld(out.set(0,0,equipment.form.tip))
        : walker.weaponSocket.visible && walker.weaponSocket.getWorldPosition(out);
      thorStorm.start(stage);
      return true;
    }});
  hosts=createHeritageHosts({scene,camera,walker,terrain,canvas,guide,duel,equipment,flight,enterWalk});
  loot=lootUi({camera,walker,canvas,wildlife,equipment,notice});
  for(const key of ['crouch','prone'])$('#'+key).onclick=()=>{
    if(!walker.setStance(walker.stance===key?'stand':key))notice('落地后可改变姿势');
    updateStance();canvas.focus({preventScroll:true});
  };
  if(new URLSearchParams(location.search).has('inspect')){
    const drift=activities.resolve('drift').controller,rafting=activities.resolve('raft').controller;
    if(drift.preview)window.driftStep=drift.preview;
    if(new URLSearchParams(location.search).get('qa')==='hydro'&&window.parent!==window)window.raftStep=rafting.preview;
    const point=b=>b&&{x:b.x,y:b.y,z:b.z};
    window.villageStatus=()=>({
      ...activities.inspect(),ocean:ocean.status(),
      atlas:atlas.status(),cave:journeys.cave.active?journeys.cave.status():null,skills:battleSkills.status,
      sky:{hour:climate.state.hour,day:climate.state.day,sun:climate.state.sun.alt,moon:climate.state.moon?.alt,cloud:climate.state.cloud,wind:climate.state.wind,night:air.uNight.value,lamp:air.uLamp.value,moonPower:air.uMoonPower.value,
        storm:climate.state.storm,rainRate:climate.state.rainRate,summoned:climate.stormOverride,thorCast:thorStorm.status,
        meteor:air.uMeteorHead.value.w,fireworks:fireworks?.active?fireworks.elapsed:null,
        display:fireworks?.mode,drones:fireworks?.droneCount},strike:danger.status,
      basketball:basketball?.status,ride:rides?.status,realm:journey?.status,people:people.status,
      comparison:registration.id,hosts:hosts.status,gates:gateState(),facing:point(camera.getWorldDirection(V())),mode,time:timeline.elapsed,match,active:flight.active,site:guide.id,stance:walker.stance,gear:equipment.status,duel:duel.status,wildlife:wildlife.status,birds:birds.inspect(),pitch:walker.viewPitch,scopeFov:walker.scopeFov,
      flying:flight.state,
      locked:!!walker.viewLocked,viewYaw:walker.viewYaw,avatar:walker.avatar,animal:walker.animal,character:point(walker.position),speed:point(walker.velocity),heading:walker.heading,running:walker.running,human:walker.humanStatus,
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
  await landscape.materials?.complete;
  performance.mark('guanshan:materials');
  await step('events',.955,'正在准备光影');
  resize();
  setMode(0);
  window.addEventListener('guanshan-storm-view',()=>observeClouds());
  window.addEventListener('guanshan-star-view',()=>{
    if(duel?.active||basketball?.active||picker.active)return;
    const leave=starReturn||starOrigin||rememberView()||home;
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
  function openGallery(...args){
    // The exhibit includes exact totals for the entire map, including
    // remote habitats not yet visited by the player.
    atlas.preparePlants();
    wildlife.preparePlants();
    return gallery.open(...args);
  }
  $('#flora-open').onclick=()=>{
    guide.menu(false);
    openGallery();
  };
  sceneMenu.refresh();
  const viewsByKey=new Map(views.map(([key],i)=>[key,i]));
  const actions={
    clouds:observeClouds,terrain:terrainTour,drop:openMap,
    roof:()=>activity('roof'),'roof-flight':()=>activity('roof-flight'),fly:()=>activity('fly'),
    portrait(){setMode(5);walker.togglePortrait(true)},
    orbit:()=>setMode(0),path:()=>setMode(4),person(){if(modes.length>5)setMode(5)},
  };
  const route=createNavigation({
    activities,battleSkills,duel,world,gallery,openGallery,picker,rides,journeys,
    locked:()=>danger.active,replace:sessionPorts.replace,
    prime:()=>{changeSky(timeline.elapsed,0,false);pose();render()},
    hunt(key){
      if(!key.startsWith('hunt-')||!outposts.some(p=>p.kind===key.slice(5)))return false;
      huntPost(key.slice(5));
      return true;
    },
    visit:visitVillage,
  });
  function visitVillage(key,oldHash){
    if(oceanKeys.includes(key))return ocean.go(key);
    if(key==='thunder'){
      setMode(5);
      walker.dropAt(1.26,4.9,undefined,true,true);
      flight.start();
      document.querySelectorAll('.presets button')[3].click();
      $('#beckon').click();
      return;
    }
    if(key.endsWith('-air')&&findSite(key.slice(0,-4))?.aerial)return guide.visit(key.slice(0,-4),false,false);
    if(['stars','moon','galaxy','fireworks','random-fireworks','drones'].includes(key)){
      const origin=rememberView(oldHash??'');
      return activity(key,origin);
    }
    registration.close();
    const plate=key==='sculta'?'8-2':key.startsWith('sculta-')?key.slice(7):'';
    if(registration.has(plate)){
      selectPhoto(viewsByKey.get(plate)??-1);registration.show(plate);return;
    }
    if(guide.visit(key))return;
    if(key==='guide'){guide.menu(true);return}
    if(viewsByKey.has(key))return selectPhoto(viewsByKey.get(key));
    if(Object.hasOwn(actions,key))actions[key]();
  }
  route(location.hash.slice(1));
  window.addEventListener('hashchange',event=>route(location.hash.slice(1),event.oldURL));
  performance.mark('guanshan:route');
  await primeVisitor(renderer,walker.skillModel,camera,scene);
  boot.guard();
  loop.start();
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
function movementTip(flying = false) {
  if (innerWidth < 760) return flying ? '点落地按钮着陆 · 按住快降可控下降' : '摇杆行走 · 拖动转向';
  const primary = id => keyHint(id).split(' / ')[0];
  if (flying) return `${primary('lift')} 升 · ${primary('sink')} 降 · ${primary('liftFast')} 快升 · ${primary('sinkFast')} 快降 · ${primary('boost')} 加速 · ${primary('flight')} 落地`;
  const arrows = ['forward','left','back','right'].map(primary).join(' ');
  return `${arrows} 移动 · ${primary('sprint')} 跑步 · ${primary('jump')} 跳跃`;
}
const sceneMenu = bindSceneMenu({
  shortcuts,
  allowed:() => !$('main').hidden && !$('main').inert && !gated() && !world?.current && !duel?.lobby.visible && !equipment?.open,
  prepare() {
    resetInput();walker.clearInput();flight.clear();
    guide.menu(false);
  },
  follow(id) {
    if (location.hash==='#'+id) window.dispatchEvent(new HashChangeEvent('hashchange'));
    else location.hash=id;
  },
  skills:()=>battleSkills?.open(),
  pauseControls() {
    const current=skillSession?.getMode();
    if (!current || battleSkills.visible || equipment.open) return null;
    skillSession.pause(current);
    return ()=>skillSession.resume(current);
  },
  launch(id) {
    if (id === 'person') setMode(5);
    else activity(id);
  },
  refresh() {
    equipment?.refreshKeys?.();
    const hints = [
      ['#home','reset','重置视角'], ['#jump-open','map','在地图上选择人物落点'], ['#hunt-guide','map','查看动物分布与空投位置'],
      ['#heading-lock','lock','镜头跟随人物面向'], ['#hide','hide','隐藏界面'], ['#full','fullscreen','全屏'],
      ['#fly','flight',flight?.active?'立即落到正下方':'起飞'],
      ['#walker-jump','jump','跳跃'], ['#crouch','crouch','蹲下或起身'], ['#prone','prone','趴下或起身'],
      ['#flight-control [data-code="Space"]','lift','上升'], ['#flight-control [data-code="KeyQ"]','sink','按住下降'],
      ['#flight-control [data-code="KeyZ"]','liftFast','按住快速上升'], ['#flight-control [data-code="KeyB"]','sinkFast','按住快速下降'],
      ['#flight-control [data-code="ShiftLeft"]','boost','持续加速'],
    ];
    for (const [selector,id,text] of hints) {
      const button = $(selector);
      if (!button) continue;
      button.title = `${text} (${keyHint(id)})`;
      const aria = shortcuts.keys(id,walkScope()).map(code=>/^Shift(Left|Right)$/.test(code)?'Shift':code.replace(/(^|\+)(Key|Digit)/,'$1').replace(/^Numpad/,'NumPad'));
      button.setAttribute('aria-keyshortcuts',[...new Set(aria)].join(' '));
    }
    $('#hunt-guide kbd').textContent=keyHint('map');
    if (mode===5) $('.tip span').textContent=movementTip(flight?.active);
  },
});
bindVillageKeys({
  get audioWorld(){return audioWorld}, get battleSkills(){return battleSkills},
  get journeys(){return journeys}, get activities(){return activities},
  get duel(){return duel}, get world(){return world}, get danger(){return danger},
  get gallery(){return gallery},get avatar(){return walker?.avatar}, get match(){return match}, get mode(){return mode}, get picker(){return picker},
  get flight(){return flight}, get equipment(){return equipment},
  get loot(){return loot}, get auto(){return auto},
},{$,dialog,keys,run,reset,flightToggle,toggleLock,openMap,terrainTour,hide,fullscreen,setMode,resetInput,shortcuts,sceneMenu});
bindVillagePointer(canvas,[canvas,...spots.map(s=>s.el)],gestures,{
  blocked:()=>journeys?.active,frozen:()=>duel?.frozen,aiming:()=>equipment?.aiming,
  armed:()=>duel?.active || (mode===5 && equipment?.armed),
  stop:()=>run(false),zoom:magnify,focus:focusPoint,
});
start().catch((e) => {
  const screen=$('#loading');
  screen?.geometryWorker?.terminate();
  screen?.fail(e);
  console.error(e.stack);
});
