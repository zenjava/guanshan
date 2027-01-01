import {extension} from '../../../world/ocean/domain/geography.js';

export function seaStateLabel({wave,wmo}){
  return (wave===null?'实测谱':wave+' 档')+' · WMO '+wmo;
}

// Use the tidal mean for the swim threshold, as in the ocean controller.
// Crest height alone must not alternate the selected action each frame.
export function marineLanding(x,z,terrain,geo,state,locations){
  if(!extension(x,z)||terrain.outside(x,z))return null;
  const deck=terrain.deckAt(x,z),height=geo.bed(x,z);
  const depth=Math.max(0,state.level+state.tide-height);
  const datumDepth=Math.max(0,geo.seaLevel-height),dry=depth<1.05;
  const named=locations.find(o=>Math.hypot(x-o.x,z-o.z)<(o.scale?o.scale*1.36:85));
  const water=depth>5800?'深海沟':depth<200?'大陆架':depth<3500?'大陆坡':'深海盆';
  const name=deck?.v.name??named?.name??(dry?'海岸':water);
  const type=deck?'甲板步行':dry?'陆地步行':'入水游泳';
  const ship=deck&&terrain.pointFor(deck.v.i);
  const sounding=depth>0?' · '+(ship?'舰下':'')+'实时水深 '+depth.toFixed(depth<10?1:0)+' m':'';
  return {name,type,ship,depth,datumDepth,description:name+' · '+type+sounding+' · '+seaStateLabel(state)};
}
