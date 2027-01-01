import * as T from 'three';
import {globalPoint,local,random} from '../domain/geography.js';
import {eastX,eastZ} from '../../village/domain/site.js';
import {fujianMaterials} from '../../flora/rendering/fujian-material.js';
import {fujianModel} from '../../flora/rendering/fujian-models.js';
import {fujianGroups} from '../../flora/domain/fujian-species.js';
import {tiles} from '../../graphics/surfaces.js';
import {buildIslandForest} from './island-canopy.js';

const {abs,cos,sin,sqrt,hypot}=Math;
const {smoothstep}=T.MathUtils;
const tau=2*Math.PI,rotation=Math.atan2(-eastZ,eastX);
const rockGeometry=new T.IcosahedronGeometry(1,1);
const rockMaterial=new T.MeshStandardMaterial({color:0x83756a,roughness:.96});
let forestMaterials;
const species=new Map(fujianGroups.flatMap(({kind,species})=>species.map(s=>[s.id,{s,kind}])));
const plantBook=new Map();
function plantMesh(id,near){
  const key=id+near;
  if(!plantBook.has(key)){
    const {s,kind}=species.get(id);
    plantBook.set(key,fujianModel(s,kind,1739+s.id.length*111,near).geometry);
  }
  return plantBook.get(key);
}
const temp=new T.Object3D();
function batch(group,geometry,material,rows,project,seaLevel){
  if(!rows.length)return;
  const mesh=new T.InstancedMesh(geometry,material,rows.length);
  for(const [i,[x,y,z,a,scale,stretch=1]] of rows.entries()){
    const world=project(x,z);
    temp.position.set(world.x,seaLevel+y,world.z);temp.rotation.set(0,a+rotation,0);temp.scale.set(scale,scale*stretch,scale);
    temp.updateMatrix();mesh.setMatrixAt(i,temp.matrix);
  }
  mesh.computeBoundingSphere();group.add(mesh);
  return mesh;
}
// The same plant library supplies all three islands. Assign cohorts by cover,
// exposure and distance from flowing water, then scatter in local clusters.
const planting={
 canopy:['small-leaf-banyan','camphor','schima','sweetgum','chinaberry','bayberry','sawtooth-oak'],
 woodland:['gardenia','azalea','nandina','jasmine','sword-fern','brake-fern','white-hosta','violet','mock-strawberry'],
 meadow:['silvergrass','fountain-grass','green-foxtail','golden-hypericum','wild-chrysanthemum','dianthus','red-spider-lily'],
 shore:['pittosporum','cogon','silvergrass','hibiscus','fountain-grass','dianthus','wild-chrysanthemum'],
 rock:['pittosporum','cogon','cogon','silvergrass','golden-hypericum','dianthus','green-foxtail'],
 wet:['reed','sweet-flag','blue-iris','fringed-iris','sword-fern','brake-fern'],
};

