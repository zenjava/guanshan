import {fujianGroups} from '../../../world/flora/domain/fujian-species.js';

// One count at the actual site of planting. Never count per-frame LOD
// replacements, visible draw calls or the parts of an instanced tree.
export const counts=Object.create(null),samples=Object.create(null);
export const sections=[
  {title:'村落与山林',unit:'株',items:[
    ['osmanthus','桂花'],['persimmon','柿树'],['camellia','山茶'],['tea','茶树'],
    ['pine','松树'],['fir','杉木'],['shade','庭院阔叶树'],['tree','村旁乔木'],
    ['heritage-canopy','古厝树木'],['peach','桃树'],['sakura','樱树'],
    ['wood-0','山林阔冠树'],['wood-1','山林窄冠树'],['wood-2','山林松形树'],['wood-3','山林杉形树']
  ]},
  {title:'花田与菜畦',unit:'株',items:[
    ['canola','油菜花'],['bed-0','畦作阔叶菜'],['bed-1','畦作直立菜'],['heritage-crop','古厝菜畦']
  ]},
  {title:'竹林',unit:'秆',items:[['bamboo','毛竹与新竹']]},
  {title:'灌木与地被',unit:'丛',items:[
    ['shrub_02','大叶灌丛'],['shrub_03','低矮灌丛'],['fern_02','林下蕨'],['grass_medium_02','禾草'],
    ['spray','杂灌木'],['turf','坡地草'],['heritage-grass','古厝地被'],['heritage-bush','古厝灌丛'],
    ['bed-3','田埂水草'],['hunt-grass','猎场草簇'],['pond-reeds','鳄鱼潭水草']
  ]},
  {title:'墙垣',unit:'条',items:[['ivy','沿墙藤蔓']]},
  {title:'潭边',unit:'茎',items:[['reeds','蒲苇']]},
  {title:'浮叶',unit:'片',items:[['pads','睡莲叶']]},
  {title:'水生花卉',unit:'朵',items:[['lily','睡莲']]},
  ...fujianGroups.map(({title,unit,species})=>({title,unit,items:species.map(s=>[s.id,s.name])})),
  {title:'远山景观树位',unit:'个',items:[
    ['atlas-snow-ridge','霁雪岭'],['atlas-cave-gate','地底岩洞入口'],['atlas-torrent','瀑布山'],
    ['atlas-putuo','普陀山'],['atlas-wutai','五台山'],['atlas-jiuhua','九华山'],['atlas-emei','峨眉山']
  ]}
];
export function recordPlant(key,n=1) {counts[key]=(counts[key]||0)+n}
export function samplePlant(key,x,y,z,h,detail) {
  const prev=samples[key];
  if(prev&&((prev.x-2)**2+(prev.z-17)**2 <= (x-2)**2+(z-17)**2))return false;
  samples[key]={x,y,z,h,detail};
  return true;
}
// Keep only a handful of views from different sides of the crown. We favour
// lower branches that move less in the wind, and outward-facing flowers.
function candidates(tree,parts,leaves,bloom) {
  const slots=[],{x,y,z,h}=tree;
  for(const [matrix] of parts){
    const m=matrix.elements,dx=m[12]-x,dz=m[14]-z;
    const az=Math.atan2(dx,dz),r=Math.hypot(dx,dz);
    const yaw=bloom?Math.atan2(m[4],m[6]):az;
    const pitch=bloom?Math.atan2(m[5],Math.hypot(m[4],m[6])):.21;
    const weight=r/h-(bloom?1.2:.61)*Math.abs((m[13]-y)/h-.356)
      +.13*Math.cos(yaw-az)+.052*Math.cos(az-.35);
    const slot=Math.floor((az+Math.PI)*6/Math.PI)%12;
    if(slots[slot]&&slots[slot].weight>=weight)continue;
    slots[slot]={weight,yaw,pitch,at:[m[12],m[13],m[14]],neighbours:[]};
  }
  // The same transforms used by the instanced leaf renderer. Retain only
  // possible occluders, without retaining the tree or its packed geometry.
  const shots=slots.filter(Boolean),reach=bloom?.413:.561;
  for(const shot of shots){
    const [X,Y,Z]=shot.at;
    for(let i=0;i<leaves.length;i++){
      const m=leaves[i][0].elements;
      if (Math.abs(m[12]-X)<reach&&Math.abs(m[13]-Y)<reach&&Math.abs(m[14]-Z)<reach)
        shot.neighbours.push(m);
    }
  }
  return shots;
}

