import {InstancedMesh, Matrix4} from 'three';
import {recordPlant, samplePlant, samples} from '../../../features/gallery/domain/catalogue.js';
import {brook, channel, width} from '../../water/domain/creek-course.js';
import {reserveWater} from '../../water/domain/watershed.js';
import {roadOccupied} from '../../terrain/rendering/village-roads.js';
import {isBrook, laneHomestead} from '../../terrain/application/valley.js';
import {courtOccupied} from '../../../features/basketball/rendering/court.js';
import {heritageOccupied} from '../../village/rendering/heritage-ground.js';
import {leftHome} from '../../village/rendering/leftbank.js';
import {schoolOccupied} from '../../village/rendering/schoolyard.js';
import {vegetationDamage} from '../application/vegetation-damage.js';
import {fujianGroups} from '../domain/fujian-species.js';
import {fallInstances} from './plant-fall.js';
import {plantRandom, point, turn} from './fujian-mesh.js';
import {fujianModel} from './fujian-models.js';
import {fujianMaterials} from './fujian-material.js';

const bank=(x,side,buffer)=>[x,channel(x)+side*(width(x)+buffer)];
const sites={
  tree:[
    [[-29,16],[-44,52]], [[34,11],[-27,-27]], [[-25,24],[45,27]], [[-41,32],[34,49]],
    [[-25,11],[41,33]], [[-31,-20],[-48,29]], [[32,-25],[49,-17]],
    [[-32,-12],[39,-26]], [[-40,18],[30,41]], [[-43,-15],[52,12]],
  ],
  shrub:[
    [[-20,29],[27,-14]], [[-23,7],[32,24]], [[-33,22],[27,5]], [[-31,13],[35,-16]],
    [[-25,34],[35,28]], [[-30,28],[40,31]], [[-31,34],[27,-22]],
  ],
  flower:[
    [[-22,31],[-24,35]], [[-26,24],[30,34]], [[-24,28],[-36,29]],
    [[-27,16],[-24,8]], [[-35,31],[36,37]], [[-34,34],[-22,28]], [[-26,8],[25,1]],
    [[-28,34],[-20,30]], [[-24,25],[-32,28]],
  ],
  vine:[
    [[-35,36]], [[-24,21]], [[-35,27]], [[32,31]], [[-23,33]], [[37,36],[-39,27],[-43,31]],
  ],
  grass:[
    [[-42,29],[39,35]], [[-38,28],[40,42]], [[-31,24],[32,28]], [[-30,20],[37,28]],
    [bank(-45,-1,2.8),bank(-39,-1,2.9),bank(-20,1,3.1)], [bank(-48,-1,1.99),bank(-56,-1,2.04)],
    [[-35,9],[-21,-12]], [[-31,6],[-24,13]],
  ],
};

const number={tree:1,shrub:4,flower:7,vine:1,grass:6};
const offsets={tree:3.8,shrub:2.35,flower:1.48,vine:3.9,grass:2.0};
const near={tree:14,shrub:8,flower:5,vine:11,grass:6};
const radius=(s,kind)=>kind==='tree'?s.h*s.spread*.75:kind==='vine'?s.h*.53:s.h*.55;
const growsOnBank=s=>s.id==='reed'||s.id==='sweet-flag';

