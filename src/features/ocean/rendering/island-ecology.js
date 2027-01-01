import {Group} from 'three';
import {islands} from '../../../world/ocean/domain/geography.js';
import {islandPlants} from '../../../world/ocean/rendering/island-plants.js';
import {islandStream} from '../../../world/ocean/rendering/island-stream.js';
import {islandAnimals} from './island-animals.js';

const CACHE_LIMIT=4;
const VISIBLE_LIMIT=2;

export function islandEcology(root,geo,ecosystem){
  const cache=new Map();
  const wildlifeRoot=new Group();
  root.add(wildlifeRoot);
  let active,nearest;
  function create(index){
    const island=islands[index],profile=geo.islandTerrain(island);
    const islandRoot=new Group(),waterRoot=new Group(),plantRoot=new Group();
    islandRoot.name=island.name+' · 岛屿生态';
    islandRoot.add(waterRoot,plantRoot);
    const plants=islandPlants(plantRoot,geo,island,profile);
    const water=islandStream(waterRoot,geo,island,profile);
    const animals=islandAnimals(wildlifeRoot,geo,island,profile);
    root.add(islandRoot);
    const entry={island,islandRoot,waterRoot,plantRoot,plants,water,animals,last:0};
    cache.set(index,entry);
    return entry;
  }
  function activate(t,camera){
    const {x,y,z}=camera.position;
    const candidates=[];
    if(y>geo.seaLevel-40)for(const [index,island] of islands.entries()){
      const distance=Math.hypot(island.x-x,island.z-z);
      if(distance<island.scale*2.15+2500)candidates.push({index,distance});
    }
    candidates.sort((a,b)=>a.distance-b.distance);
    const visible=candidates.slice(0,VISIBLE_LIMIT);
    const wanted=new Set(visible.map(v=>v.index));
    const missing=visible.find(v=>!cache.has(v.index));
    if(missing)create(missing.index);
    if(cache.size>CACHE_LIMIT){
      const expired=[...cache].filter(([i])=>!wanted.has(i)).sort((a,b)=>a[1].last-b[1].last)[0];
      if(expired){
        const [i,entry]=expired;
        if(active===entry){entry.animals(t,null,null);active=null}
        entry.plantRoot.traverse(child=>{if(child.isInstancedMesh)child.dispose()});
        entry.waterRoot.traverse(child=>{if(child.isMesh){child.geometry.dispose();child.material.dispose()}});
        entry.islandRoot.removeFromParent();
        cache.delete(i);
      }
    }
    nearest=visible.length?cache.get(visible[0].index):undefined;
    if(active&&active!==nearest){
      active.animals(t,null,null);
      active.plants.forest.deactivate();
    }
    active=nearest;
    for(const [i,entry] of cache){
      entry.islandRoot.visible=wanted.has(i);
      if(!entry.islandRoot.visible)continue;
      entry.last=t;
      entry.water(t,camera,ecosystem.habitats[i]);
    }
    if(active){
      const index=visible[0].index;
      active.plants.forest.refresh(camera);
      active.animals(t,camera,ecosystem.habitats[index]);
    }
  }
  function stats(){
    if(!nearest)return null;
    const {plants}=nearest;
    const {number,density,forestCover,landCover}=plants.forest;
    return {name:nearest.island.name,species:plants.counts.size,
      stems:plants.totalPlanted,trees:number,density,forestCover,landCover};
  }
  return {activate,stats};
}
