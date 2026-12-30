// Game coordinates in metres. The hunt follows the terrain but its area
// is the horizontal cadastral area, independent of slope and camera zoom.
import { eastX, eastZ, northX, northZ } from '../../../world/village/domain/site.js';

export const huntingSpot = Object.freeze({ x:-412, z:-38 });
export const meadow = Object.freeze({ x:-412, z:-52 });
export const huntMu = 40;
export const huntArea = huntMu * 2000 / 3;
export const huntRadius = Math.sqrt(huntArea / Math.PI);
export function inRange(x,z,margin=0) {
  return (x-meadow.x)**2+(z-meadow.z)**2 <= (huntRadius-margin)**2;
}
// The last mountain spur rises through the survey mesh. Both terrain grids
// share this gently rolling bench at the camp's elevation. The terrace
// ends before the channel of the fifth fall, including its spring pools.
export function meadowHeight(x,z) {
  const u=x-meadow.x, v=z-meadow.z;
  return 130.1-.038*u-.014*v+
    1.18*Math.sin(.056*u+.031*v)*Math.cos(.052*v-.012*u)
    +.38*Math.sin(.135*v-.055*u)*Math.cos(.094*u+.026*v);
}
export function gradeMeadow(x,z,old) {
  const u=x-meadow.x,v=z-meadow.z, outer=huntRadius+83;
  if (u*u+v*v>=outer*outer) return old;
  const t=Math.max(0,(Math.hypot(u,v)-huntRadius-10)/73);
  const bank=Math.min(1,Math.max(0,(z-49)/47));
  return old+(meadowHeight(x,z)-old)*(1-t*t*(3-2*t))*(1-bank*bank*(3-2*bank));
}
export const pond=Object.freeze({x:-469,z:-11,rx:14,rz:10});
export const waterDistance=(x,z)=>Math.hypot((x-pond.x)/pond.rx,(z-pond.z)/pond.rz);
export const gameSpecies = {
  elephant:{name:'大象',target:1.96,width:.91,depth:1.72,walk:1.16,run:5.65,fear:12,mass:3980,half:[1.72,1.06,.91],reach:4.4,yield:12,hoof:true,herd:true},
  rhino:{name:'犀牛',target:1.22,width:.68,depth:1.36,walk:1.01,run:6.45,fear:10,mass:1960,half:[1.36,.76,.68],reach:2.95,yield:9,hoof:true},
  giraffe:{name:'长颈鹿',target:2.113,width:.432,depth:1.135,walk:1.45,run:9.8,fear:14,mass:890,half:[1.135,.632,.432],reach:4,yield:7,hoof:true,herd:true},
  zebra:{name:'斑马',target:1.094,width:.329,depth:.832,walk:1.18,run:9.2,fear:12,mass:310,half:[.832,.425,.329],reach:1.98,yield:5,hoof:true,herd:true},
  gazelle:{name:'羚羊',target:.695,width:.147,depth:.509,walk:.97,run:8.26,fear:15,mass:46,half:[.509,.215,.147],reach:1.44,yield:3,hoof:true,herd:true},
  lion:{name:'狮子',target:.8,width:.33,depth:.90,walk:1.25,run:10.6,stretch:1.25,fear:6,mass:181,half:[.90,.36,.33],reach:2.16,yield:5},
  leopard:{name:'豹子',target:.575,width:.203,depth:.678,walk:1.07,run:11.9,stretch:1.54,fear:5.3,mass:57,half:[.678,.236,.203],reach:1.94,yield:3},
  croc:{name:'鳄鱼',target:.234,width:.339,depth:.89,walk:.51,run:3.9,stretch:.75,fear:3.6,mass:282,half:[.89,.209,.339],reach:2.67,yield:6},
  pig: { name:'野猪', target:.534, width:.24, depth:.51, walk:.77, run:4.26, fear:6.85, mass:73, half:[.49,.289,.236], yield:4 },
  hare: { name:'野兔', target:.144, width:.081, depth:.165, walk:.62, run:3.75, fear:5.15, mass:2.2, half:[.155,.091,.091], yield:1 },
  deer: { name:'梅花鹿', target:.724, width:.198, depth:.552, walk:.94, run:7.25, fear:11.4, mass:69, half:[.552,.238,.198], yield:4, reach:1.57, stretch:.72, hoof:true, herd:true },
  ibex: { name:'野山羊', target:.625, width:.212, depth:.502, walk:.79, run:5.9, fear:8.7, mass:58, half:[.502,.245,.212], yield:3, reach:1.34, stretch:.72, hoof:true, herd:true },
  fox: { name:'赤狐', target:.316, width:.094, depth:.268, walk:.93, run:5.6, fear:8.6, mass:6.1, half:[.268,.109,.094], yield:2, reach:.83, stretch:1.10 },
  badger: { name:'狗獾', target:.193, width:.144, depth:.29, walk:.59, run:3.65, fear:5.8, mass:10.3, half:[.29,.132,.144], yield:2, reach:.68, stretch:.92 },
  ringneck: { name:'环颈雉', target:.218, width:.088, depth:.188, walk:.54, run:3.45, fear:9.2, mass:1.24, half:[.163,.091,.083], yield:1, reach:.69, bird:true },
  quail: { name:'鹌鹑', target:.096, width:.05, depth:.098, walk:.36, run:2.63, fear:5.1, mass:.17, half:[.083,.049,.047], yield:1, reach:.36, bird:true, herd:true },
};

