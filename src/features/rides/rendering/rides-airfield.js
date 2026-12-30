// A fictional ridge-top short deck. Create it only when the aircraft is
// selected. It never flattens or participates in the original village terrain.
import {Vector3} from 'three';
import {coachwork,finish,amber,redLamp,light,steel,graphite} from './ride-auto-kit.js';
import {landType} from '../../../world/terrain/application/relief.js';

const {sin,cos,hypot,atan2,min,max}=Math;
const sites=new WeakMap();
const point=(site,u,v)=>new Vector3(site.x+u*site.c+v*site.s,site.y,site.z-u*site.s+v*site.c);
function walkingPoint(ground,site){
  // The auxiliary deck only exists while flying. Choose actual solid terrain
  // with room for the full standing character for dismount and vehicle swap.
  let best,cost=Infinity;
  for(let d=0;d<=62;d+=6){
    for(let i=0;i<(d?12:1);i++){
      const a=i*Math.PI/6,x=site.x+d*sin(a),z=site.z+d*cos(a);
      if(ground.obstacle(x,z))continue;
      let lo=Infinity,hi=-Infinity;
      for(const [u,v] of [[1,0],[-1,0],[0,-1],[0,1]]){
        if(ground.obstacle(x+u,z+v)){hi=Infinity;break}
        const h=ground.at(x+u,z+v);
        lo=min(lo,h);hi=max(hi,h);
      }
      const penalty=d*.07+(hi-lo)*5+(landType(x,z)===10?5:0);
      if(penalty<cost){cost=penalty;best=new Vector3(x,ground.at(x,z),z)}
    }
    if(best&&cost<d*.07)break;
  }
  return best;
}
function siteFor(ground){
  if(sites.has(ground))return sites.get(ground);
  let site,score=Infinity;
  // Favour open, relatively level ridges on the NW side of the village.
  // The runway points towards the valley, away from the approach road.
  for(const [x,z] of [[224,-412],[302,-468],[144,-401],[362,-414],[222,-531],[138,-362],[451,-511]]){
    const heading=atan2(-x,-z),s=sin(heading),c=cos(heading);
    const candidate={x,z,heading,s,c};
    if(ground.obstacle(x,z))continue;
    let low=Infinity,high=-Infinity,trees=0;
    for(const u of [-14,0,14,28])for(const v of [-28,-10,8,26,44]){
      const p=point(candidate,u,v),y=ground.at(p.x,p.z);
      low=min(low,y);high=max(high,y);
      if(landType(p.x,p.z)===10)trees++;
    }
    const cost=(high-low)+trees*.8-high*.09+hypot(x,z)*.012;
    if(cost>=score)continue;
    const exit=walkingPoint(ground,candidate);
    if(!exit)continue;
    site={...candidate,exit};
    score=cost;
  }
  if(!site){
    const x=224,z=-412,heading=atan2(-x,-z);
    site={x,z,heading,s:sin(heading),c:cos(heading),exit:new Vector3(-14,ground.at(-14,31.77),31.77)};
  }
  let y=-Infinity;
  // The regular canopy is 7–18 m tall. Leave clearance even for foliage
  // overhanging the deck and during a turn on the taxi strip.
  for(let u=-20;u<=36;u+=4)for(let v=-36;v<=52;v+=4){
    const p=point(site,u,v);
    const top=ground.high(p.x,p.z);
    y=max(y,top+(landType(p.x,p.z)===10?21:5));
  }
  site.y=y;
  sites.set(ground,site);
  return site;
}
export function jetSpawn(ground){
  const {x,z,y,heading}=siteFor(ground);
  return {x,z,y,heading,offset:0};
}

