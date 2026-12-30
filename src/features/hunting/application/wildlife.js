// 在当地地形栅格的一片缓坡上设置游戏猎场。
// 动物的位置均为创作。村中的猫、鸡和松鼠只供观赏。
import * as T from 'three';
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js';
import { createHarvest } from './wildlife-harvest.js';
import { fieldDetail } from '../rendering/wildlife-field.js';
import { makeAnimal } from '../rendering/wildlife-mesh.js';
import { scene as village } from '../../../world/graphics/model.js';
import { plant, finishPlanting } from '../../../world/flora/rendering/understory.js';
import { tiles } from '../../../world/graphics/surfaces.js';

const { sin, cos, PI, atan2, hypot, min, max, abs, exp } = Math;
const { clamp, smoothstep } = T.MathUtils;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
import {gameSpecies,meadow,meadowHeight,huntingSpot,inRange,waterDistance,huntArea,huntRadius,outposts,populateRange,habitats,pond} from '../domain/wildlife-range.js';
import {ecology} from '../domain/wildlife-ecology.js';
import {createPond,pondLevel} from '../rendering/wildlife-pond.js';
export {huntingSpot};
export const animalsSpot = Object.freeze({ x: 0.08, z: 10.7 });
const species = {
  ...gameSpecies,
  squirrel: { name: '松鼠', target: 0.11, width: 0.044, depth: 0.088, walk: 0.6, run: 2.16, fear: 2.13 },
  cat: { name: '狸花猫', target: 0.19, width: 0.071, depth: 0.19, walk: 0.53, run: 1.94, fear: 1.21 },
  hen: { name: '母鸡', target: 0.23, width: 0.101, depth: 0.145, walk: 0.36, run: 1.65, fear: 1.73 },
};
// 各行末两列给出出生点两侧的活动半径。
// 前埕小动物沿石坪或矮墙活动。
const residents = [
  ['cat', 'court-cat', 4.21, 10.62, PI + 0.32, 1.02, 2.73, 0.57],
  ['hen', 'hen-1', -4.75, 10.32, 0.28, 0.96, 1.33, 0.57],
  ['hen', 'hen-2', -6.57, 11.03, -0.8, 0.86, 1.18, 0.48],
  ['hen', 'hen-3', 6.87, 10.12, 2.73, 0.73, 0.97, 0.4],
  ['squirrel', 'garden-squirrel', 4.98, 12.765, PI + 0.4, 1, 2.46, 0.023],
  ['pig', 'forest-boar', -412, -54.8, -0.13, 1.07, 10.6, 9.42],
  ['pig', 'forest-boar-2', -420.2, -57.9, 0.4, 0.86, 6.25, 5.87],
  ['hare', 'forest-hare', -408.99, -49.34, -2.72, 1.05, 6.75, 7.46],
  ['hare', 'forest-hare-2', -418.33, -51.98, -0.36, 1, 5.56, 6.97],
  ['hare', 'forest-hare-3', -404.62, -59.33, -2.75, 0.93, 4.29, 6.18],
];
const turn = (a, b, s) => a + clamp(atan2(sin(b - a), cos(b - a)), -s, s);
const near = (p, x, z) => hypot(p.x - x, p.z - z);
const seeded = (s) => () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
const dsq = (a, b) => a.distanceToSquared(b);
function plantEdge(scene, terrain) {
  if (scene !== village || !tiles.understory) return;
  // 林下植物沿用古厝周围的素材和风场。
  // 外围植被较高，中央留出观察动物的视线。
  const rand = seeded(8734);
  for (let i = 0; i < 427; i++) {
    const x = meadow.x + (rand() - 0.5) * 44,
      z = meadow.z + (rand() - 0.5) * 43;
    const r = hypot(x - meadow.x, z - meadow.z);
    if (r > 23 || (abs(x - meadow.x) < 1.66 && z > -57.2)) continue;
    const border = smoothstep(r, 10.5, 21),
      kind = rand();
    let id = 'grass_medium_02',
      size = 0.12 + rand() * 0.23;
    if (kind < 0.21 * border) {
      id = 'shrub_02';
      size = 1.14 + 1.56 * rand();
    } else if (kind < 0.45 * border) {
      id = 'shrub_03';
      size = 0.32 + 0.77 * rand();
    } else if (kind < 0.88 * border) {
      id = 'fern_02';
      size = 0.31 + 0.44 * rand();
    } else if (r < 12.5) size *= 0.45;
    plant(id, x, terrain.ground(x, z), z, size);
  }
  // Broken shrub lines leave a clear route between the entry and each
  // subject, without filling the watering hole with land plants.
  for(const spot of habitats)for(let j=0;j<34;j++){
    const t=j*2.39996+rand()*.36,r=10+9*rand();
    const x=spot.x+r*cos(t),z=spot.z+r*sin(t);
    if(!inRange(x,z,1)||waterDistance(x,z)<1.35||abs(x-meadow.x)<1.8)continue;
    if(near(spot.landing,x,z)<4||terrain.isBlocked(x,z))continue;
    if(habitats.some(h=>near(h,x,z)<7||near(h.landing,x,z)+near(h,x,z)<h.step+.81))continue;
    const id=j%7===0?'shrub_02':j%3?'grass_medium_02':'fern_02';
    plant(id,x,terrain.ground(x,z),z,id==='shrub_02'?.91+rand():.21+rand()*.38);
  }
  finishPlanting();
}
// 远处相机的平行光阴影可能只覆盖草地边缘。
// 脚底的接触阴影随动物移动和跳跃变化。
function contactMesh() {
  const n = 48,
    a = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const x = (2 * ((i % n) + 0.5)) / n - 1,
      z = (2 * (Math.floor(i / n) + 0.5)) / n - 1;
    a[4 * i] = a[4 * i + 1] = a[4 * i + 2] = 255;
    a[4 * i + 3] = max(0, 1 - x * x - z * z) ** 2 * 186;
  }
  const map = new T.DataTexture(a, n, n);
  map.needsUpdate = true;
  map.magFilter = T.LinearFilter;
  const mat = new T.MeshBasicMaterial({
    map,
    transparent: true,
    color: 0x2b241d,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -1,
  });
  return new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-PI / 2), mat);
}