export function islandPlants(group,geo,o,L){
  forestMaterials??=fujianMaterials();
  const {seaLevel}=geo;
  const project=(x,z)=>globalPoint(o.e+x,o.s+z);
  const relative=p=>{
    const origin=local(p.x,p.z);
    return {x:origin.e-o.e,z:origin.s-o.s};
  };
  const R=o.scale,rng=random(711+R),bank=new Map(),counts=new Map();
  const {source,mouth}=L;
  const packed=Object.fromEntries(['tree','shrub','grass','flower'].map(kind=>[kind,new Map()]));
  const spacing={tree:2.75,shrub:.68,grass:.26,flower:.19};
  const inChannel=(x,z,margin=.56)=>x>=source-2&&x<=mouth+1&&abs(z-L.center(x))<L.river(x).width*margin;
  function put(id,x,z,a,size,near=false){
    const y=L.ground(x,z);
    if(y<.72||inChannel(x,z))return;
    const {kind}=species.get(id);
    const bins=packed[kind],step=spacing[kind],cx=Math.floor(x/step),cz=Math.floor(z/step);
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
      const old=bins.get((cx+dx)+','+(cz+dz));
      if(old?.some(([u,v])=>(u-x)**2+(v-z)**2<step**2))return;
    }
    const cell=cx+','+cz;
    if(!bins.has(cell))bins.set(cell,[]);
    bins.get(cell).push([x,z]);
    const key=id+Number(near);
    if(!bank.has(key))bank.set(key,{id,near,rows:[]});
    bank.get(key).rows.push([x,y-.065,z,a,size]);
    counts.set(id,(counts.get(id)||0)+1);
  }
  function cluster(id,x,z,count,radius,near=false,size=1){
    for(let i=0;i<count;i++){
      const a=rng()*tau,dist=i?radius*sqrt(rng()):0;
      put(id,x+cos(a)*dist,z+sin(a)*dist,rng()*tau,size*(.74+.58*rng()),near);
    }
  }
  // A seed belongs to a species and claims a nearby patch. The winning
  // seed gives the patch its dominant species, and radius varies by site.
  function patchSeeds(palette,count,minU,maxU){
    return Array.from({length:count},(_,i)=>{
      const a=rng()*tau,u=minU+(maxU-minU)*sqrt(rng()),[x,z]=L.point(a,u);
      return {x,z,id:palette[i%palette.length],spread:.72+.54*rng()};
    });
  }
  function matchPatch(patches,x,z){
    let best=Infinity,found=null;
    for(const seed of patches){
      const d=((x-seed.x)**2+(z-seed.z)**2)/seed.spread;
      if(d<best){best=d;found=seed}
    }
    return {id:found.id,distance:sqrt(best)};
  }
  const canopy=patchSeeds(planting.canopy,R>500?69:38,.10,.86);
  const woodland=patchSeeds(planting.woodland,R>500?95:45,.13,.88);
  const meadow=patchSeeds(planting.meadow,R>500?77:36,.26,.92);
  const shore=patchSeeds(L.dry?planting.rock:planting.shore,L.dry?34:R>500?76:47,.66,.99);
  const margin=R>500?42:R>200?23:13;
  const total=Math.min(9250,Math.round(o.area/370)+455);
  for(let i=0;i<total;i++){
    const a=rng()*tau,u=.975*sqrt(rng()),[x,z]=L.point(a,u);
    const h=L.ground(x,z),slope=hypot(L.ground(x+2,z)-h,L.ground(x,z+2)-h)*.5;
    if(h<1.2||slope>1.02||inChannel(x,z,.80))continue;
    const node=.5+.5*sin(x*.019+sin(z*.021)*2)*cos(z*.022);
    const exposed=L.dry||u>.84||slope>.65;
    if(exposed){
      const {id,distance}=matchPatch(shore,x,z);
      if(distance>margin*1.65&&rng()<.67)continue;
      cluster(id,x,z,L.dry?4:3,2.7,false,.72+rng()*.57);
    }else if(node>.24){
      if(i%4===0)cluster(matchPatch(woodland,x,z).id,x,z,5,4.4);
    }else if(i%3!==0){
      cluster(matchPatch(node>.13?woodland:meadow,x,z).id,x,z,5,4.9);
    }
  }

  // Reserve several contiguous reaches for each wetland species. Growth
  // on the two banks is offset so the plant bands do not appear mirrored.
  const reaches=L.dry?9:R>500?30:20;
  const wet=L.dry?['cogon','sweet-flag']:planting.wet;
  for(const side of [-1,1]){
    for(let reach=0;reach<reaches;reach++){
      const wetId=wet[(reach+Math.floor(reach/3)+(side===1?2:0))%wet.length];
      const clumps=L.dry?5:8;
      for(let i=0;i<clumps;i++){
        const t=(reach+.12+.76*(i+.37*rng())/clumps)/reaches;
        const x=source+L.length*(.18+.81*t);
        const edge=L.river(x).width;
        const z=L.center(x)+side*(edge*.75+.22+rng()*2.6);
        cluster(wetId,x,z,3+(i%4),1.56,false,wetId==='reed'?.65:.94);
        if(i%2===0){
          const bankZ=z+side*(4+rng()*14);
          const id=matchPatch(L.dry?shore:woodland,x,bankZ).id;
          cluster(id,x,bankZ,4,3.8);
        }
      }
    }
  }

  const fx=L.source+L.length*.88,fz=L.center(fx)-L.river(fx).width*.9-8;
  if(!L.dry){
    const closeTall=[
      [-10,9,'schima',1.18],[4,-2,'small-leaf-banyan',1.15],[7,8,'camphor',1.08],
      [-14,-4,'sweetgum',1.02],[11,-11,'chinaberry',1.1],[-10,14,'bayberry',1.18],
      [15,6,'sawtooth-oak',1.02],[-17,-9,'camphor',.98],
    ];
    closeTall.forEach(([dx,dz,id,size],i)=>put(id,fx+dx,fz+dz,i*.86,size,true));
    const pockets=[
      [-3,-2,'sword-fern',15,2.5,1.19],[-1,0,'azalea',5,2.5,1.2],
      [1,-3,'red-spider-lily',13,2.3,.98],[5,4,'white-hosta',11,2.6,1.1],
      [3,-5,'brake-fern',12,3.0,1.05],[8,-4,'violet',17,2.8,1.18],
      [8,3,'gardenia',6,2.6,1.10],[-7,-4,'nandina',7,3.1,1.11],
      [4,8,'mock-strawberry',15,2.7,1.05],[-3,6,'jasmine',7,2.4,1.11],
      [11,7,'golden-hypericum',7,2.7,1.17],[-1,-8,'silvergrass',9,2.6,1.01],
      [20,-9,'wild-chrysanthemum',15,4,1.13],[12,-12,'fountain-grass',10,3.6,1.06],
      [5,-15,'green-foxtail',21,3.8,.94],
    ];
    pockets.forEach(([dx,dz,id,count,radius,size])=>{
      const x=fx+dx,z=fz+dz;
      cluster(id,x,z,Math.round(count*1.55),radius*1.09,true,size);
      // Ferns and ground cover spread into small neighbouring colonies.
      if(['sword-fern','brake-fern','violet','mock-strawberry','white-hosta'].includes(id)){
        cluster(id,x+1.9,z+2.8,Math.ceil(count*.68),radius*.71,false,size*.86);
      }
    });

    // Place bands across the field of view of the creek camera. The tall
    // reeds form patches instead of screening the whole shore.
    const creekX=source+L.length*.775;
    for(const [dx,side,id,count,radius] of [
      [8,-1,'sweet-flag',18,2.2],[12,1,'blue-iris',16,2.3],
      [19,-1,'fringed-iris',15,2.4],[20,1,'reed',14,2.5],
      [29,-1,'reed',11,2],[33,1,'silvergrass',12,2.5],
      [37,-1,'brake-fern',14,2.8],[43,1,'pittosporum',8,3.4],
      [51,-1,'cogon',10,2.6],[55,1,'hibiscus',5,3.2],
    ]){
      const x=creekX+dx;
      if(x>=mouth-1)continue;
      const z=L.center(x)+side*(L.river(x).width*.76+radius*.62);
      cluster(id,x,z,Math.round(count*1.30),radius*1.04,true,id==='reed'?.72:1.05);
      if(x+4<mouth-1)cluster(id,x+4,z+side*1.4,Math.ceil(count*.55),radius*.83,false,.90);
    }
  }else{
    for(let i=0;i<22;i++){
      const a=1.9+i*.14, [x,z]=L.point(a,.77+.16*rng());
      cluster(matchPatch(shore,x,z).id,x,z,5+i%4,3.05,true,.87);
    }
  }
  for(const {id,near,rows} of bank.values())batch(group,plantMesh(id,near),forestMaterials.material,rows,project,seaLevel);
  const forest=buildIslandForest({
    group,R,dry:L.dry,ground:L.ground,polar:L.polar,
    river:(x,z)=>inChannel(x,z,.71),
    choice:(x,z)=>matchPatch(canopy,x,z).id,species,plantMesh,
    plantMaterial:forestMaterials.material,project,relative,rotation,seaLevel,rng:random(5827+Math.round(R*17)),
    keepers:[...bank.values()].filter(b=>species.get(b.id).kind==='tree'),
  });
  for(const [id,count] of forest.counts)counts.set(id,(counts.get(id)||0)+count);
  const rocks=[];
  rockMaterial.map=tiles.rock;
  for(let i=0;i<155;i++){
    const x=source+L.length*(.1+.89*rng()),side=rng()>.5?1:-1;
    const z=L.center(x)+side*(L.river(x).width*.60+.5+rng()*13);
    const h=L.ground(x,z),size=(L.dry?.8:.59)+rng()*1.55;
    if(h>.4)rocks.push([x,h-size*.25,z,rng()*tau,size,.44+rng()*.38]);
  }
  batch(group,rockGeometry,rockMaterial,rocks,project,seaLevel);
  const totalPlanted=[...counts.values()].reduce((sum,count)=>sum+count,0);
  return {counts,totalPlanted,forest};
}
