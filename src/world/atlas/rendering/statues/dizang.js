// Jiuhua, Dayuan Cultural Park. The frontal travel photograph and the
// palm/staff detail are indexed in the project reference board, Nos. 11–12.
// The project scales the bare feet to crown to 100 m, in addition to a
// 12 m throne. The tip of the staff is intentionally above the crown.
import {jiuhuaHead} from './dizang-portrait.js';
import {dais} from './dizang-lotus.js';
import {staff} from './dizang-staff.js';
import {garment} from './dizang-robe.js';
import {gestures} from './dizang-hands.js';
import {metal as m,sides} from './gold-craft.js';

function feet(k,detail){
  for(const s of sides){
    const x=s*4.84,z=s<0?5.51:5.93;
    // The sole is flat against the lotus, and carries a rounded instep.
    const foot=[[0,2.38,4.43,x,z],[.281,2.51,4.76,x,z],[.75,2.53,5.18,x,z],
      [1.18,2.33,5.04,x,z-.27],[1.86,2.15,4.25,x,z-1.04],
      [2.73,1.96,2.68,x,z-1.29],[4.23,1.77,2.05,x,z-1.32],[6,1.88,1.93,x,z-1.48]];
    k.revolve(foot,m.skin,detail?32:10,([u,y,v])=>[u+s*(v-z)*.155,y,v]);
    if(!detail)continue;
    for(let i=0;i<5;i++){
      const r=.665-i*.083,tx=x+s*(i*.91-1.02),tz=z+4.93-.071*i*i;
      k.oval(tx,r+.057,tz,r,r,r+.558,m.skin,[0,.186*s,0],11);
      k.oval(tx,1.71*r+.095,tz+.61,r*.565,.127,r*.72,m.hem,[.446,.14*s,0],8);
    }
  }
}
export function sculpt(body,base,p,detail){
  if(!p.reference){
    dais(base,detail);
    base.part('地藏 · 锡杖',()=>staff(base,detail));
  }
  feet(body,detail);
  garment(body,detail);
  gestures(body,detail);
  return body.part('地藏 · 头面',()=>jiuhuaHead(body,detail));
}