export function createWildlife({ scene, terrain, walker, camera, notice }) {
  const animals = [],
    base = contactMesh();
  const harvest = createHarvest({ scene, terrain, walker });
  const foodWeb=ecology(animals,terrain,consumePrey,scatter);
  const meadowY=meadowHeight(meadow.x,meadow.z);
  // The reflection skyline samples the remote terrain and indexes many
  // distant cells. Build it only for cameras that can see the pond.
  let pondTick,planted=false;
  const pondBounds=new T.Sphere(V(pond.x,pondLevel(),pond.z),42);
  const clip=new T.Matrix4(),frustum=new T.Frustum();
  function pondSurface(){
    if(!pondTick){
      pondTick=createPond(scene,terrain);
      performance.mark('guanshan:pond');
    }
    return pondTick;
  }
  function plantMeadow(){
    if(planted)return;
    planted=true;
    plantEdge(scene,terrain);
    performance.mark('guanshan:meadow');
  }
  let clock = 0,
    score = 0;
  const renderGroup = new T.Group();
  renderGroup.name = '观山 · 村落与林间动物';
  const caster = new T.Raycaster();
  const support = (wild, x, z) => (wild ? terrain.ground(x, z) : walker.supportAt(x, z));
  const focus = (a) =>
    a.point.set(a.position.x, a.position.y + a.traits.target * a.scale + a.hop, a.position.z);
  function plantFeet(a, force = false) {
    const { x, z } = a.position;
    if (!force && a.lastAngle === a.angle && a.lastX === x && a.lastZ === z) return;
    a.lastAngle = a.angle;
    a.lastX = x;
    a.lastZ = z;
    let height = support(a.huntable, x, z);
    const c = cos(a.angle),
      s = -sin(a.angle);
    let rise = 0,
      roll = 0;
    if (a.huntable) {
      const len = 0.82 * a.traits.depth * a.scale;
      const A = terrain.ground(x + c * len, z + s * len),
        B = terrain.ground(x - c * len, z - s * len);
      const U = terrain.ground(x - s * len, z + c * len),
        W = terrain.ground(x + s * len, z - c * len);
      rise = atan2(A - B, len * 2);
      roll = atan2(W - U, len * 2);
      height = 0.34 * height + 0.33 * (A + B);
    }
    if(a.kind==='croc'){
      a.swim=smoothstep(pondLevel()-height,.12,.5)*(.999-smoothstep(waterDistance(x,z),1,1.1));
      a.swim=clamp(a.swim,0,1);
      height+=(pondLevel()-.36*a.scale-height)*a.swim;
      roll*=1-a.swim;rise*=1-a.swim;
    }
    a.position.y = height;
    a.root.rotation.set(roll, a.angle, rise, 'YZX');
    focus(a);
  }
  function reset(a, hold = 0) {
    a.position.set(a.home.x, 0, a.home.z);
    // 新个体不踩在尚未领取的猎物上。
    if (a.huntable)
      for (let i = 0; i < 10; i++) {
        if (!harvest.drops.some((d) => near(a.position, d.point[0], d.point[2]) < 1.32)) break;
        const r = 1.65 + 0.31 * i;
        a.position.set(a.home.x + r * cos(i * 2.4), 0, a.home.z + r * sin(i * 2.4));
      }
    a.angle = a.startAngle;
    a.speed = 0;
    a.desired = 0;
    a.phase = 0;
    a.hop = 0;
    a.strike=0;a.swim=0;a.drinking=0;
    if(a.hunt){a.hunt.prey=null;a.hunt.bite=0;a.hunt.chasing=false;a.hunt.state='巡游';}
    a.animationTime = a.seed;
    a.feeding = 0.2;
    a.alert = 0;
    a.goal.copy(a.home);
    a.until = clock + hold;
    a.alive = true;
    a.fleeUntil = 0;
    a.startleAt = Infinity;
    a.held = clock + hold;
    a.root.scale.setScalar(a.scale);
    a.root.visible = true;
    a.rig.visible = true;
    a.rig.material = a.normal;
    a.shadow.visible = true;
    plantFeet(a, true);
    pose(a, 0);
    a.previous.copy(a.point);
    a.elapsed = 0;
  }
  function pose(a, dt) {
    const active = a.speed > 0.08;
    const calm = clock >= a.fleeUntil;
    const feed = !active && calm && a.alert < 0.48 && !a.hunt?.prey && (!a.hunt||a.hunt.state==='进食') ? 1 : 0;
    a.feeding += (feed - a.feeding) * (1 - exp(-3.3 * dt));
    a.animationTime += dt;
    a.hop = a.scale * a.pose(a.animationTime, a.phase, a.speed, a.alert, a.feeding, a.strike, a.swim);
    a.shadow.material.opacity = (1 - smoothstep(a.hop, 0, 0.15)) * 0.75 * (1-a.swim);
    focus(a);
  }
  function spawn([kind, id, x, z, yaw, scale, dx, dz, zone='camp']) {
    const creature = makeAnimal(kind);
    const { root, rig } = creature;
    const traits = species[kind],
      seed = animals.length + 1;
    root.name = traits.name + ' · ' + id;
    root.visible = false;
    renderGroup.add(root);
    const shadow = base.clone();
    shadow.material = base.material.clone();
    shadow.position.y = 0.006;
    shadow.scale.set(traits.depth * 1.76, 1, traits.width * 1.82);
    shadow.name = '动物接地阴影';
    shadow.raycast = () => {};
    root.add(shadow);
    const a = {
      ...creature,
      id,
      kind,
      name: traits.name,
      traits,
      scale,
      seed,
      shadow,
      normal: rig.material,
      huntable: !!gameSpecies[kind], zone,
      home: V(x, 0, z),
      goal: V(),
      point: V(),
      previous: V(),
      dx,
      dz,
      startAngle: yaw,
      position: root.position,
      rand: seeded(57583 + seed * 569),
    };
    animals.push(a);
    foodWeb.join(a);
    reset(a, 2 + a.rand() * 4);
  }
  // The animals in the courtyard cast shadows in the opening shot.
  // Camp animals have their own seeds and are over 400 m away. Keep
  // their original spawn order but wait to skin them until a visitor
  // approaches (even a scoped camera only sees them out to 204 m).
  const locals=residents.findIndex(row=>gameSpecies[row[0]]);
  for(let i=0;i<locals;i++)spawn(residents[i]);
  performance.mark('guanshan:residents');
  let primary;
  function camp(){
    if(primary)return primary;
    for(let i=locals;i<residents.length;i++){
      spawn(residents[i]);
      const a=animals[animals.length-1];
      // Before the first view these residents never leave home. Their
      // original idle deadlines still run from the start of the scene.
      a.until-=clock;a.held-=clock;
      a.root.visible=false;
    }
    primary=animals[locals];
    return primary;
  }
  // Do not allocate any of the additional skeletons while exploring a
  // distant village, temple, ski run or the other self-contained scenes.
  let settled=false;
  function populate(){
    if(settled)return;
    camp();
    settled=true;
    for(const row of populateRange(terrain,seeded(81463)))spawn(row);
  }
  scene.add(renderGroup);
  const edgeDetail = fieldDetail(scene, terrain, meadow.x, meadow.z);
  function preparePlants(){
    plantMeadow();
    pondSurface();
    edgeDetail.prepare?.();
  }
  function prepareField(view){
    const eye=view.position;
    // The largest shrub range is 104 m times the 2.4x zoom cap,
    // plus the clearing radius, wind and cell padding.
    if(!planted&&(view.isOrthographicCamera||near(eye,meadow.x,meadow.z)<386))plantMeadow();
    if(!pondTick){
      view.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
      if(frustum.intersectsSphere(pondBounds))pondSurface();
    }
  }
  scene.userData.prepareField=prepareField;

  const cat = animals.find((a) => a.id === 'court-cat');
  // A mounted visitor uses the same clearing, but must not relocate the
  // walking avatar or reactivate an animal that is still down.
  function prepareAnimals(wild) {
    if(wild)populate();
    const target = wild ? camp() : cat;
    const current = target.alive ? target : animals.find((a) => a.huntable === wild && a.alive);
    for (const a of animals) {
      if (a.huntable === wild && a.alive && a.zone==='camp') reset(a, a === current ? 11 : 2.35 + 3.4 * a.rand());
    }
    return current;
  }
  function startVisit(wild, kind) {
    const site = wild ? huntingSpot : animalsSpot;
    const target = wild ? camp() : cat;
    const y = support(wild, site.x, site.z);
    if (walker.dropAt(site.x, site.z, y, false, true) === false) return false;
    const current = prepareAnimals(wild) || target;
    const p = focus(current),
      dx = p.x - site.x,
      dz = p.z - site.z;
    const eyeY = walker.stance === 'prone' ? 0.43 : walker.stance === 'crouch' ? 1.045 : 1.41;
    // 只有抵达时修正一次肩部镜头的视差。射击时不锁目标，也不再改变视线。
    // 对应 walker.follow 的站姿、手机肩距、30 米交会和锁头下的平行光轴。
    const range = hypot(dx, dz),
      dy = y + eyeY - p.y;
    const shoulder = wild && kind !== 'sniper' ? 0.42 * clamp((camera.aspect || 1) * 1.53, 0.6, 1) : 0;
    const side = walker.viewLocked ? shoulder : (shoulder * (30 - hypot(range, dy))) / (30 + 2.05);
    const shift = Math.asin(clamp(side / max(0.01, range), -0.99, 0.99));
    const yaw = atan2(dx, dz) + shift,
      pitch = atan2(dy, range * cos(shift));
    if (walker.faceView) walker.faceView(wild ? yaw : yaw + 0.323, wild ? pitch : 0.438);
    if(wild)notice?.('林间猎场 · 40 亩 · J 查看动物栖息地');
    if (!wild) notice?.('前埕 · 狸花猫、母鸡与墙头松鼠');
    return true;
  }
  function enterPost(zone,kind='bow'){
    if(zone==='camp')return startVisit(true,kind);
    const post=outposts.find(p=>p.kind===zone);
    if(!post)return false;
    populate();
    const {x,z}=post.landing;
    const y=terrain.ground(x,z);
    if(walker.dropAt(x,z,y,false,true)===false)return false;
    // Aim the arrival view once. Never bring an animal back to life or
    // reset the food chain when the visitor switches viewpoints.
    const a=animals.find(b=>b.zone===zone&&b.alive);
    const p=a?.point||V(post.x,terrain.ground(post.x,post.z)+.55,post.z);
    const {x:px,y:py,z:pz}=walker.position;
    const r=hypot(p.x-px,p.z-pz),shoulder=walker.viewLocked?0:kind==='sniper'?0:.42;
    const yaw=atan2(p.x-px,p.z-pz)+Math.asin(clamp(shoulder*(30-r)/32/max(.1,r),-.22,.22));
    const eye=walker.stance==='prone'?.43:walker.stance==='crouch'?1.045:1.41;
    walker.faceView?.(yaw,atan2(py+eye-p.y,r));
    if(a&&!a.hunt?.prey&&a.hunt?.state!=='进食'&&a.fleeUntil<=clock){
      a.held=clock+2.9;a.desired=0;
    }
    notice?.(post.name+' · '+post.animal+' · J 切换栖息地');
    return true;
  }
  function allows(a,x,z) {
    if(!inRange(x,z,a.traits.depth*a.scale+.06))return false;
    const d=waterDistance(x,z);
    if(a.kind==='croc')return d<1.42;
    return d>.87;
  }
  function scatter(a,source,time){
    if(a.fleeUntil>time+.47||a.hunt||!a.alive)return;
    a.held=0;a.drinking=0;a.fleeUntil=time+2.48;
    choose(a,true,source);
    if(!a.traits.herd)return;
    for(const b of animals)if(b!==a&&b.kind===a.kind&&b.alive&&near(b.position,a.position.x,a.position.z)<13&&b.fleeUntil<=time){
      b.held=0;b.drinking=0;b.fleeUntil=time+2.1+.36*b.rand();choose(b,true,source);
    }
  }
  function choose(a, panic = false, threat=walker.position) {
    const p = a.position,
      v = threat;
    const f = panic ? atan2(v.z - p.z, p.x - v.x) : a.angle;
    let best = -Infinity,
      candidateX = p.x,
      candidateZ = p.z;
    const r = a.rand;
    for (let i = 0; i < 10; i++) {
      const b = f + (r() - 0.5) * (i < 6 ? (panic ? 1.81 : 3.53) : 6.28);
      const len = panic
        ? a.huntable
          ? 4.6 + r()*max(4,a.traits.run*1.53)
          : 1.28 + r() * 2.56
        : a.huntable
          ? 1.12 + r() * (3.46+a.traits.walk*3.47)
          : 0.39 + r() * 1.75;
      const x = clamp(p.x + cos(b) * len, a.home.x - a.dx, a.home.x + a.dx);
      const z = clamp(p.z - sin(b) * len, a.home.z - a.dz, a.home.z + a.dz);
      const d = near(p, x, z);
      if (d < 0.24 || (a.huntable && !allows(a,x,z))) continue;
      if (terrain.isBlocked(x, z) || terrain.roofAt(x, z)) continue;
      const y = support(a.huntable, x, z);
      if (!Number.isFinite(y) || abs(y - p.y) > (a.huntable ? (a.kind==='ibex'?.82:.56) * d : 0.07)) continue;
      let score = panic ? near(v, x, z) + 0.38 * d : d + 0.72 * r() - 0.38 * abs(sin(b - a.angle));
      for (const other of animals) {
        if (other !== a && other.alive && other.huntable === a.huntable) {
          if (near(other.position, x, z) < a.traits.depth + other.traits.depth + 0.22) score -= 4;
        }
      }
      if(a.kind==='croc'&&!panic)score-=3.6*waterDistance(x,z);
      if(a.traits.herd&&!panic) score-=.18*near(a.home,x,z);
      if (score > best) {
        best = score;
        candidateX = x;
        candidateZ = z;
      }
    }
    a.goal.set(candidateX, 0, candidateZ);
    a.until = clock + (panic ? 1.53 : 7.5);
    a.desired = panic ? a.traits.run : a.traits.walk * (0.69 + 0.53 * a.rand());
  }
  function updateAnimal(a, dt) {
    const p = a.position,
      v = walker.position,
      s = a.traits;
    const distance = walker.active && !walker.flying ? hypot(p.x - v.x, p.y - v.y, p.z - v.z) : Infinity;
    const reach =
      s.fear *
      (walker.stance === 'prone' ? 0.19 : walker.stance === 'crouch' ? 0.38 : walker.running ? 1.37 : 1);
    if (clock >= a.startleAt) {
      dt = min(dt, clock - a.startleAt);
      a.held = 0;
      a.startleAt = Infinity;
      a.fleeUntil = clock + 1.86;
      choose(a, true);
    }
    if (distance < reach && clock >= a.fleeUntil) {
      a.held = 0;
      a.fleeUntil = clock + (a.huntable ? 1.95 : 1.28);
      choose(a, true);
    }
    const tracking=foodWeb.act(a,dt,clock);
    const panic = clock < a.fleeUntil;
    a.alert +=
      ((panic || a.startleAt < Infinity || a.hunt?.prey ? 1 : 1 - smoothstep(distance, reach, reach * 1.66)) - a.alert) *
      (1 - exp(-dt * 7.3));
    if (!tracking && !panic && clock >= a.until && clock >= a.held && a.desired === 0) choose(a);
    if (!tracking && !panic && a.desired > s.walk * 1.31) {
      a.desired = 0;
      a.until = clock + 1.75;
    }
    const dx = a.goal.x - p.x,
      dz = a.goal.z - p.z;
    const remain = hypot(dx, dz);
    if (a.desired > 0 && (remain < 0.075 || clock > a.until)) {
      a.desired = 0;
      a.until = clock + 1.84 + a.rand() * 4.38;
      if (panic && distance < reach * 1.19) choose(a, true);
    }
    if (a.desired > 0) a.angle = turn(a.angle, atan2(-dz, dx), dt * (panic||tracking ? 6.8 : 2.45));
    const alignment = remain < 0.001 ? 0 : max(0, (dx * cos(a.angle) - dz * sin(a.angle)) / remain);
    const desiredSpeed = min(a.desired * alignment, remain * 6);
    a.speed += (desiredSpeed - a.speed) * (1 - exp(-dt * (panic ? 7.4 : 5.9)));
    if (a.speed < 0.008) a.speed = 0;
    if (a.speed > 0) {
      const d = min(a.speed * dt, remain),
        x = p.x + cos(a.angle) * d,
        z = p.z - sin(a.angle) * d;
      const inside = (!a.huntable||allows(a,x,z)) &&
        (tracking || panic || a.drinking>clock || near(a.home,x,z)<near(a.home,p.x,p.z) ||
         (abs(x-a.home.x)<=a.dx&&abs(z-a.home.z)<=a.dz));
      const y = support(a.huntable, x, z);
      let safe =
        inside &&
        abs(y - (a.swim>0?terrain.ground(p.x,p.z):p.y)) < (a.huntable ? .12+d*(a.kind==='ibex'?1.23:.79) : .079) &&
        !terrain.isBlocked(x, z) &&
        !terrain.roofAt(x, z);
      if (safe)
        for (const b of animals) {
          if (a === b || !b.alive || a.huntable !== b.huntable) continue;
          const apart = near(b.position, x, z);
          if (
            apart < 0.93 * (s.depth * a.scale + b.traits.depth * b.scale) &&
            apart < near(b.position, p.x, p.z)
          ) {
            safe = false;
            break;
          }
        }
      if (!safe) {
        a.desired = a.speed = 0;
        a.until = clock + 0.38;
      } else {
        p.x = x;
        p.z = z;
        const stretch=s.hoof?1+.72*smoothstep(a.speed,1.2,5.3):1+(s.stretch??.35)*smoothstep(a.speed,.95,3.58);
        a.phase = (a.phase + (d / (a.stride * stretch * a.scale)) * 2 * PI) % (2 * PI);
      }
    }
    plantFeet(a);
    pose(a, dt);
  }
  function update(dt, t) {
    dt = clamp(dt, 0, 0.2);
    clock += dt;
    harvest.update(dt);
    const fieldDistance=hypot(camera.position.x-meadow.x,camera.position.z-meadow.z,camera.position.y-meadowY);
    if(!primary&&fieldDistance<268)camp();
    if(!settled&&fieldDistance<224)populate();
    if(settled&&fieldDistance<224)foodWeb.tick(dt,clock);
    edgeDetail(camera.position);
    prepareField(camera);
    pondTick?.(camera.position,animals,t);
    for (const a of animals) {
      if (!a.alive && clock >= a.reappear) {
        reset(a, 2.1);
        a.fadeIn = clock + 0.54;
      }
      a.previous.copy(a.point);
      const range = a.huntable ? (camera.fov<24?204:a.traits.mass>35?162:119) : 47,
        distance = dsq(camera.position, a.position);
      a.root.visible = distance < range * range && a.alive;
      if (!a.root.visible) continue;
      if (a.fadeIn > clock) {
        a.rig.material = a.fade;
        const alpha = smoothstep(clock, a.fadeIn - 0.54, a.fadeIn);
        a.fade.opacity = alpha;
        a.shadow.material.opacity = 0.74 * alpha;
        a.rig.castShadow = alpha > 0.54;
        continue;
      }
      a.rig.material = a.normal;
      a.rig.castShadow = distance < 46 * 46;
      if (distance > 43 * 43 && a.huntable && camera.fov > 19 && !a.hunt?.prey && clock>=a.fleeUntil) {
        a.elapsed += dt;
        if (a.elapsed < (distance>100*100?.18:.081)) continue;
        updateAnimal(a, a.elapsed);
        a.elapsed = 0;
      } else {a.elapsed=0;updateAnimal(a,dt)}
    }
  }
  const delta = V(),
    unit = V();
  // 在动物当前姿态的参考系中扫过相对位移，再换回世界距离。
  // 先用包围球筛选，再用蒙皮当前帧的三角面测交，不以球体判分。
  function trace({ kind, origin, direction, point = null, distance = Infinity, previous = 0, progress = 1, reach = 1.81 }) {
    if (!['knife', 'bow', 'rifle', 'sniper'].includes(kind) || !origin || !direction?.lengthSq()) return null;
    const wall = point ? min(distance, origin.distanceTo(point)) : distance;
    const length = min(2*huntRadius+24, wall);
    if (!(length > 0)) return null;
    unit.copy(direction).normalize();
    let result = null;
    for (const a of animals) {
      if (!a.alive || !a.root.visible) continue;
      delta.subVectors(a.point, a.previous);
      caster.ray.origin.copy(origin).addScaledVector(delta, 1 - previous);
      caster.ray.direction
        .copy(unit)
        .multiplyScalar(length)
        .addScaledVector(delta, previous - progress);
      const relative = caster.ray.direction.length();
      if (relative < 1e-8) continue;
      caster.ray.direction.divideScalar(relative);
      const radius = max(.34,a.traits.reach||0,a.traits.depth*2.27)*a.scale;
      if (
        caster.ray.distanceSqToPoint(a.point) > radius * radius ||
        caster.ray.origin.distanceToSquared(a.point) > (relative + radius + 0.1) ** 2
      )
        continue;
      caster.far = relative + 0.0001;
      a.root.updateMatrixWorld(true);
      const impact = caster.intersectObject(a.rig, false)[0];
      if (!impact) continue;
      const d = (impact.distance * length) / relative;
      if (result && result.distance <= d) continue;
      const contact = origin.clone().addScaledVector(unit, d);
      if (
        kind === 'knife' &&
        hypot(
          contact.x - walker.position.x,
          contact.z - walker.position.z,
          contact.y - walker.position.y - 0.79,
        ) > reach
      )
        continue;
      result = { id: a.id, name: a.name, point: contact, distance: d, protected: !a.huntable };
    }
    return result;
  }
  function alarm({ kind, origin, point }) {
    if (kind === 'knife') return;
    const loud = kind === 'bow' ? 4.75 : 35;
    for (const a of animals) {
      if (!a.alive || !a.huntable) continue;
      if (
        near(a.position, walker.position.x, walker.position.z) < loud ||
        (kind !== 'bow' && point && a.position.distanceTo(point) < 3.4)
      ) {
        // 先抬头、竖耳，再转身奔逃。连续射击不反复推迟首个反应。
        const travel = a.position.distanceTo(origin || walker.position) / 343;
        if (a.fleeUntil <= clock) a.startleAt = min(a.startleAt, clock + travel + 0.19 + 0.046 * a.rand());
      }
    }
  }
  function hit({ kind, id, point, direction }) {
    if(!primary&&id?.startsWith?.('forest-'))camp();
    const a = animals.find((a) => a.id === id);
    if (!a?.alive || !point) return { hit: false, score };
    const data = { id, name: a.name, point: point.clone(), score, protected: !a.huntable };
    if (!a.huntable) return { ...data, hit: false };
    if (!a.fade) {
      a.fade = a.normal.clone();
      a.fade.transparent = true;
      a.fade.depthWrite = false;
    }
    a.alive = false;
    a.root.visible = false;
    a.reappear = clock + 21 + a.rand() * 3.5;
    if (kind === 'bow')
      for (const other of animals) {
        if (other.alive && other.huntable && other.position.distanceTo(point) < 4.2) {
          other.held = 0;
          other.fleeUntil = clock + 1.86;
          choose(other, true);
        }
      }
    down(a,point,direction,false);
    return { ...data, hit: true, score: ++score };
  }
  function consumePrey(attacker,a){
    if(!a.alive||!a.huntable)return;
    a.alive=false;a.root.visible=false;
    a.reappear=clock+52+17*a.rand();
    down(a,a.point,V(cos(attacker.angle),0,-sin(attacker.angle)),true);
  }
  function down(a,point,direction,natural) {
    const object=cloneRig(a.rig),id=a.id;
    object.position.copy(a.position);
    object.scale.copy(a.root.scale);
    object.quaternion.copy(a.root.quaternion);
    object.material = a.normal;
    object.castShadow = true;
    const half=a.traits.half.map(x=>x*a.scale);
    const velocity = V(cos(a.angle) * a.speed, 0, -sin(a.angle) * a.speed);
    harvest.drop({
      id,
      name: a.name,
      point,
      direction,
      object,
      center: a.point,
      velocity,
      mass: a.traits.mass*a.scale**3,
      half,
      radius: half[2],
      amount: natural?0:a.traits.yield,
      release: (obj) => obj.skeleton.dispose(),
    });
  }
  function recordBird(params) {
    const { id, name, point, object } = params;
    if (id == null || !object || !point || harvest.pending(id)) return { hit: false, score };
    harvest.drop(params);
    return { id, name, hit: true, protected: false, point: point.clone(), score: ++score };
  }
  // 旧的即时调用仍用于近战与页面调试。只在屏幕深度样本上补偿量化误差。
  function strike(ray) {
    const { origin, point, distance = Infinity } = ray;
    let cast = ray;
    if (origin && point) {
      const wall = min(distance, origin.distanceTo(point));
      cast = { ...ray, point: null, distance: wall + 0.004 + min(0.035, 0.000012 * wall * wall) };
    }
    const target = trace(cast);
    alarm(ray);
    return target ? hit({ ...ray, ...target }) : { hit: false, score };
  }
  return {
    update,
    preparePlants,
    prepareHunt: () => prepareAnimals(true)?.point.clone(),
    enterPost,
    enter: (kind = walker.equipped || 'bow') => startVisit(true, kind),
    explore: () => startVisit(false),
    strike,
    get animals(){camp();return animals},
    trace,
    alarm,
    hit,
    recordBird,
    drops: harvest.drops,
    pending: harvest.pending,
    nearestLoot: harvest.nearestLoot,
    collect: harvest.collect,
    get score() {
      return score;
    },
    get meat() {
      return harvest.meat;
    },
    get status() {
      return {
        score,
        ...harvest.status,
        nearCamp: inRange(walker.position.x,walker.position.z),
        range:{area:huntArea,radius:huntRadius,settled,center:meadow,food:foodWeb.status},
        get targets(){camp();return animals.map((a) => ({
          id: a.id,
          name: a.name,
          alive: a.alive,
          huntable: a.huntable,
          point: focus(a).toArray(),
          visible: a.root.visible,
          moving: a.speed > 0.025,
          alert: a.alert > 0.6,
          species:a.kind,home:a.home.toArray(),swim:a.swim,triangles:a.rig.geometry.index.count/3,
        }))},
      };
    },
  };
}
