import {vegetationDamage} from '../../flora/application/vegetation-damage.js';
import {buildingDamage} from './building-damage.js';

export function projectileImpact(scene){
  const plants=vegetationDamage(scene),houses=buildingDamage(scene);
  function trace(a,b,solid){
    const building=houses.trace(a,b,Math.min(1,solid));
    return plants.trace(a,b,building?.t??Math.min(1,solid))||building||(solid<=1?{t:solid}:null);
  }
  function hit(point,contact,groundGrass=false){
    if(contact?.building)houses.collapse(contact.building,point,plants.floor,plants.structureFire);
    else plants.ignite(point,contact?.plant,groundGrass);
  }
  return {trace,hit};
}
