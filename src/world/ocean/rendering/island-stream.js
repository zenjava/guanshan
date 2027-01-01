import {globalPoint} from '../domain/geography.js';
import {section} from '../../water/domain/mechanics.js';
import {streamSurface} from '../../water/rendering/stream.js';

const {atan2,ceil,hypot,max,min,sin}=Math;
const strips=8, stride=strips+1;

// The final reach follows the exposed shelf at ebb. Keep sampling beyond the
// lowest astronomical tide so changes in waterline only change the draw range.
function buildChannel(geo,island,profile){
  const {source,mouth,length,center,river,dry}=profile;
  const discharge=dry?.06:1.2+length*.00045;
  const n=max(128,min(640,ceil(length/1.4)));
  const rows=[],positions=[],uv=[],indices=[],reach=[];
  for(let i=0;i<=n;i++){
    const x=i===n?mouth:source+length*i/n;
    rows.push({x,z:center(x),...river(x)});
  }
  const outlet=rows[n];
  for(let i=1;i<=60;i++){
    const x=mouth+i*.5,z=outlet.z;
    const level=min(rows.at(-1).level,profile.ground(x,z)+.06);
    rows.push({x,z,width:outlet.width,level});
    if(level< -2.5)break;
  }

  let distance=0,travel=0,prior;
  for(let i=0;i<rows.length;i++){
    const row=rows[i],a=rows[i-1]||row,b=rows[i+1]||row;
    const dx=b.x-a.x,dz=b.z-a.z,span=hypot(dx,dz);
    const tangent=globalPoint(dx/span,dz/span);
    // Bed width is measured along local south. Project it perpendicular
    // to the centreline before solving the Manning section in metres.
    const slope=max(.001,(a.level-b.level)/span);
    const flow=section(row.width*dx/span,slope,.039,discharge);
    if(prior){
      const ds=hypot(row.x-a.x,row.z-a.z);
      distance+=ds;
      travel+=ds*.5*(1/prior.speed+1/flow.speed);
    }
    const bend=a===row||b===row?0:
      sin(atan2(b.z-row.z,b.x-row.x)-atan2(row.z-a.z,row.x-a.x));
    const foam=min(1,max(0,(slope-.014)/.081));
    const station={...flow,tx:tangent.x,tz:tangent.z,distance,travel,bend,
      impactFoam:.34*foam*foam*(3-2*foam)};
    prior=station;
    for(let j=0;j<=strips;j++){
      const f=j*2/strips-1,k=i*stride+j;
      const z=row.z+f*row.width*.5;
      // The coast can intersect one side of the channel several metres
      // before the other. Let the exposed lip spill onto the local shelf.
      const level=row.x>mouth-row.width?
        min(row.level,profile.ground(row.x,z)+.06):row.level;
      positions.push(row.x,geo.seaLevel+level+.012,z);
      uv.push((row.x-source)/length,f);
      reach.push(station);
      if(i&&j)indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
    }
  }

  // streamSurface balances each run of equal x as one cross-section. Rotate
  // positions only after balancing. Its shader uses world-space attributes
  // directly, so an object transform would leave both light and flow skewed.
  const mesh=streamSurface(positions,uv,indices,null,false,[],reach);
  const g=mesh.geometry,p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const world=globalPoint(island.e+positions[3*i],island.s+positions[3*i+2]);
    p.setXYZ(i,world.x,positions[3*i+1],world.z);
  }
  mesh.name=island.name+' · 溪流';
  mesh.renderOrder=3;
  return mesh;
}

export function islandStream(group,geo,island,profile){
  let mesh;
  const origin=globalPoint(island.e,island.s);
  const range=island.scale*1.6+1150;
  // The shared hydroUniforms already integrate rainfall and the river clock.
  // Visibility changes must neither restart nor advance those uniforms.
  return function update(t,camera,habitat){
    const {x,y,z}=camera.position;
    const near=hypot(x-origin.x,z-origin.z,y-geo.seaLevel)<range;
    if(!near||habitat.water<=.08){
      if(mesh)mesh.visible=false;
      return;
    }
    if(!mesh){
      mesh=buildChannel(geo,island,profile);
      group.add(mesh);
    }
    const g=mesh.geometry,p=g.attributes.position,line=geo.line?.value??geo.seaLevel;
    // Include the intersecting strip. The ocean depth test hides its submerged
    // end and avoids a gap when the changing tide cuts across a long segment.
    let lo=0,hi=p.count/stride-1;
    while(lo<hi){
      const mid=(lo+hi)>>1;
      if(p.getY(mid*stride+strips/2)>line-.12)lo=mid+1;
      else hi=mid;
    }
    g.setDrawRange(0,lo*strips*6);
    mesh.visible=lo>0;
  };
}
