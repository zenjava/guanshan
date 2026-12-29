import {tenDirections} from './puxian-crowns.js';
import {elephantThrone} from './puxian-elephants.js';
import {joinedRobes} from './puxian-mantle.js';
import {joinedArms} from './puxian-arms.js';

// A standing adaptation of the seated gilt statue at Mount Emei.
// The +Z side carries a ruyi, the opposite pair of hands forms a mudra.
// Preserve the tier order and the rotated middle row visible from above.
// Photo studies, used to sculpt the geometry without embedding photographs:
// Far profile and finial: https://www.chinadiscovery.com/reviews-on-tripadvisor/jefry-l.html
// Rear drapery and mudra: https://www.sohu.com/a/581595627_120415486
// Tusk sets and trappings: https://www.sohu.com/a/208557888_100303
// Diadem and earrings: https://activity.eztravel.com.tw/detail/TKNKL-140610
// Frieze and trunk: https://you.ctrip.com/travels/emeishan24/4020385.html
export function sculpt(body,base,p,detail){
  elephantThrone(base,detail);
  joinedRobes(body,detail);
  joinedArms(body,detail);
  return tenDirections(body,p,detail);
}
