import {vegetationDamage} from '../../flora/application/vegetation-damage.js';
import * as T from 'three';
import {arch} from '../rendering/door.js';
import {makeGold} from '../rendering/statues/gold.js';
import {mountainPortraits} from '../rendering/statues/mountain-portraits.js';
const reference=typeof location!=='undefined'&&new URLSearchParams(location.search).get('form')==='reference';
import {makeTemple} from '../rendering/temples/temple.js';
import {treeBelts,skiCrossing,uplandTrees} from '../rendering/growth.js';
import {buildLand} from '../rendering/ranges.js';
import {buildTorrent,sampleTorrent} from '../rendering/torrent.js';
import {scenery} from '../../../features/tour/application/tour-places.js';
import {datum} from '../../terrain/application/relief.js';
import {cavern,districts,ridge,torrent,sanctuaries} from './sites.js';
import {flights,channelSteps,highSection} from '../../water/domain/highland.js';
import {lake} from '../../water/domain/watershed.js';

function register(){
  const views=districts.map(({at,u,v,...s})=>({...s,geographic:true}));
  views.push({id:'high-fall',name:'第一叠',title:'第一叠 · 飞流',confidence:'落差 192 米',
    description:'峰下的泉水在这里越过第一道山崖。沿着白色水帘，可以看到冲击潭和蜿蜒的下一段河道。',
    eye:[-703,611,329],target:[-951,621,248],fov:50});
  views.push({id:'cave',title:'地底岩洞 · 深入探险',confidence:'地下三千米'});
  for(const h of views){
    if(h.saint){
      if(reference)mountainPortraits(h,districts.find(p=>p.id===h.id));
      h.full=true;
    }
  }
  scenery.unshift(...views);
}
function upstream(terrain){
  const readings=channelSteps.map(({start,end})=>{
    let residual=0,visible=0,low=Infinity,total=0;
    for(let i=0;i<=140;i++){
      const x=start.x+(end.x-start.x)*i/140,q=highSection(x);
      const diff=q.y-terrain.ground(x,q.z);
      if(diff>0)visible++;
      low=Math.min(low,diff);
      residual=Math.max(residual,Math.abs(q.speed*q.area-3.65));total++;
    }
    return {visible,total,residual,low};
  });
  return {height:terrain.ground(torrent.x,torrent.z)+datum,readings,
    steps:flights.map(f=>({drop:f.drop,duration:f.time,speed:f.impact,reach:f.reach}))};
}
function buildCourt(tile,plants){
  const {origin:p,group}=tile;
  const make=detail=>{
    const root=new T.Group();
    root.name=p.name+(detail?' · 院落':' · 远景');
    const enabled=()=>root.visible;
    const site=makeTemple(root,p,detail,(u,v,h)=>{
      const [x,y,z]=p.at(u,.2,v);
      plants.add({kind:'tree',x,y,z,h,enabled});
      plants.addLow('grass',x,y,z,.36,2.2,enabled);
    });
    const statue=makeGold(root,reference?{...p,reference:true,inWorld:true}:p,detail);
    group.add(root);
    return {root,site,statue};
  };
  // Construct a court only when it could be seen or queried. The padded
  // sphere includes the gilded figure, halls, pagodas and shadow casters.
  const bounds=new T.Sphere(group.position,245);
  let near,far;
  function distant(){return far??=make(false)}
  Object.defineProperty(tile,'far',{get:()=>distant().root});
  function approach(){
    if(!near)near=make(true);
    if(far)far.root.visible=false;
    near.root.visible=true;
  }
  return {origin:p,
    get site(){return (near||distant()).site},
    update(view,frustum){
      const r=group.position.distanceToSquared(view.position);
      if(!view.isOrthographicCamera&&r<(near?.root.visible?630:506)**2)approach();
      else {
        if(near)near.root.visible=false;
        if(far||r<1000**2||frustum.intersectsSphere(bounds))distant().root.visible=true;
      }
    },
    measure(){return {id:p.id,near:!!near?.root.visible,...(near?.root.visible?near:distant()).statue}}
  };
}
export async function makeAtlas(scene,terrain,step,samples,survey){
  const world=new T.Group();world.name='观山 · 山河';scene.add(world);
  register();
  const tiles=await buildLand(world,terrain,step,samples);
  await step('ranges',.835);
  const rapids=buildTorrent(world,survey??await sampleTorrent(step));
  await step('torrent',.842);
  // Each belt has its own seed. Keep the original camera thresholds and
  // do not allocate the hidden mountains' instanced crowns on entry.
  function vegetation(tile,visible){
    if(visible&&!tile.trees)tile.trees=tile===rapids?uplandTrees(tile):treeBelts(tile);
    if(tile.trees)tile.trees.visible=visible;
  }
  function preparePlants(){
    for(const tile of [...tiles,rapids])if(!tile.trees){
      vegetation(tile,true);
      tile.trees.visible=false;
    }
  }
  const ground=terrain.ground,blocked=terrain.isBlocked,roof=terrain.roofAt;
  const plants=vegetationDamage(scene);
  const courts=tiles.filter(t=>t.origin.saint).map(tile=>buildCourt(tile,plants));
  arch(tiles.find(t=>t.origin===cavern));
  const ski=skiCrossing(tiles.find(t=>t.origin===ridge));
  for(const tile of tiles)if(tile.origin===ridge||tile.origin===cavern){
    tile.trees=treeBelts(tile);
    await step('belt-'+tile.origin.id);
  }
  terrain.ground=(x,z)=>{
    const base=ground(x,z);
    if(x<-243&&x>-1864&&z>-525&&z<950)return Math.max(base,rapids.height(x,z));
    if(Math.abs(x)+Math.abs(z)<2410)return base;
    for(const s of courts){
      const p=s.origin;
      if(Math.abs(x-p.x)>93||Math.abs(z-p.z)>93)continue;
      return Math.max(base,p.y+s.site.ground(p.u(x,z),p.v(x,z)));
    }
    return base;
  };
  terrain.isBlocked=(x,z)=>{
    if(ski.stationBlocked(x,z))return true;
    if(Math.abs(x-cavern.x)<17&&Math.abs(z-cavern.z)<17){
      const u=cavern.u(x,z),v=cavern.v(x,z);
      if(v<5&&v>-8&&(Math.abs(u)>4||v< -1.8))return true;
    }
    if(Math.abs(x)+Math.abs(z)>2410)for(const s of courts){
      const p=s.origin;
      if(Math.abs(x-p.x)>93||Math.abs(z-p.z)>93)continue;
      const u=p.u(x,z),v=p.v(x,z);
      return Math.hypot(u,v+26)<18.6||s.site.blocked(u,v);
    }
    return blocked(x,z);
  };
  terrain.roofAt=(x,z)=>{
    const station=ski.stationRoof(x,z);if(station)return station;
    if(Math.abs(x)+Math.abs(z)>2410)for(const s of courts){
      const p=s.origin;
      if(Math.abs(x-p.x)>81||Math.abs(z-p.z)>81)continue;
      const h=s.site.roof(p.u(x,z),p.v(x,z));
      return Number.isFinite(h)?{id:p.hall,y:p.y+h}:null;
    }
    return roof(x,z);
  };
  terrain.roofAt.stats=roof.stats;
  let qa=null;
  // The orbital scene uses the exact same terrain buffers, in the same
  // x/z coordinate frame, translated down by the orbital world's datum.
  scene.userData.attachHighAtlas=parent=>{
    for(const tile of [...tiles,rapids]){
      const item=tile.group.clone(false);item.visible=true;
      item.add(tile.mountain.clone(false));
      if(tile.far){
        const replica=tile.far.clone();replica.visible=true;
        replica.traverse(o=>{
          if(o.material){o.material=o.material.clone();o.material.fog=false}
        });
        item.add(replica);
      }
      parent.add(item);
    }
  };
  const frustum=new T.Frustum(),vp=new T.Matrix4();
  function update(view,renderer){
    const eye=view.position;
    if(view.isOrthographicCamera)scene.userData.prepareField?.(view);
    rapids.water.update(view);
    ski.update(view,renderer);
    for(const tile of tiles)vegetation(tile,tile.origin===ridge||tile.group.position.distanceToSquared(eye)<1960*1960);
    const nearHill=eye.x< -60||eye.y>104;
    rapids.showCliffs(nearHill);
    vegetation(rapids,view.isOrthographicCamera||nearHill&&(eye.x-torrent.x)**2+(eye.y-torrent.y)**2+(eye.z-torrent.z)**2<2600**2);
    view.updateWorldMatrix(true,false);
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
    for(const s of courts)s.update(view,frustum);
  }
  scene.userData.prepareAtlas=update;
  return {world,tiles,mountains:[rapids.mountain,...tiles.map(tile=>tile.mountain)],update,preparePlants,status(){
    qa??=upstream(terrain);
    return {water:qa,survey:ski.survey(terrain.ground),sites:districts.map(p=>({id:p.id,x:p.x,z:p.z,sea:terrain.ground(p.x,p.z)+datum,
      entry:terrain.ground(p.arrival[0],p.arrival[2]),blocked:terrain.isBlocked(p.arrival[0],p.arrival[2])})),
      statues:courts.map(s=>s.measure()),stations:ski.stations.map(({x,z,y})=>{
        const [X,Y,Z]=ridge.at(x,y,z);
        return {alt:Y+datum,err:terrain.ground(X,Z)-Y};
      }),lake:{x:lake.x,y:lake.y,z:lake.z}};
  }};
}