// Values E,N refer to the village map, not WebGL's X/Z axes. Stations are
// observation points, set back from the first animal instead of landing on it.
function patch(kind,name,e,n,count,range,step) {
  const x=meadow.x+eastX*e+northX*n, z=meadow.z+eastZ*e+northZ*n;
  const ratio=step/Math.hypot(e,n);
  return {kind,name,x,z,count,range,step,animal:gameSpecies[kind].name,
    landing:{x:x+(meadow.x-x)*ratio,z:z+(meadow.z-z)*ratio}};
}
export const habitats = [
  patch('deer','鹿鸣坡',0,62,6,27,19),
  patch('ibex','石角岭',54,32,5,25,16),
  patch('fox','松针径',23,-28,4,26,14),
  patch('badger','蕨谷',0,-62,4,21,11),
  patch('ringneck','锦羽林',-54,-32,6,23,14),
  patch('quail','穗草滩',-55,31,7,18,9),
  patch('elephant','象谷',32,53,2,29,24),
  patch('rhino','泥浴坡',73,6,2,27,20),
  patch('giraffe','高枝林',-32,52,3,30,25),
  patch('zebra','斑马坡',-35,-6,4,34,18),
  patch('gazelle','羚羊原',35,6,6,33,21),
  patch('lion','狮岩',-64,-3,1,58,15),
  patch('leopard','豹踪林',32,-57,1,56,17),
  {kind:'croc',name:'鳄鱼潭',animal:'鳄鱼',x:pond.x,z:pond.z,count:2,range:21,step:17,landing:{x:pond.x+16.7,z:pond.z-4}},
];
export const camp={kind:'camp',name:'山林营地',animal:'野猪与野兔',...meadow,landing:huntingSpot};
export const outposts = [camp,...habitats];

// Preserve the winding forest edge. The clearings only replace trees on
// the actual approaches and open glades; the rest of the forest stays put.
export function openGlade(x,z) {
  if (Math.abs(x-meadow.x)>huntRadius||Math.abs(z-meadow.z)>huntRadius) return false;
  const dx=x-meadow.x,dz=z-meadow.z;
  if (dx*dx+dz*dz<19*19||waterDistance(x,z)<1.42) return true;
  for (const h of habitats) {
    const u=h.x-meadow.x,v=h.z-meadow.z;
    const t=Math.min(1,Math.max(0,(dx*u+dz*v)/(u*u+v*v)));
    const w=4.1+Math.sin(x*.21+z*.13)+2.3*t*t;
    if ((dx-t*u)**2+(dz-t*v)**2<w*w) return true;
    const r=h.kind==='quail'?12:15;
    if ((x-h.x)**2+(z-h.z)**2<r*r) return true;
  }
  return false;
}

export function populateRange(terrain,random) {
  const residents=[];
  const valid=(x,z)=>inRange(x,z,2)&&!terrain.isBlocked(x,z)&&!terrain.roofAt(x,z)&&Number.isFinite(terrain.ground(x,z));
  for (const h of habitats) {
    if(h.kind==='croc'){
      residents.push(['croc','forest-croc-1',h.x+2,h.z-2,1.15,1,19,16,'croc'],
                     ['croc','forest-croc-2',h.x-6,h.z+5,-.4,.81,19,16,'croc']);
      continue;
    }
    const azimuth=Math.atan2(h.landing.z-h.z,h.x-h.landing.x);
    for(let j=0;j<h.count;j++) {
      let best=-Infinity, X=h.x, Z=h.z;
      for(let k=0;k<13;k++){
        const a=j*2.399963+k*1.851, r=j===0?k*.37:3.7+Math.sqrt(random())*(h.kind==='quail'?4.6:10.5);
        const x=h.x+Math.cos(a)*r,z=h.z+Math.sin(a)*r;
        if (!valid(x,z)||waterDistance(x,z)<1.32||residents.some(row=>
          (x-row[2])**2+(z-row[3])**2<Math.max(3.5,(gameSpecies[row[0]].depth+gameSpecies[h.kind].depth+.73)**2)))continue;
        const slope=Math.hypot(terrain.ground(x+.5,z)-terrain.ground(x-.5,z),terrain.ground(x,z+.5)-terrain.ground(x,z-.5));
        const weight=-slope-(j?0:.13)*r;
        if (weight>best){best=weight;X=x;Z=z}
        if(slope<.17)break;
      }
      if(!Number.isFinite(best))continue;
      const scale=j===0?1:.82+.26*random();
      const yaw=j===0?azimuth+1.92:random()*Math.PI*2;
      residents.push([h.kind,'forest-'+h.kind+'-'+(j+1),X,Z,yaw,scale,h.range,h.range,h.kind]);
    }
  }
  // Intermediate hollows between the main glades.
  for(const [i,[kind,e,n]] of [['pig',24,23],['pig',-25,24],['pig',-9,-82],['hare',27,-12],['hare',-24,-21],['hare',-76,5]].entries()) {
    const x=meadow.x+eastX*e+northX*n,z=meadow.z+eastZ*e+northZ*n;
    if(valid(x,z)&&waterDistance(x,z)>1.32)residents.push([kind,'hollow-'+i,x,z,random()*6.28,.87+.22*random(),21,21,'hollow']);
  }
  return residents;
}