function gardenLocations(terrain){
  const reserved=[];
  function clear(x,y,z,margin){
    const edge=Math.min(margin,.94);
    const probes=[[0,0],[-edge,0],[edge,0],[0,-edge],[0,edge]];
    return !terrain.isBlocked(x,z)&&!roadOccupied(x,z,margin+.24)
      &&!heritageOccupied(x,z,margin)&&!schoolOccupied(x,z,margin)&&!courtOccupied(x,z,margin)
      &&!laneHomestead(x,z,margin)&&!leftHome(x,z,margin)
      &&!reserveWater(x,z,margin)&&!isBrook(x,z)
      &&!probes.some(([dx,dz])=>terrain.roadSurface(x+dx,z+dz,y));
  }
  return function place(s,kind,anchors,rand){
    const positions=[];
    for(const [ax,az] of anchors){
      let placed=0;
      const wet=growsOnBank(s);
      for(let i=0;i<100&&placed<number[kind];i++){
        const a=i*2.39996+rand(-.12,.12);
        const r=i===0?0:Math.sqrt((i+.3)/100)*offsets[kind];
        const x=ax+r*Math.cos(a),z=az+r*Math.sin(a),y=terrain.ground(x,z);
        const size=rand(.83,1.14),m=size*radius(s,kind);
        if(!Number.isFinite(y)||!clear(x,y,z,m)||reserved.some(p=>Math.hypot(p.x-x,p.z-z)<(p.r+m)*.93))continue;
        if(wet&&(y<brook(x)+.49||Math.abs(z-channel(x))<width(x)+1.45))continue;
        const slope=Math.max(...[[-.5,0],[.5,0],[0,.5],[0,-.5]].map(([dx,dz])=>Math.abs(terrain.ground(x+dx,z+dz)-y)));
        if(slope>(kind==='vine'?.17:kind==='tree'?.55:wet?.42:.34))continue;
        // A trellis is set along the contour, with both posts on allowed ground.
        let yaw=rand(0,turn);
        if(kind==='vine'){
          const dx=terrain.ground(x+.4,z)-terrain.ground(x-.4,z);
          const dz=terrain.ground(x,z+.4)-terrain.ground(x,z-.4);
          yaw=Math.atan2(dx,dz);
          const reach=m*.86,deltaX=reach*Math.cos(yaw),deltaZ=-reach*Math.sin(yaw);
          if([-1,1].some(k=>Math.abs(terrain.ground(x+k*deltaX,z+k*deltaZ)-y)>.21 ||
              !clear(x+k*deltaX,y,z+k*deltaZ,.20)))continue;
        }
        positions.push({x,y,z,size,yaw});
        reserved.push({x,z,r:m});
        placed++;
      }
      if(kind==='vine'&&positions.length)break;
    }
    return positions;
  };
}

function batch(scene,s,geometry,transforms,{material,depth}){
  const mesh=new InstancedMesh(geometry,material,transforms.length);
  mesh.name='福建草木 · '+s.name;
  for(const [i,matrix] of transforms.entries())mesh.setMatrixAt(i,matrix);
  mesh.computeBoundingSphere();
  mesh.boundingSphere.radius+=.65;
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  mesh.customDepthMaterial=depth;
  scene.add(mesh);
  return mesh;
}

function exhibit(s,kind,positions,transforms,details,damage,terrain){
  let portrait,best=-Infinity;
  const wet=growsOnBank(s);
  const edge=kind==='tree'?s.h*s.spread:s.h*.56;
  for(const [i,{x,y,z,size}] of positions.entries()){
    let subject,score=-Infinity;
    const towardWater=Math.sign(channel(x)-z);
    const matrix=transforms[i];
    for(const item of details){
      const {p}=item;
      const waterSide=wet?towardWater*(matrix.elements[2]*p.x+matrix.elements[10]*p.z):0;
      const scoreHere=(Math.hypot(p.x,p.z)+p.z*.34+1.9*waterSide)/edge-.19*Math.abs(p.y/s.h-.63);
      if(scoreHere>score){score=scoreHere;subject=item}
    }
    if(!subject)continue;
    const target=subject.p.clone().applyMatrix4(matrix);
    const heading=wet?Math.atan2(towardWater,.17):Math.atan2(target.z-z,target.x-x);
    const reach=Math.max(.20,Math.min(kind==='tree'?1.28:.68,subject.size*4.5+.13));
    // Try viewing the same organ from the sides before picking a specimen.
    // This gives low plants a clear sightline in existing undergrowth.
    for(const angle of [0,-.65,.65,-1.34,1.34]){
      const outward=point(Math.cos(heading+angle),0,Math.sin(heading+angle));
      const eye=target.clone().addScaledVector(outward,reach);
      eye.y=Math.max(eye.y+reach*(wet?.69:.38),terrain.ground(eye.x,eye.z)+.22);
      const hit=damage.trace(eye,target,.91);
      const rank=(hit?.t??1)-Math.hypot(x-2,z-17)*.004-Math.abs(angle)*.043;
      if(rank>best){
        best=rank;
        portrait={x,y,z,h:s.h*size,eye,target,outward};
      }
    }
  }
  if(!portrait)return;
  const {x,y,z,h,eye,target,outward}=portrait;
  const distance=Math.max(h*1.65,kind==='vine'?2.7:1.06);
  const wideTarget=point(x,y+h*.51,z);
  const wideEye=wideTarget.clone().addScaledVector(outward,distance).add(point(0,distance*(wet?.64:.43),0));
  wideEye.y=Math.max(wideEye.y,terrain.ground(wideEye.x,wideEye.z)+.85);
  samplePlant(s.id,x,y,z,h);
  samples[s.id].views=[
    {eye:eye.toArray(),target:target.toArray(),fov:39},
    {eye:wideEye.toArray(),target:wideTarget.toArray(),fov:48},
  ];
}

