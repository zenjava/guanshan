const assert = require('node:assert/strict');
const {PerspectiveCamera, Scene, Vector3} = require('three');
const {outputFiles} = require('esbuild').buildSync({
  stdin:{resolveDir:process.cwd(), contents:`
    export {createThorStorm} from './src/features/characters/application/thor-storm.js';
    export {thunderstorm} from './src/features/characters/domain/characters.js';
    export {stormDistanceSquared} from './src/features/characters/domain/storm-domain.js';
    export {createMapPeople,nearestMaskedTarget} from './src/features/people/application/village-people.js';
  `},
  write:false, bundle:true, platform:'node', format:'cjs', external:['three'],
});
const fixture={exports:{}};
new Function('module','exports','require',outputFiles[0].text)(fixture,fixture.exports,require);
const {createThorStorm,thunderstorm,stormDistanceSquared,createMapPeople,nearestMaskedTarget}=fixture.exports;
const {damage,domain}=thunderstorm;
assert.deepEqual(domain,{radius:65,intervalMs:160,limit:3});
assert.equal(damage,72);
const camera=new PerspectiveCamera();
camera.position.set(100,20,80);
camera.updateMatrixWorld();
const scene=new Scene();
const stage={scene,camera,origin:new Vector3(0,22,0)};
let live=stage;

function battlefield(distances, options={}) {
  const foes=distances.map((d,i)=>({id:i,p:new Vector3(d,0,0),hits:0,hp:options.hp??100000}));
  const order=[],sounds=[];
  const storm=createThorStorm({
    liveStage:()=>live,domain:options.domain??domain,
    cue:event=>sounds.push(event),clock:options.clock,
    target(stage,from,excluded,radius){
      assert.equal(stage,scene);
      let best,near=radius*radius;
      for(const foe of foes) {
        const d=stormDistanceSquared(foe.p,from);
        if(foe.hp<=0||excluded.has(foe.id)||d>near)continue;
        near=d;best=foe;
      }
      if (!best)return null;
      return {id:best.id,strike(){
        order.push(best.id);
        best.hits++;
        best.hp=Math.max(0,best.hp-damage);
        return best.p;
      }};
    },
  });
  storm.start(stage);
  return {storm,foes,order,sounds};
}

// At 65 m the target is in the cylinder even when the caster is in midair
// and the active camera is looking from a completely different position.
{
  const {storm,foes,order,sounds}=battlefield([9,18,27,36,44,52,60,65,65.0001,80]);
  storm.advance(.85999);
  assert.equal(storm.status.hits,0);
  storm.advance(.00001);
  assert.equal(storm.status.lightRadius,65);
  assert.deepEqual(order,[0,1,2]);
  storm.frame(scene,camera);
  assert.equal(storm.light.radius,65);
  assert.equal(storm.light.position.x,0);
  const channel=scene.getObjectByName('雷神 · 分叉先导与回击');
  assert(channel.geometry.instanceCount>1600);
  const before=storm.status.hits;
  for(let i=0;i<12;i++)storm.frame(scene,camera);
  assert.equal(storm.status.hits,before);
  storm.advance(.32);
  assert.deepEqual(order,[0,1,2,3,4,5,6,7,0]);
  assert.equal(storm.status.affected,8);
  assert.equal(sounds.filter(s=>s.thor==='hit').length,3);
  assert.equal(foes[8].hits+foes[9].hits,0);
  live=null;
  storm.advance(45);
  storm.frame(scene,camera);
  assert.equal(storm.status.hits,9);
  assert.equal(sounds.at(-1).thor,'suspend');
  live={...stage,origin:new Vector3(142,1,0)};
  storm.advance(.16);
  assert.equal(order.at(-1),9);
  assert.equal(storm.status.hits,10);
  live={...stage,scene:new Scene()};
  storm.advance(.16);
  assert.equal(storm.status.phase,'finished');
  assert.equal(storm.status.hits,10);
  assert.equal(sounds.at(-1).thor,'end');
  assert(!scene.getObjectByName('雷暴天气 · 雷神升空'));
  live=stage;
}

// Fixed, irregular and batched simulation steps give an identical full cast.
// The final wave is at 29.98 seconds even if no frame lands exactly on it.
for(const steps of [[1/60],[1/30],[.015,.197,.042,.079,.16],[30]]) {
  const {storm,foes,order}=battlefield([1,2,3,4,5,6,7,8,66]);
  let t=0,i=0;
  while(t<30){
    const dt=steps[i++%steps.length];
    storm.advance(dt);
    t+=dt;
  }
  assert.equal(storm.status.phase,'finished');
  assert.equal(storm.status.waves,183);
  assert.equal(order.length,549);
  assert.deepEqual(order,Array.from({length:549},(_,j)=>j%8));
  assert.equal(foes[8].hp,100000);
  storm.advance(10);assert.equal(order.length,549);
}
{
  const {storm,foes}=battlefield([3,90],{hp:100});
  storm.advance(.86);
  assert.equal(foes[0].hp,28);
  storm.advance(.159);
  assert.equal(foes[0].hp,28);
  storm.advance(.001);
  assert.equal(foes[0].hp,0);
  storm.advance(2);
  assert.equal(storm.status.hits,2);
  foes[1].p.x=64;
  storm.advance(.16);
  assert.equal(foes[1].hp,28);
  foes[1].p.x=66;
  storm.advance(.16);
  assert.equal(foes[1].hp,28);
  storm.clear();
}
{
  const settings={radius:10,intervalMs:1000,limit:1};
  const {storm,foes}=battlefield([3,22,47,65,84,85.1],{domain:settings});
  storm.advance(1.71);
  assert.equal(storm.status.hits,1);
  Object.assign(settings,{radius:85,intervalMs:100,limit:5});
  storm.advance(.01);
  assert.equal(storm.status.waves,2,'changing frequency must not replay past waves');
  assert.equal(storm.status.hits,6);
  assert.equal(storm.status.radius,85);
  storm.advance(.51);
  storm.frame(scene,camera);
  assert.equal(storm.status.waves,7);
  assert.equal(storm.status.hits,31);
  assert.equal(foes[5].hits,0);
  assert.equal(storm.light.radius,85);
  const pool=scene.getObjectByName('雷神 · 分叉先导与回击').geometry;
  assert(pool.instanceCount>14000 && pool.instanceCount<pool.getAttribute('fromPoint').count);
  storm.clear();
}
{
  // Exercise the production bystander registry with live actors, including
  // a venue with its own scene and a civilian at the same horizontal range.
  const venue=new Scene();
  let n=0;
  const people=createMapPeople({scene:venue,camera,perKind:1,landingAt:()=>new Vector3(++n%2?65:-65,0,0)});
  people.update(1,'cave',new Vector3(),0);
  assert.equal(people.status.length,2);
  const storm=createThorStorm({domain,target:nearestMaskedTarget});
  storm.start({...stage,scene:venue});
  storm.advance(1.34);
  assert.equal(storm.status.hits,1);
  assert.equal(people.status.find(p=>p.kind==='civilian').downAt,null);
  assert.notEqual(people.status.find(p=>p.kind==='masked').downAt,null);
  storm.clear();
  people.dispose();
}
console.log('雷暴领域通过 · 65 米含边界 · 183 波最多 549 次 · 跟随角色 · 暂停切场 · 排除平民与倒地目标');