export function createJetField(scene,ground){
  const site=siteFor(ground);
  const b=coachwork(),grey=finish(0x555d61,.88,.04),concrete=finish(0x838689,.86,.01);
  const deck=[0x676d6f,0x6a7174,0x64696a,0x6c7171].map(c=>finish(c,.88,.03));
  const paint=finish(0xe4e3d4,.85,.02),yellow=finish(0xefad35,.77,.02);
  const seam=finish(0x353b3f,.77,.25),blue=finish(0x6bddff,.33,.05,1.4);
  function slab(x,z,w,l){
    b.box([x,-.52,z],[w,.97,l],grey);
    b.box([x,-1.08,z],[w-.55,.25,l-.55],graphite);
    b.box([x,-.12,z],[w,.18,l],seam);
    for(let i=0;i<w;i+=4)for(let j=0;j<l;j+=4){
      b.box([x+(i+2)-w*.5,-.029,z+(j+2)-l*.5],[3.978,.058,3.978],deck[(i*7+j*3+i*j/4)/4&3]);
    }
  }
  slab(0,8,28,72);
  slab(22,12,16,20);
  function columns(x,from,to,step){
    const side=x<0?-1:1;
    for(let z=from;z<=to;z+=step){
      const p=point(site,x,z),base=min(-3,ground.at(p.x,p.z)-site.y-1.5);
      b.box([x,base*.5-.5,z],[1.55,-1-base,1.52],concrete);
      b.box([x,-1.55,z],[2.4,1.04,2.7],grey);
      b.box([x+side*.89,-1.65,z],[.58,1.29,2.1],steel);
      if(z<to){
        b.box([x,-2.35,z+step*.5],[.82,.54,step],graphite);
        for(const o of [-1,1])b.rod([x,-2.65,z+step*.5+o*step*.49],[x,-9.3,z+step*.5-o*step*.49],.236,steel);
      }
    }
  }
  columns(-11,-24,40,8);columns(11,-24,40,8);columns(27,4,20,8);
  function stripe(x,z,w,d,shade=paint,angle=0){
    b.box([x,.005,z],[w,.01,d],shade,0,angle?[0,angle,0]:null);
  }
  for(const side of [-1,1]){
    stripe(side*10.55,8,.19,70.5);
    stripe(side*11.56,8,.085,70.5,yellow);
    for(let z=-26;z<=42;z+=4){
      b.box([12.6*side,.008,z],[.58,.04,.27],graphite);
      b.box([12.6*side,.051,z],[.44,.07,.186],z>37?redLamp:blue);
      b.box([side*13.68,-.16,z],[.42,.52,3.96],steel);
    }
    for(let z=-26;z<43;z+=1.6){
      if(side>0&&z>1&&z<23)continue;
      stripe(13.12*side,z,.23,.89,yellow,side*.76);
    }
    for(let i=0;i<6;i++){
      stripe(side*(1.05+i*1.52),37,1.02,6.1);
      stripe(side*(1.05+i*1.52),-22,1.02,4.6);
    }
    for(const z of [-26,42.8])for(let x=1;x<12;x+=2.2){
      b.box([x*side,.058,z],[.78,.105,.23],z>0?redLamp:light);
    }
    for(let j=0;j<2;j++){
      const x=side*(1.36+.33*j);
      for(let k=0;k<9;k++)stripe(x,2.85*k-6,.13,2.75,deck[2],.002*side);
    }
    stripe(side*7.1,-.6,.21,11,yellow);
    stripe(side*5.5,4.85,3.36,.21,yellow);
    stripe(side*5.5,-6.05,3.36,.21,yellow);
    stripe(side*1.37,29,.48,4.3,paint,-side*.68);
  }
  for(let z=-14;z<=28;z+=5.7)stripe(0,z,.22,3);
  // Painted "06" read from the chase camera. Left on screen is local +X.
  for(const side of [-1,1]){
    const x=side*2;
    for(const z of [11.4,16.8])stripe(x,z,2.95,.51);
    stripe(x+1.24,14.1,.48,5);
    if(side===1)stripe(x-1.24,14.1,.48,5);
    else{
      stripe(x-1.24,12.8,.48,2.6);
      stripe(x,14.1,2.4,.48);
    }
  }
  for(const x of [15.2,28.8])stripe(x,12,.2,17.5,yellow);
  for(const z of [3.3,20.7])stripe(22,z,13.66,.2,yellow);
  for(let j=0;j<4;j++){
    const x=29.55,z=2.74+j*6.1;
    b.rod([x,.05,z],[x,1.43,z],.078,steel);
    b.rod([x,1.43,z],[x,1.61,z],.132,amber);
  }
  const field=b.make(scene,'云岭 · 山脊起降坪');
  field.position.set(site.x,site.y,site.z);
  field.rotation.y=site.heading;
  field.userData.exit=site.exit.clone();
  field.userData.heading=site.heading;
  field.updateMatrix();
  field.matrixAutoUpdate=false;
  field.castShadow=false;
  return field;
}