// Sample disks along each folded leaf. Successive leaf bases along a shoot
// are also a useful approximation of the twig connecting them.
function blockers(shot,bloom) {
  const points=[],[X,Y,Z]=shot.at;
  let prev;
  for(const m of shot.neighbours){
    const x=m[12]-X,y=m[13]-Y,z=m[14]-Z;
    if(prev){
      const dx=prev[12]-m[12],dy=prev[13]-m[13],dz=prev[14]-m[14];
      if(dx*dx+dy*dy+dz*dz<.095**2)points.push(x+dx*.5,y+dy*.5,z+dz*.5,.006);
    }
    prev=m;
    const width=Math.hypot(m[0],m[1],m[2]),length=Math.hypot(m[4],m[5],m[6]);
    for(let j=0;j<6;j++){
      const t=(j+.5)/6,arc=Math.sin(t*Math.PI);
      const bend=.112*arc-.14*t*t;
      const w=width*.5*arc**(bloom?.85:.63)*(bloom?1:.892+.275*t);
      points.push(x+t*m[4]+bend*m[8],y+t*m[5]+bend*m[9],z+t*m[6]+bend*m[10],
        Math.max(w,length/12)+t*.008);
    }
  }
  return points;
}

// Test a narrowing cone between the flower/fruit and the eye, once when
// visiting this specimen. Ignore leaves behind it or inside the near clip.
function unobstructed(shots,bloom) {
  const distance=bloom?.156:.31,subject=bloom?.015:.05;
  // See the calyx from above when there is room. Preserve an upward view
  // under the branch for fruit with leaves crowding its shoulder.
  const tilts=bloom?[0,.23,-.25]:[0,.17,-.29,-.48,-.73];
  let best=-Infinity,selected,corridor;
  for(const shot of shots){
    const points=blockers(shot,bloom);
    for(const turn of [0,-.48,.48,-.93,.93])for(const tilt of tilts){
      const yaw=shot.yaw+turn,pitch=shot.pitch+tilt;
      const a=Math.sin(yaw)*Math.cos(pitch),b=Math.sin(pitch),c=Math.cos(yaw)*Math.cos(pitch);
      let gap=subject,blocked=0;
      for(let i=0;i<points.length;i+=4){
        const x=points[i],y=points[i+1],z=points[i+2],r=points[i+3];
        const depth=x*a+y*b+z*c;
        if(depth<-.003||depth>distance-.045+r)continue;
        const clearance=Math.sqrt(Math.max(0,x*x+y*y+z*z-depth*depth))-r;
        const space=clearance-subject*(1-depth/distance);
        if(space<0) blocked+=Math.min(1,-space/subject);
        gap=Math.min(gap,space);
      }
      const calyx=!bloom&&pitch>.14 ? .18 : 0;
      const score=shot.weight+calyx+.48*gap/subject-.22*blocked-(bloom?.35:.058)*turn*turn-.75*tilt*tilt;
      if(score>best){
        best=score;
        const [x,y,z]=shot.at;
        selected={detail:shot.at,eye:[x+distance*a,y+distance*b,z+distance*c]};
        corridor={points,a,b,c};
      }
    }
  }
  // The next framing pulls back along the same branch. Stop short of the
  // first intervening leaf and make up the field width with the lens.
  const {points,a,b,c}=corridor;
  let retreat=bloom ? .312 : .536;
  for(let i=0;i<points.length;i+=4){
    const x=points[i],y=points[i+1],z=points[i+2],r=points[i+3];
    const depth=x*a+y*b+z*c;
    if(depth<=distance-.055||depth>retreat+r)continue;
    if(x*x+y*y+z*z-depth*depth<(r+subject*.45)**2)
      retreat=Math.max(distance,Math.min(retreat,depth-r-.012));
  }
  return {...selected,pull:retreat/distance};
}

export function specimen(key,x,y,z,h,parts,leaves) {
  recordPlant(key);
  if((key==='osmanthus'||key==='persimmon')&&parts.length&&leaves){
    if(!samplePlant(key,x,y,z,h))return;
    const bloom=key==='osmanthus';
    const shots=candidates({x,y,z,h},parts,leaves,bloom);
    samples[key].detail=shots[0].at;
    samples[key].portrait=()=>unobstructed(shots,bloom);
    return;
  }
  let best=-Infinity,detail;
  for(const [m] of parts){
    const v=m.elements;
    const score=(v[14]-z)+.46*(v[12]-x)+.12*(v[13]-y);
    if(score>best){best=score;detail=[v[12],v[13],v[14]]}
  }
  samplePlant(key,x,y,z,h,detail);
}
