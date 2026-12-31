import {buildStructure} from '../../graphics/mesh-core.js';
import {recordPlant,samplePlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {heritageTerrain,heritageOccupied,heritagePlots} from '../../village/rendering/heritage-ground.js';
import {chengqiTerrain,prepareLettering} from '../../village/rendering/chengqi.js';
import {unpackGeometry} from '../../../engine/rendering/geometry-packet.js';
import {attachGeometry} from '../../graphics/model.js';
import {roadTerrain} from '../rendering/village-roads.js';
import {buildVillageRoads,roadOccupied} from '../rendering/village-roads.js';
import {buildHeritageNeighbors} from '../../village/rendering/heritage-neighbors.js';
import {buildHeritage,panels} from '../../village/rendering/heritage.js';
import {entrance} from '../../village/rendering/heritage-doors.js';
const builtLot=(x,z,m=1.72)=>heritageOccupied(x,z,m)||schoolOccupied(x,z,m)||roadOccupied(x,z,.87);
import {buildSchoolyard,schoolTerrain,schoolOccupied} from '../../village/rendering/schoolyard.js';
import {buildCourt,courtTerrain} from '../../../features/basketball/rendering/court.js';
import {buildLeftbank,leftHome} from '../../village/rendering/leftbank.js';
import {buildNeighbor} from '../../village/rendering/neighbor.js';
import {reliefHeight} from './relief.js';
import {valleyStages,valleyGround,laneHomestead} from './valley.js';
import {writeField} from './field-grid.js';
import {terrainBounds} from '../domain/terrain-index.js';
import {plant,finishPlanting,updateUnderstory} from '../../flora/rendering/understory.js';
import {woodland} from '../../flora/rendering/woodland.js';
import {basinTerrain} from '../../water/domain/watershed.js';
import {channel as creek} from '../../water/domain/creek-course.js';
import {buildWatercourse} from '../../water/rendering/watercourse.js';
import {createBirds} from '../../../features/hunting/application/birds.js';
import {air} from '../../weather/application/weather.js';
import {conifers} from '../../flora/rendering/conifers.js';
import {addTree} from '../../flora/rendering/trees.js';
import {villagePlants} from '../../flora/rendering/botany.js';
import {ascent, stairPoint, terraces} from '../rendering/terraces.js';
export {stairPoint};
import {mountains} from '../rendering/mountains.js';
import {nursery,tree,spray,turf,blade,creeper} from '../../flora/rendering/plants.js';
import {
  scene,
  V,
  quad,
  tri,
  box,cut,patch,
  rod,
  origin,
  pick,
  tint,
  pi,
  tau,
  sides,
  rnd,
  range,
  mats,
  paint,
  flush,
} from '../../graphics/model.js';
export let birds;
let treeTick;
const orchard = [];
function shadeTree(x, y, z, h, soil=ground) {
  recordPlant('shade');samplePlant('shade',x,y,z,h);
  const meshes=addTree(x,y,z,h,orchard.length,soil);
  orchard.push({x,z,meshes});
}
// Offline mesh exporters consume the same ordered operations synchronously.
export function garden(step,elevation,jobs) {
  const build=gardenStages(elevation,jobs);
  if(step)return run();
  for(let state;;){
    state=build.next();
    if(state.done)return state.value;
  }
  async function run(){
    for(let state;;){
      state=build.next();
      if(state.done)return state.value;
      await step(...state.value);
    }
  }
}
function* gardenStages(elevation,jobs) {

  nursery();

  hillside(elevation,jobs?.take('field'));
  yield ['hillside',.74,'正在搭建街巷与古厝'];
  yield* landscape(jobs);
  yield ['plots',.768,'正在铺设山林与田野'];
  const hills=mountains(scene,ground);
  if(hills&&jobs?.terrain){
    const bounds=terrainBounds(hills);
    if(bounds)jobs.terrain(bounds);
  }
  yield ['ridges',.775];
  buildVillageRoads({ground});origin();flush();
  const lily=buildWatercourse(scene,ground);
  yield ['watercourse',.78];
  treeTick=woodland(scene,ground);
  yield ['forest',.787];
  birds=createBirds(scene,ground);
  villagePlants(ground);
  yield ['courtyards',.796];
  conifers(ground);
  finishPlanting();
  flush();
  return lily;
}
export function animate(t, camera) {
  updateUnderstory(camera);
  if(typeof treeTick==='function')treeTick(t,camera);
  birds?.(t, camera, air);
}
// The overhead reference (800 x 1065) fixes the relative positions on plan.
// Unit lengths and the vertical profile remain estimates.
const plan = (px, py) => [
  (-0.5 * (px - 611) + 0.866 * (py - 549)) / 7,
  (-0.866 * (px - 611) - 0.5 * (py - 549)) / 7,
];
const road = [
  [655, 1063],
  [540, 958],
  [408, 915],
  [332, 885],
  [261, 776],
  [172, 748],
  [168, 702],
  [252, 665],
  [345, 614],
  [401, 462],
  [524, 264],
  [610, 188],
  [707, 125],
  [776, 78],
].map((p) => plan(...p));
const stone = 0xada89c,
  white = 0xffffff;
function terrace(x) {
  return 51 + 0.85 * Math.max(0, x + 16) + 1.3 * Math.sin(0.2 * x) + 0.32 * Math.sin(0.61 * x);
}
// Reuse the very same doubles at exact grid vertices only. Fractional
// samples and locations beyond the village keep the continuous terrain.
let sampledGrid;
export function ground(x,z){
  if(sampledGrid&&Math.abs(x)<=154&&Math.abs(z)<=154&&Number.isInteger(x/2)&&Number.isInteger(z/2))
    return sampledGrid[(x/2+77)*155+z/2+77];
  const y=heritageTerrain(x,z,chengqiTerrain(x,z,schoolTerrain(x,z,baseGround(x,z))));
  return heritageOccupied(x,z)?y:basinTerrain(x,z,roadTerrain(x,z,y));
}
function baseGround(x, z) {
  let offset = Math.max(0, x - 11.4, -x - 17);
  let h = -Math.min(
    8.2,
    Math.max(0, (z - 11.9) * 0.59, offset * 0.32, ((z - 12) * 0.55 + (x - 11) * 0.835) * 0.46),
  );
  if (z < -10.8) {
    const rear = Math.max(h, Math.min(7.7, (-z - 10.8) * 1.37));
    const slope = T.MathUtils.smoothstep(-z, 0, 39);
    h = T.MathUtils.lerp(rear, h + (7.7 - h) * slope, T.MathUtils.smoothstep(-x, 16, 36));
  }
  if (x < -17 && z > 0)
    h = T.MathUtils.lerp(h, -8.2 + Math.max(0, 25 - z) * 0.215, T.MathUtils.smoothstep(-x, 17, 30));
  if (x > 25 && z < 5)
    h = T.MathUtils.lerp(
      h,
      Math.min(7.7, -8.2 + Math.max(0, -z + 5) * 0.46),
      T.MathUtils.smoothstep(x, 25, 44),
    );
  if (z < -31) h += (-z - 31) * (0.16 + 0.024 * Math.sin(0.09 * x));
  const valley = z - terrace(x);
  if (x > 40 && z < 5)
    h = T.MathUtils.lerp(h, Math.min(8, -8.2 - 0.285 * z), T.MathUtils.smoothstep(x, 40, 54));
  if (x > 24 && z > 0 && z < 29) h = Math.min(h, -8.2 * T.MathUtils.smoothstep(x, 24, 32));
  if (z > 10 && z < 30 && x < -16) h = Math.max(-8.2, h);
  if (z > 20 && z < 30) h = T.MathUtils.lerp(h, -8.2, T.MathUtils.smoothstep(z, 20, 28));
  if (z > 29) h = -8.2 + Math.max(0, valley) * 0.535 + Math.max(0, valley - 31) * 0.14;
  if (z > 50 && x < -25)
    h = T.MathUtils.lerp(
      h,
      -8.2,
      T.MathUtils.smoothstep(-x, 25, 31) * (1 - T.MathUtils.smoothstep(z, 60, 67)),
    );
  if(z>=12.2&&z<=23.15&&x>-19.33&&x<11.24)
    h-=2.23*T.MathUtils.smoothstep(z,12.2,14.1)*(1-T.MathUtils.smoothstep(z,15.65,23.1))*(1-T.MathUtils.smoothstep(x,8.37,11.24));
  if(z>10&&z<22.95&&x>10&&x<=25.89){
    const line=15.58+(x-12.096)*.42;
    const maxY=-1.213-(x-12.28)*.54;
    h=Math.min(h,T.MathUtils.lerp(maxY,h,T.MathUtils.smoothstep(Math.abs(z-line),1.1,4)));
  }
  const radius=Math.hypot(x,z);
  const base=radius<=86?h-.45:T.MathUtils.lerp(h-.45,reliefHeight(x,z),T.MathUtils.smoothstep(radius,86,151));
  // Keep the photographed ridge behind the eaves, then ease down to the
  // regional DSM over a broad crest, even beyond the finely meshed square.
  const edge=T.MathUtils.smoothstep(Math.abs(x),84,111);
  if(z>143 && z<252 && Math.abs(x)<111){
    const anchorX=T.MathUtils.clamp(x,-84,84);
    const row=valleyGround(anchorX,143,base);
    const fall=T.MathUtils.smoothstep(z,143,252);
    const rib=5.7*Math.sin(Math.PI*fall)*Math.sin(.052*x+z*.027);
    return T.MathUtils.lerp(T.MathUtils.lerp(row,base,fall)+rib,base,edge);
  }
  if(z>32&&z<=143&&Math.abs(x)>84&&Math.abs(x)<111){
    const x0=84*Math.sign(x);
    const local=valleyGround(x,z,base);
    const blend=T.MathUtils.smoothstep(z,75,110);
    return T.MathUtils.lerp(local,T.MathUtils.lerp(valleyGround(x0,z,base),base,edge),blend);
  }
  return courtTerrain(x,z,valleyGround(x,z,base));
}
function fence(x1, z1, x2, z2, y, h = 1.02) {
  const dx = x2 - x1,
    dz = z2 - z1,
    l = Math.hypot(dx, dz);
  origin((x1 + x2) / 2, y, (z1 + z2) / 2, -Math.atan2(dz, dx));
  for (let i = 0, n = Math.ceil(l / 1.97); i <= n; i++) {
    const x = l * (i / n - 0.5);
    box(x, h * 0.5, 0, 0.137, h + 0.21, 0.137, 0x87643c, 'grain');
    box(x, h + 0.129, 0, 0.18, 0.075, 0.18, 0xb78a53);
  }
  for (let k = 0; k < l - 0.25; k += 0.28)
    box(k - l / 2 + 0.14, h * 0.53, 0, 0.074, h * 0.814, 0.068, 0xac763b, 'grain');
  for (let s of [0.15, 1]) box(0, h * s, 0, l, 0.117, 0.14, 0xad8047, 'grain');
  origin();
}
function path(points, w, water = false) {
  const curve = new T.CatmullRomCurve3(points.map(([x, z]) => V(x, 0, z)));
  let n = Math.ceil(curve.getLength() * 1.7),
    a,
    b;
  for (let i = 0; i <= n; i++) {
    const p = curve.getPointAt(i / n),
      v = curve.getTangentAt(i / n);
    const pt = (s) => {
      let x = p.x + s * w * v.z * 0.5,
        z = p.z - s * w * v.x * 0.5;
      return [x, ground(x, z) + (water ? 0.14 : 0.132), z];
    };
    let c = pt(1),
      d = pt(-1);
    if (i) quad(a,b,d,c,water?0x4c8374:0xd4cfc4,water?'grain':'road',w/2.57,.243,.135,i*.243);
    a = c;
    b = d;
  }
}
// A continuous walk from the bridge to the front landing and through the narrow passages.
const lane = [
  [-31.4, 51],
  [-30.5, 43],
  [-29.3, 32.6],
  [-28.73, 31.2],
  [-25.6, 31.23],
  [-14, 31.77],
  [4.2, 32.2],
  [17, 30.02],
  [24.6, 28.74],
  [26.7, 28.19],
  [26.58, 25.15],
  [26.25, 23.1],
  [25.89, 21.38],
];
export const walkLane = new T.CatmullRomCurve3(lane.map(([x, z], i) => V(x, i < 3 ? -8 : -8.52, z)));
const walkCourt = new T.CatmullRomCurve3(
  [
    [11.724,12.746],
    [11.15,11.965],
    [10.087,10.756],
    [9.9, 9],
    [9.9, 1],
    [9.9, -7.7],
    [9.7, -9.55],
    [8.74, -9.83],
    [2, -9.84],
    [-7.8, -9.84],
    [-9.25, -9.6],
    [-9.39, -8.3],
    [-9.39, -4.3],
    [-9.39, 4],
    [-9.39, 8.54],
    [-9.08, 9.87],
    [-6.7, 10.32],
    [-4.21,11.038],
    [0,11.403],
  ].map(([x, z]) => V(x, 0, z)),
);
const bottom = walkLane.getLength(),
  landing = bottom + ascent,
  finish = landing + walkCourt.getLength();
export const stages = [0, 26, bottom, landing + 2.9, landing + 23.3, landing + 44.2, finish];
export function walkingPose(s) {
  const pos = (d) =>
    d < bottom
      ? walkLane.getPointAt(Math.max(0, d / bottom))
      : d < landing
        ? stairPoint((landing - d) / ascent)
        : walkCourt.getPointAt(Math.min(1, (d - landing) / (finish - landing)));
  const p = pos(s),
    v = pos(s + 1.5).sub(pos(s - 1.5));
  v.y = 0;
  v.normalize();
  const stair =
    T.MathUtils.smoothstep(s, bottom - 2, bottom + 1) *
    (1 - T.MathUtils.smoothstep(s, landing - 2, landing + 0.6));
  const court = T.MathUtils.smoothstep(s, landing - 1, landing + 2);
  v.applyAxisAngle(V(0, 1, 0), 0.21 * court + 1.31 * T.MathUtils.smoothstep(s, finish - 6, finish));
  v.y = 0.056 + 0.48 * stair + 0.175 * court;
  p.y += 1.63;
  return [p, v];
}
// These heights are independent of materials, plant placement and the
// random sequence. Preserve double precision through the face writer.
export async function sampleGround(step){
  sampledGrid=null;
  const elevation=new Float64Array(155*155);
  for(let j=0;j<155;j++){
    for(let i=0;i<155;i++)elevation[j*155+i]=ground(j*2-154,i*2-154);
    if((j&7)===7)await step();
  }
  sampledGrid=elevation;
  return elevation;
}
function hillside(elevation,packet) {
  if(packet)attachGeometry('field',unpackGeometry(packet));
  else writeField(elevation,ground);
  path(road, 2.91);
  path(
    [
      [-31.6, 54.7],
      [-39.8, 56.8],
      [-48.7, 58.2],
      [-53.7, 57.6],
      [-60, 60],
    ],
    2.74,
  );
  path(
    [
      [13, 8],
      [15, 2],
      [16, -8],
      [13, -12],
      [8, -18],
      [-4, -19],
      [-14.9,-19],
      [-15.65,-16.6],[-15.58,-9.7],[-19,-8.65],[-25.2,-7.8],[-28,-5],
      [-34, 1],
      [-42, 10],
      [-52, 12],
      [-56, 18],
    ],
    1.66,
  );
  path(
    [
      [15, -8],
      [21, -10],
      [31, -10],
      [41, -9],
      [54, -12],
    ],
    1.55,
  );
  terraces(fence);
  path([[25.813,21.23],[26.247,23.478],[26.852,27.59],[27,28.876]],2.209);
  path([[26.506,24],[30.216,23.117],[34.441,22.94],[42.981,20.678],[52.13,17.766]],2.313);
  flush();
}
function* landscape(jobs) {
  yield* valleyStages({ground,creek,terrace,road,plan,path});origin();flush();
  yield ['valley',.748];
  buildCourt({ground});
  origin();flush();
  buildSchoolyard({ground});
  origin();flush();
  yield ['schoolyard',.753];
  panels();
  const prepared=jobs?.take('courts');
  if(prepared){
    for(const args of prepared.letters)prepareLettering(...args);
    for(const group of prepared.groups){
      for(const [id,...args] of group.gates)entrance(heritagePlots.find(h=>h.id===id),...args);
      for(const [mat,packet,roofs,structures] of group.meshes)attachGeometry(mat,unpackGeometry(packet),roofs,structures);
      yield [group.name];
    }
  }else yield* buildHeritage({ground,entrance,flush});
  buildHeritageNeighbors({ground});
  origin();flush();
  yield ['houses',.761];
  buildStructure('C01',()=>buildLeftbank({ground}));
  buildStructure('neighbor',()=>buildNeighbor({ground}));
  flush();
  yield ['forecourt'];
  for (let i = 0; i < 137; i++) {
    const x = range(-91, 93),
      z = pick([range(-70, -36), range(107, 132)]);
    if(builtLot(x,z,2.3))continue;
    tree(x, ground(x, z), z, range(5, 11), true);
  }
  for (let i = 0; i < 485; i++) {
    const x = range(-65, 69),
      z = range(-55, -12);
    if(leftHome(x,z,2.3)||builtLot(x,z,1.4))continue;
    if ((x > 11 && x < 46 && z > -31) || (Math.abs(x) < 19 && z > -23) || Math.abs(x - 57) < 5) continue;
    spray(
      x,
      ground(x, z) + 0.93,
      z,
      range(1.3, 4.46),
      pick([0x3b6c2b, 0x4e822d, 0x265e29, 0x538439]),
      false,
      23,
    );
  }
  for (let i = 0; i < 556; i++) {
    const x = range(-55, 55),
      z = range(-34, 43);
    if(leftHome(x,z,2.3)||builtLot(x,z,1.4))continue;
    if (
      (z > -18 && z < 26 && x > -23 && x < 34) ||
      (x > 22 && z > 17 && x < 31) ||
      (x > 10 && z < -10) ||
      z > 24 ||
      (x > 7 && z > 8 && Math.abs(0.54 * (x - 10.29) - 0.844 * (z - 11.48)) < 5.3) ||
      Math.abs(x + 29) < 4
    )
      continue;
    spray(x, ground(x, z) + 0.29, z, range(1.53, 3.1), pick([0x59802e, 0x578633, 0x428038]), false, 22);
  }
  // The retaining wall sits immediately above the steep, planted embankment.
  // Exclude the old large cutout clusters all the way down to the village road.
  const yAt=(x,z)=>{
    const X=2*Math.floor(x/2),Z=2*Math.floor(z/2),u=(x-X)/2,v=(z-Z)/2;
    const h00=ground(X,Z),h11=ground(X+2,Z+2);
    return u>v?h00*(1-u)+h11*v+ground(X+2,Z)*(u-v):h00*(1-v)+h11*u+ground(X,Z+2)*(v-u);
  };
  const set=(id,x,z,h)=>plant(id,x,yAt(x,z),z,h);
  for (let s of sides)for(let k=0;k<63;k++){
    const p=stairPoint(k/63);
    if(p.z<13&&s<0)continue;
    const offset=range(1.51,2.89);
    let X=p.x-s*offset*.414,Z=p.z+s*offset*.913;
    if(k<9&&s===-1||X>24.42&&Z>20)continue;
    if(k%3===0)set('shrub_02',X,Z,range(1.12,1.92));
    if(k%2===0)set('fern_02',X+.182,Z-.157,range(.43,.82));
    const x=p.x-s*.58,z=p.z+s*1.28;
    set(k%2?'shrub_03':'grass_medium_02',x,z,range(.27,.69));
    for(let j=0;j<3;j++){
      const x=X+range(-.6,.65),z=Z+range(-.51,.51);
      turf(x,yAt(x,z),z,range(.21,.54),13,j===0);
    }
  }
  for(let i=0;i<181;i++){
    const x=range(-19.2,9.46),z=range(13.28,25.16),h=range(1.17,2.35);
    set('shrub_02',x,z,h);
    if(i%2===1)set('fern_02',x+.53,z+.75,range(.59,1.09));
    set(i%3===0?'grass_medium_02':'shrub_03',x-.32,z+.71,range(.48,.94));
    for(let j=0;j<3;j++){
     const u=x+range(-1.5,1.5),v=z+range(-1.31,1.54);
     turf(u,yAt(u,v),v,range(.26,.71),12,j===0);
    }
  }
  // Irregular clumps hold the steep embankment, with an open strip at the lane.
  // The terrace below the neighbouring house has a narrow footpath in front.
  for(let i=0;i<92;i++){
    const x=range(16.94,44.42),z=-14.08+.085*(x-14.3)+range(.13,1.39);
    if(z>-11.1&&x>29 || x<18.17&&z< -14)continue;
    const y=yAt(x,z);
    if(i%2===0)set('shrub_02',x,z,range(1.36,2.62));
    set(i%2===1?'shrub_03':'fern_02',x,z+.178,range(.47,1.31));
    turf(x,y,z,range(.32,.71),13,i%7===0);
  }
  for(let i=0;i<154;i++){
    const x=range(-20.1,9.66);
    const z=range(22.48,29.35);
    const y=yAt(x,z);
    if(i%3===1)set('shrub_02',x,z,range(.91,2.11));
    if(i%2)set(i%3?'shrub_03':'fern_02',x+.115,z+.238,range(.41,.82));
    for(let j=0;j<3;j++){
      const xx=x+range(-.836,.836),zz=z+range(-.62,.62);
      turf(xx,yAt(xx,zz),zz,range(.27,.765),11,i%6===0);
    }
  }
  for(let i=0;i<53;i++){
    const x=range(11.7,27.6),z=range(1.88,13.601);
    if(x<15.65&&z<8.3||x<16.24&&z>11.7)continue;
    set('shrub_02',x,z,range(1.33,2.38));
    set(i%2?'fern_02':'shrub_03',x+.12,z+.36,range(.52,.92));
  }
  flush();
  // The crown at the stair turn grows from the upper platform, not the
  // underlying interpolated hill. Keep the original tree's catalogue index.
  shadeTree(14.286,4.061,4.672,9.43,()=>4.061);
  for (let [x, z, h] of [
    [-19.6, 8.68, 7.84],
    [20.3, -6.4, 6.81],
    [-21.68, -3.44, 11.15],
    [-7.9,-26.68,9.44],
    [-12.3, -23.7, 10.17],
    [-21.8, 19.01, 6.76],
    [25.3, 5.4, 7.15],
    [20.5, 11.42, 6.32],
    [-30.4,-15.79,8.94],
    [10.5,-24.32,8.33],
    [5.86,21.86,4.41],
    [-9.27,22.77,4.35],
    [-27.6,25.3,5.13],
    [-36.72,36.13,6.33],
    [36.41,21.21,7.17],
  ])
    shadeTree(x, ground(x, z), z, h);
  for (let i = 0; i < 235; i++) {
    const x = range(40, 111),
      z = range(-41, 88);
    if ((x < 66 && z < 50) || (z > 70 && x < 64) || laneHomestead(x,z,1.1)) continue;
    if(builtLot(x,z,2.3))continue;
    tree(x, ground(x, z), z, range(4.2, 9.51), true);
  }
  for (let i = 0; i < 63; i++) {
    const x = range(-84, -32),
      z = range(-15, 23);
    if(builtLot(x,z,2.3))continue;
    tree(x, ground(x, z), z, range(3.4, 7.21), true);
  }

}
export {creek};
