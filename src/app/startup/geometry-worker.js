import {buildHeritage} from '../../world/village/rendering/heritage.js';
import {drainGeometry} from '../../world/graphics/mesh-core.js';
import {letteringRequests} from '../../world/village/rendering/chengqi.js';
import {elevationGrid} from '../../world/terrain/domain/elevation-grid.js';
import {sampleLand} from '../../world/atlas/rendering/range-mesh.js';
import {sampleTorrent} from '../../world/atlas/rendering/torrent-mesh.js';
import {writeField} from '../../world/terrain/application/field-grid.js';
import {terrainIndex} from '../../world/terrain/domain/terrain-index.js';

import {packGeometry} from '../../engine/rendering/geometry-packet.js';

function courts(transfer){
  const groups=[];
  let gates=[],meshes=[];
  const entrance=(h,...args)=>gates.push([h.id,...args]);
  const flush=()=>drainGeometry((mat,g,roofs,structures)=>meshes.push([mat,packGeometry(g,transfer),roofs,structures]));
  for(const [name] of buildHeritage({entrance,flush})){
    groups.push({name,gates,meshes});
    gates=[];meshes=[];
  }
  return {groups,letters:[...letteringRequests.values()]};
}

function field(buffer,transfer){
  writeField(new Float64Array(buffer));
  let packet;
  drainGeometry((mat,g)=>{if(mat==='field')packet=packGeometry(g,transfer)});
  return packet;
}

async function survey(buffer,transfer){
  const reliefHeight=elevationGrid(buffer),step=()=>{};
  const tiles=await sampleLand(step,reliefHeight);
  const river=await sampleTorrent(step,reliefHeight);
  for(const tile of tiles){
    tile.geometry=packGeometry(tile.geometry,transfer);
    if(tile.covered)transfer.push(tile.covered.buffer);
  }
  river.g=packGeometry(river.g,transfer);
  return {tiles,river};
}

self.addEventListener('message',async({data})=>{
  const kind=data?.kind;
  if(kind!=='courts'&&kind!=='survey'&&kind!=='field'&&kind!=='terrain')return;
  try{
    const transfer=[];
    const payload=kind==='courts'?courts(transfer):
      kind==='terrain'?terrainIndex(data.payload,transfer):
      kind==='field'?field(data.payload,transfer):await survey(data.payload,transfer);
    self.postMessage({kind,payload},transfer);
  }catch(error){
    self.postMessage({kind,error:String(error)});
  }
});