function register(s,kind,positions,transforms,low,damage){
  const poses=[];
  for(const [i,{x,y,z,size}] of positions.entries()){
    const h=s.h*size;
    if(kind==='tree'){
      const instances=[{mesh:low,index:i}];
      poses.push(instances);
      damage.add({kind:'tree',x,y,z,h,crown:s.h*s.spread*size,trunk:s.h*.03*size,
        pose:fallInstances(transforms[i],instances,.65)});
    }else damage.addLow(kind,x,y,z,h,radius(s,kind)*size);
  }
  recordPlant(s.id,positions.length);
  return poses;
}

export async function plantFujian({scene,terrain},step){
  const place=gardenLocations(terrain),materials=fujianMaterials(),levels=[];
  const damage=vegetationDamage(scene);
  let seed=519272;
  for(const {kind,species} of fujianGroups){
    for(const [i,s] of species.entries()){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const positions=place(s,kind,sites[kind][i],plantRandom(seed));
      if(!positions.length)continue;
      const transforms=positions.map(({x,y,z,size,yaw})=>
        new Matrix4().makeRotationY(yaw).scale(point(size,size,size)).setPosition(x,y,z));
      const coarse=fujianModel(s,kind,seed,false);
      const low=batch(scene,s,coarse.geometry,transforms,materials);
      exhibit(s,kind,positions,transforms,coarse.details,damage,terrain);
      const poses=register(s,kind,positions,transforms,low,damage);
      levels.push({low,poses,positions,range:near[kind],s,kind,seed,high:null});
      if(i%2===1)await step('fujian-plants');
    }
    await step('fujian-'+kind);
  }
  const matrix=new Matrix4();
  return function updateFujian(camera){
    const {x,y,z}=camera.position;
    let next,closest=Infinity;
    for(const level of levels){
      const {s,high,low,poses,positions,range}=level;
      let distance=Infinity;
      for(const p of positions)distance=Math.min(distance,Math.hypot(p.x-x,p.y+s.h*p.size*.28-y,p.z-z));
      if(high){
        high.visible=distance<range*(high.visible?1.20:1);
        low.visible=!high.visible;
        if(distance>range*2.35){
          for(const instances of poses)instances.pop();
          high.removeFromParent();
          high.geometry.dispose();
          high.dispose();
          level.high=null;
        }
      }else if(distance<range&&distance<closest){
        closest=distance;
        next=level;
      }
    }
    // Create at most one new close mesh per frame. Copy the current poses
    // so a tree felled before entering close range keeps its fall transform.
    if(next){
      const {s,kind,seed,low,poses,positions}=next;
      const transforms=positions.map((_,i)=>{
        low.getMatrixAt(i,matrix);
        return matrix.clone();
      });
      const {geometry}=fujianModel(s,kind,seed,true);
      const high=batch(scene,s,geometry,transforms,materials);
      for(const [i,instances] of poses.entries())instances.push({mesh:high,index:i});
      next.high=high;
      low.visible=false;
    }
  };
}
