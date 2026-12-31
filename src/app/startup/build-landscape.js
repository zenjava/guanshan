import {makeAtlas} from '../../world/atlas/application/index.js';
import {sampleLand} from '../../world/atlas/rendering/ranges.js';
import {sampleTorrent} from '../../world/atlas/rendering/torrent.js';
import {mapGround} from '../../world/terrain/application/map-ground.js';
import {plantHeritage} from '../../world/village/rendering/heritage-garden.js';
import {createOrchards} from '../../world/flora/rendering/spring-orchards.js';
import {createBamboo} from '../../world/flora/rendering/spring-bamboo.js';
import {plantFujian} from '../../world/flora/rendering/fujian-grove.js';
import {mountFanzai} from '../../world/village/rendering/fanzai.js';
import {scene, textures, flush} from '../../world/graphics/model.js';
import {weather, air} from '../../world/weather/application/weather.js';
import {garden, ground, sampleGround} from '../../world/terrain/application/land.js';
import {findSite} from '../../features/tour/application/tour-places.js';

async function gardenViews(lily,step,camera,terrain){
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

// Only CPU samplers block geometry. The caller awaits the remaining material
// uploads after wiring actors, before the first frame.
export async function buildLandscape({boot, renderer, camera, sun, hemi, jobs, danger, strikeEnemy}) {
  const {step}=boot;
  let elevation,samples,survey;
  const materials=await textures(async buffer=>{
    await step('relief');
    elevation=await sampleGround(step);
    jobs?.field(elevation);
    const parallel=jobs?.survey(buffer);
    await step('elevation');
    if(!parallel){
      samples=await sampleLand(step);
      await step('mountains');
      survey=await sampleTorrent(step);
      await step('survey');
    }
  });
  await step('tiles',.7,'正在搭建番仔楼');
  const atmosphere=weather(scene,renderer,sun,hemi,{ground,camera,danger,strikeEnemy});
  performance.mark('guanshan:weather');
  mountFanzai();
  // Warm the actual landing view while geometry is still being generated.
  boot.prepare(renderer,scene);
  await step('house',.729,'正在铺设村道与梯田');
  const lily=await garden(step,elevation,jobs);
  elevation=null;
  flush();
  await step('garden',.805);
  const terrain=mapGround(scene,ground,jobs?.take('terrain'));
  await step('terrain',.819,'正在连接山岭与溪谷');
  if(!samples&&jobs){
    const packet=jobs.take('survey');
    if(packet){samples=packet.tiles;survey=packet.river}
    await step('survey');
  }
  const atlas=await makeAtlas(scene,terrain,step,samples,survey);
  samples=survey=null;
  await step('atlas',.863,'正在铺设山林与田野');
  const plantTick=plantHeritage({scene,ground,terrain});
  await step('heritage',.883);
  const spring=await gardenViews(lily,step,camera,terrain);
  const fujianTick=await plantFujian({scene,terrain},step);
  return {...atmosphere,terrain,atlas,plantTick(t,view){
    plantTick(t,view);
    fujianTick(view);
  },spring,materials};
}
