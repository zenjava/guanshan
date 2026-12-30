// Pixel centre-lines referred to checks/school/study.jpg (north up, 960 × 1024).
// The extended frame checks/heritage/hill.jpg uses [u+768,v+1024].
// The stepped fork is also visible in the village photographs. The narrow
// orchard crossings and paths concealed by trees are inferred connections.
// Heights follow the local DSM with relief adjusted to the modelled aprons.
import { CatmullRomCurve3, Vector3 } from 'three';
import { scene as roadScene, origin, patch, quad, tint, mats } from '../../graphics/model.js';
import { surface, shared, tiles } from '../../graphics/surfaces.js';
import { laneHomestead as nearPhotographedHouse } from '../application/valley.js';
import { site, eastX, northX, eastZ, northZ } from '../../village/domain/site.js';

const {abs,max,min,hypot,floor,sqrt,sin}=Math;
const clamp=t=>max(0,min(1,t));
const ramp=t=>clamp(t)**2*(3-2*clamp(t));
const lerp=(a,b,t)=>a+(b-a)*t;
function position([u,v,h]){
  const east=(118.3241+.005*u/960-site.longitude)*100895;
  const north=(25.0735-.0053*v/1024-site.latitude)*110773;
  return new Vector3(east*eastX+north*northX,h,east*eastZ+north*northZ);
}

// Width is the usable tread. Type 0 is village concrete, 1 is earth and
// gravel, and 2 is a short stone landing outside an existing courtyard.
const alignments=[
  ['tower', 1.72, 0, [
    [472.6,220.5,7.25], [458,219,7.5], [440,216,8.18], [422,214,9.2],
    [402,213,10.77], [385,217,12.16], [357,224,14.42], [340,227,15.73],
    [327,230,16.87]
  ]],
  ['chengqi', 2.06, 0, [
    [327,230,16.87], [326,248,17.18], [330,269,16.88], [343,288,15.07],
    [349,298,14.28], [360.46,295.6,14.1], [384,289,14.1], [411.97,281.19,14.1]
  ]],
  ['upper-run', 1.41, 1, [
    [349,298,14.28], [332,307,12.3], [315,324,9.1], [318,341,6.3],
    [329,356,3.86], [337,378,1.36], [332,389,0.75]
  ]],
  ['school-link', 1.84, 1, [
    [582,335.68,-5.1], [601,339,-5.7], [616,349,-7.2], [610,361,-8.07],
    [594,373,-7.4], [572,382,-5.4], [556,387,-3.43], [533,394.4,-0.69]
  ]],
  ['court-to-west', 2.17, 0, [
    [533,394.4,-0.69], [520,396,0.12], [509,391,1.56], [494,381,3.73],
    [484,379,4.47], [455,379,4.94], [428,385,4.56], [409,384,4.18],
    [390,378,3.85], [373,378,3.14], [354,366,2.95], [337,378,1.36]
  ]],
  ['fork', 2.7, 0, [
    [332,389,0.75], [316,404,1.38], [302,403,2.34], [287,396,3.7],
    [279,391,5.04], [266,389,6.28], [241,392,8.14], [224,391,10.05],
    [211,387,11.65], [192.5,388.22,14.56], [185,389,15.55], [180,399,17.07], [177,421,17.43],
    [176,432,17.61], [154,436,19.62], [135,440,22.53], [110,437,25.21]
  ]],
  ['H01', 1.94, 0, [
    [279,391,5.04], [279,399,5.99], [280,410,7.35], [286.45,431.95,8.7]
  ]],
  ['fork-return', 1.62, 0, [
    [176,432,17.61], [191,428,16.79], [205,423,15.69], [216,416,14.38],
    [219,404,12.5], [224.7,398.5,11.31], [224,391,10.05]
  ]],
  ['H02', 1.58, 0, [
    [205,423,15.69], [211,431,16.27], [216,441,16.94], [220.34,452.84,17.4]
  ]],
  ['H10', 1.72, 0, [
    [176,432,17.61], [167.1,444.6,19.32], [167.6,454,20.49], [170.09,465.36,21.6]
  ]],
  ['H04', 1.54, 1, [
    [192.5,388.22,14.56], [195.16,384.21,14.95], [196,379,15.66], [196,368,15.71],
    [197.46,360.48,15.8]
  ]],
  ['H05', 1.81, 1, [
    [110,437,25.21], [111,420,25.72], [116.4,409,26.02], [120.4,398,26.27],
    [123.2,386.82,26.4], [126.3,374,26.405], [126.4,364,27.06], [122.6,354,28.49],
    [118,346,29.48], [118,320,31.06], [121,310,31.81], [121,299,32.29], [119.7,294.5,32.45],
    [117.65,292.16,32.5]
  ]],
  ['court-to-fields', 2.87, 0, [
    [681.3,565.8,-21], [656,585,-21.25], [629,597,-21.47], [609,606,-22.01],
    [581,600,-24.72], [542,592,-27.05], [509,594,-28.03], [488,596,-27.19],
    [465,612,-24.43], [445,605,-22.32], [414,581,-19.86], [399,563,-17.28],
    [392,549,-15.47], [390.42,533.3,-14.1]
  ]],
  ['H07', 1.43, 1, [
    [392,549,-15.47], [404,544,-15.95], [412,531,-17.46], [408,504,-19.12], [418,485,-20.06],
    [432,485,-20.46], [451,486,-20.31], [461,482,-20.24], [472.61,478.69,-20.2]
  ]],
  ['orchard', 1.32, 1, [
    [302,403,2.34], [313,411,1.15], [326,414,-0.2], [331,437,-1.36], [327,457,-0.87],
    [309,481,-1.62], [316,504,-3.67], [319,531,-6.15], [321,551,-8.09],
    [339,558,-10.82], [361,562,-13.76], [378,564,-15.79], [399,563,-17.28]
  ]],
  // Landing axes follow the usable openings in heritage-plan.js.
  // Chengqi has separate entrances at either end of the low front wall.
  ['H03', 1.3, 2, [
    [180,399,17.07], [174.46,400.1,18.03], [171.65,399.65,18.5]
  ]],
  ['H06-east', 1.36, 2, [
    [411.97,281.19,14.1], [410.67,277.28,14.1]
  ]],
  ['H06-west', 1.4, 2, [
    [360.46,295.6,14.1], [359.16,291.69,14.1]
  ]],
  ['H01-door', 1.29, 2, [
    [286.45,431.95,8.7], [282.1,432.95,8.7]
  ]],
  ['H02-door', 1.29, 2, [
    [220.34,452.84,17.4], [215.2,454.19,17.4]
  ]],
  ['H04-door', 1.29, 2, [
    [197.46,360.48,15.8], [191.86,359.58,15.8]
  ]],
  ['H05-door', 1.29, 2, [
    [117.65,292.16,32.5], [112.72,291.44,32.5]
  ]],
  ['H07-door', 1.29, 2, [
    [472.61,478.69,-20.2], [471.27,474.89,-20.2]
  ]],
  ['H08-door', 1.29, 2, [
    [390.42,533.3,-14.1], [385.62,532.52,-14.1]
  ]],
  ['H10-door', 1.29, 2, [
    [170.09,465.36,21.6], [164.55,466.62,21.6]
  ]],
  // These short spurs follow the offset stairs and verandas on the outer plots.
  ['H15', 1.31, 1, [
    [418,485,-20.06], [427,471,-17.78], [425,453,-15.14], [418,442,-13.81],
    [409.05,438.21,-12.3]
  ]],
  ['H16', 1.9, 1, [
    [110,437,25.21], [108,444,26.34], [100,448,27.63], [92,449,29.24],
    [79,449,31.52], [70,451,32.99], [58,448,34.92], [49.02,442.61,36.7]
  ]],
  ['H17', 1.4, 1, [
    [70,451,32.99], [64,465,32.68], [55,465,33.44], [45.86,464.66,35]
  ]],
  // Follow the visible west hairpin before climbing north of the orchard.
  // Beneath canopy, fit the last approach to the contour and keep clear of roofs.
  ['H18', 1.83, 1, [
    [64,465,32.68], [66.5,473,32.09], [65,486,30.22], [56,504,29.61], [38,514,32.1],
    [34.8,523,33.23], [29.32,534.13,34.62], [21.95,546.36,35.6], [12.5,561,35.62],
    [0,572.5,35.85], [-17,574,36.92], [-35,571,39.71],
    [-53,563,42.94], [-56,541,46.6], [-43,505,46.9], [-34,468,44.95],
    [-33,432,46.99], [-42,413,50.01], [-57,407,52.43], [-73,399,54.91],
    [-88,391,58.31], [-103,377,62.05], [-115,372,64.11], [-123,380,66.02],
    [-125,397,68.86], [-126.18,405.18,70.1]
  ]],
  // Existing 8-0 main lane, between its eight documented roadside buildings.
  ['H12', 1.51, 0, [
    [507.5,77.2,-8.65], [510,61,-8.65], [511,44,-8.21], [500,29,-5.36],
    [497,16,-3.17], [496,-4,0.28], [498,-20,3.2], [503,-32,5.56],
    [509,-41.5,7.45], [518.3,-48.5,9.42], [522,-54,10.26], [525,-64,10.65],
    [520.92,-73.64,11.25]
  ]],
  ['H11', 1.54, 1, [
    [497,16,-3.17], [507,18,-4.32], [520,18,-5.59], [542,17,-5.37],
    [554,19.6,-5.71], [567,20,-6.63], [571,7,-6.56], [568.91,-11.48,-5.25]
  ]],
  // Northwest switchback and the ochre track below it, in the study frame.
  ['ridge', 2.4, 0, [
    [327,230,16.87], [302,235,19.4], [277,236,21.13], [261,226,21.67],
    [239,209,25.92], [229,190,29.53], [218,156,35.83], [202,136,37.76],
    [154,99,41.44], [141,92,43.18], [136.6,86.5,43.91], [141,80.8,44.35], [149,81.5,44.98], [188,95,45.64],
    [248,117,45.28], [269,120,44.33], [276,118,44.13], [278,113,44.69], [274,104,45.7],
    [264,74,50.86], [264,43,56.17], [271,26,58.48]
  ]],
  ['H13', 1.43, 0, [
    [370.2,146.6,3.61], [386,147,4.1], [395,136,4.41], [396.41,126.19,4.65]
  ]],
  ['H14', 1.29, 1, [
    [396.41,126.19,4.65], [403,107,1.64], [405,97,0.41], [401,87,0.42],
    [396.56,75.07,2.45]
  ]],
  ['H11-door', 1.29, 2, [
    [568.91,-11.48,-5.25], [563.63,-12.07,-5.25]
  ]],
  ['H12-door', 1.29, 2, [
    [520.92,-73.64,11.25], [515.74,-74.06,11.25]
  ]],
  ['H13-door', 1.29, 2, [
    [396.41,126.19,4.65], [390.1,124.64,4.65]
  ]],
  ['H14-door', 1.29, 2, [
    [396.56,75.07,2.45], [390.91,72.55,2.45]
  ]],
  ['H15-door', 1.29, 2, [
    [409.05,438.21,-12.3], [404.78,437.45,-12.3]
  ]],
  ['H16-door', 1.29, 2, [
    [49.02,442.61,36.7], [46.16,437.89,36.7]
  ]],
  ['H17-door', 1.29, 2, [
    [45.86,464.66,35], [41.2,465.73,35]
  ]],
  ['H18-door', 1.29, 2, [
    [-126.18,405.18,70.1], [-131.31,404.69,70.1]
  ]],
  ['ridge-link', 1.68, 1, [
    [239,209,25.92], [258,197,23.78], [277,184,20.15], [293,178,17.21],
    [312,173,13.99], [328,170,11.31], [343,164,8.64], [355,157,6.48],
    [370.2,146.6,3.61]
  ]],
  // Upper cluster in hill.jpg. The lanes at H19 and H21 run past
  // the downhill edge of the plots, with short masonry landings.
  ['H19-door', 1.34, 2, [
    [123.2,386.82,26.4], [118.05,385.91,26.4], [113.03,385.02,26.4]
  ]],
  ['H21-door', 1.34, 2, [
    [21.95,546.36,35.6], [15.66,542.76,35.6], [10.63,539.87,35.6]
  ]],
  // H20 follows the north shoulder above H18. Tree cover hides the
  // traverse across the orchard. Keep a continuous grade around the bend.
  ['H20', 1.48, 1, [
    [-115,372,64.11], [-112,355,66.94], [-117,341,69.37], [-128,332,71.68],
    [-144,327,74.12], [-163,328,77.11], [-180,335,79.72], [-193,347,81.85],
    [-200.5,361,83.21], [-201,376,84.23], [-204,395,85.92], [-206.2,407.8,86.93],
    [-209.8,415.35,87.75], [-215.84,416.52,88.19], [-220.63,414.48,88.3]
  ]],
  ['H20-door', 1.4, 2, [
    [-220.63,414.48,88.3], [-227.36,411.61,88.3], [-232.79,409.29,88.3]
  ]],
  // Follow the meandering lower farm track beside the terraces. The
  // last short rise turns towards the forecourt, clear of the north wall.
  ['H22', 1.7, 1, [
    [-35,571,39.71], [-33,583,39.04], [-36.7,595.1,38.82], [-47,607,40.11],
    [-52,616,41.28], [-49,626,40.94], [-44,637,39.88], [-39.1,652,38.16],
    [-39,666,37.54], [-39,676,36.87],
    [-32,688,35.04], [-25,705,34.01], [-26.1,721,34.84], [-25.2,731,35.63],
    [-26.4,737.36,36.16], [-30.1,739.87,36.41], [-35.02,739.24,36.5]
  ]],
  ['H22-door', 1.36, 2, [
    [-35.02,739.24,36.5], [-42.37,738.29,36.5], [-48.28,737.53,36.5]
  ]],
];

// Preserve every junction station exactly; interpolating the whole path at
// equal distances would make a small step where another branch joins it.
function sample([name,width,type,controls],ordinal){
  const knots=controls.map(position);
  const curve=new CatmullRomCurve3(knots,false,'centripetal');
  const stations=[];
  let s=0,prev;
  for(let i=0;i<knots.length-1;i++){
    const count=Math.ceil(knots[i].distanceTo(knots[i+1])/(type===2?.42:.79));
    for(let j=i?1:0;j<=count;j++){
      const p=curve.getPoint((i+j/count)/(knots.length-1));
      if(prev)s+=hypot(p.x-prev.x,p.z-prev.z);
      stations.push({x:p.x,z:p.z,y:p.y,s});
      prev=p;
    }
  }
  return {name,width,type,stations,ordinal,length:s};
}
const routes=alignments.map(sample);
const trackGrid=new Map();
const cell=u=>floor(u/8);
const id=(i,j)=>i*512+j;
const marginLimit=7.5;
const strips=[];
let west=Infinity,east=-Infinity,south=Infinity,north=-Infinity;
for(const route of routes){
  const {width,type,stations}=route;
  // A coarser spacing is enough for the height field and tree exclusion.
  for(let i=0;i<stations.length-1;i+=2){
    const a=stations[i],b=stations[min(i+2,stations.length-1)];
    const dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
    const r=.5*width+(type===2?.12:.28);
    const pad=r+marginLimit;
    // The outer mesh is about five metres across at the two western
    // bends. Taper a wider embankment there so it carries the full lane.
    const bend=route.name==='H20'||route.name==='H22';
    const reach=type===2?2.4:type===1?4.2+(bend?2.95*ramp((a.s/route.length-.72)/.19):0):5.8;
    const line={x:a.x,z:a.z,y:a.y,dx,dz,dy,r,inv:1/(dx*dx+dz*dz),reach};
    strips.push(line);
    west=min(west,a.x,b.x);east=max(east,a.x,b.x);
    south=min(south,a.z,b.z);north=max(north,a.z,b.z);
    for(let u=cell(min(a.x,b.x)-pad);u<=cell(max(a.x,b.x)+pad);u++)
      for(let v=cell(min(a.z,b.z)-pad);v<=cell(max(a.z,b.z)+pad);v++){
        const k=id(u,v);
        let bucket=trackGrid.get(k);
        if(!bucket)trackGrid.set(k,bucket=[]);
        bucket.push(line);
      }
  }
}
function far(x,z,pad){
  return x<west-pad||x>east+pad||z>north+pad||z<south-pad;
}
export function roadOccupied(x,z,margin=0){
  if(far(x,z,margin+2.5))return false;
  const lines=margin>marginLimit?strips:trackGrid.get(id(cell(x),cell(z)));
  if(!lines)return false;
  for(const a of lines){
    const u=x-a.x,v=z-a.z,t=clamp((u*a.dx+v*a.dz)*a.inv);
    if((u-t*a.dx)**2+(v-t*a.dz)**2<=(a.r+margin)**2)return true;
  }
  return false;
}
export function roadTerrain(x,z,h){
  if(far(x,z,8))return h;
  const lines=trackGrid.get(id(cell(x),cell(z)));
  if(!lines)return h;
  // Keep the photographed service lane houses and their foundations level.
  if(x>48&&x<108&&z>-7&&z<78&&nearPhotographedHouse(x,z,.53))return h;
  let weight=0,sum=0,blend=0;
  for(const a of lines){
    const dx=x-a.x,dz=z-a.z,t=clamp((dx*a.dx+dz*a.dz)*a.inv);
    const d2=(dx-t*a.dx)**2+(dz-t*a.dz)**2;
    if(d2>=(a.r+a.reach)**2)continue;
    const outside=max(0,sqrt(d2)-a.r-.4);
    const mix=1-ramp(outside/(a.reach-.4));
    const w=mix/(.043+d2*d2);
    blend=max(blend,mix);
    sum+=w*(a.y+t*a.dy);
    weight+=w;
  }
  return weight>0?lerp(h,sum/weight,blend):h;
}

// Sample the actual terrain triangles. The central grid sits in the shared
// field batch. At the perimeter, index only those mountain facets near a road
// so a finer or differently spaced ring mesh cannot leave hanging approaches.
function pavementSampler(ground){
  const cache=new Map(),faces=new Map();
  function corner(i,j){
    const key=i*4096+j;
    let h=cache.get(key);
    if(h===undefined){h=ground(i,j);cache.set(key,h)}
    return h;
  }
  const terrain=roadScene.getObjectByName('真实高程 · 观山村山脊与林地')?.geometry;
  const indices=terrain?.index?.array,xyz=terrain?.attributes.position.array;
  if(indices){
    for(let i=0;i<indices.length;i+=3){
      const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
      const x=xyz[a],z=xyz[a+2];
      if(far(x,z,15))continue;
      const u0=cell(min(x,xyz[b],xyz[c])),u1=cell(max(x,xyz[b],xyz[c]));
      const v0=cell(min(z,xyz[b+2],xyz[c+2])),v1=cell(max(z,xyz[b+2],xyz[c+2]));
      for(let u=u0;u<=u1;u++)for(let v=v0;v<=v1;v++){
        const key=id(u,v);
        if(!trackGrid.has(key))continue;
        let bucket=faces.get(key);
        if(!bucket)faces.set(key,bucket=[]);
        bucket.push(i);
      }
    }
  }
  return (x,z)=>{
    if(max(abs(x),abs(z))<=154){
      const i=2*floor(x/2),j=2*floor(z/2),u=(x-i)/2,v=(z-j)/2;
      return (1-max(u,v))*corner(i,j)+min(u,v)*corner(i+2,j+2)
        +abs(u-v)*(u>v?corner(i+2,j):corner(i,j+2));
    }
    const bucket=faces.get(id(cell(x),cell(z)));
    if(bucket)for(const i of bucket){
      const a=3*indices[i],b=3*indices[i+1],c=3*indices[i+2];
      const px=x-xyz[a],pz=z-xyz[a+2];
      const dx=xyz[b]-xyz[a],dz=xyz[b+2]-xyz[a+2];
      const ex=xyz[c]-xyz[a],ez=xyz[c+2]-xyz[a+2];
      const det=dx*ez-dz*ex;
      if(abs(det)<1e-8)continue;
      const u=(px*ez-pz*ex)/det,v=(dx*pz-dz*px)/det;
      if(min(u,v,1-u-v)>=-.00002)
        return xyz[a+1]*(1-u-v)+xyz[b+1]*u+xyz[c+1]*v;
    }
    return ground(x,z);
  };
}

// Share the village-road response to wet weather. Patches run across the
// full width, so edges and transverse concrete joints do not slide on bends.
function landingFinish(){
  const key='village-landing';
  if(!shared.has(key)){
    const old=surface('step',mats),m=old.clone();
    m.name='road';
    m.onBeforeCompile=old.onBeforeCompile;
    m.customProgramCacheKey=()=>key;
    shared.set(key,m);
  }
  return key;
}
function trackFinish(kind) {
  const key=kind?'village-gravel':'village-concrete';
  if(shared.has(key))return key;
  const base=surface('road',mats),m=base.clone();
  const scan=kind?'valley-earth':'valley-concrete';
  m.name='road'; // map-ground and the walker recognise raised walking faces
  m.normalMap=tiles[scan+'-n']||null;
  m.normalScale.setScalar(kind?.347:.284);
  m.customProgramCacheKey=()=>key;
  m.onBeforeCompile=function(shader,r){
    base.onBeforeCompile.call(this,shader,r);
    shader.uniforms.trackFinish={value:tiles[scan]};
    shader.vertexShader='varying vec2 trackUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntrackUV=uv;');
    shader.fragmentShader='varying vec2 trackUV;uniform sampler2D trackFinish;\n'+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 trackCo=trackUV*vec2(.933,.971);
        vec3 aggregate=texture2D(trackFinish,trackCo).rgb;
        float marginTrack=smoothstep(.33,.508,abs(trackUV.x-.5));
        float stainTrack=texture2D(uDirt,trackCo*vec2(.672,.413)).g;
        float shoulder=.092*marginTrack+.273*marginTrack*stainTrack;
        float trackJoint=abs(fract(trackUV.y*.504+.029*trackUV.x)-.5);
        float lineWidth=fwidth(trackUV.y)*.642;
        float joint=(1.-smoothstep(.0021,.0036+lineWidth,trackJoint))*(1.-smoothstep(.012,.074,lineWidth));
        ${kind?`
          diffuseColor.rgb*=clamp(.632+1.63*aggregate,vec3(.71),vec3(1.45));
          diffuseColor.rgb*=1.-.82*shoulder;`:`
          diffuseColor.rgb*=clamp(.597+.961*aggregate,vec3(.68),vec3(1.22));
          diffuseColor.rgb*=1.-.274*joint-.79*shoulder;
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.534,.697,.314),marginTrack*stainTrack*.82);`}
    `);
  };
  shared.set(key,m);
  return key;
}

// Short, low dry-stone edges follow existing changes in grade. Keep
// junctions, walking width and front yards free of elevated obstacles.
const curbRuns={
  'court-to-west':[[.344,.492,-1]],
  'court-to-fields':[[.303,.492,1],[.718,.814,-1]],
  'fork':[[.125,.235,1],[.362,.428,-1]],
  'upper-run':[[.381,.648,-1]],
  'orchard':[[.285,.49,1]],
  'H05':[[.285,.459,-1]],
  'H12':[[.433,.496,1],[.77,.869,-1]],
  'H14':[[.28,.68,-1]],
  'H15':[[.523,.72,-1]],
  'H18':[[.922,.985,-1]],
  'H20':[[.182,.318,1],[.747,.871,1]],
  'H22':[[.174,.271,1],[.507,.628,1]],
  'ridge':[[.789,.844,-1]],
};
function coping(A,B,r,idx){
  const rough=sin(idx*41.317)*.012;
  const top=.104+rough,depth=.217+rough;
  const p=(a,edge,h)=>[a.x+edge*r*a.dx,a.y+h,a.z+edge*r*a.dz];
  const l=p(A,0,top),h=p(B,0,top),m=p(B,.172,top-.014),n=p(A,.172,top-.014);
  const c=tint(0xb7aa94,.91+sin(idx*2.41)*.17);
  quad(l,h,m,n,c,'step',.623,.158,idx*.623,0);
  quad(p(A,0,-depth),p(B,0,-depth),h,l,tint(c,.76),'stone',.425,.244,idx*.425,.114,c);
  quad(p(A,.172,-depth),p(B,.172,-depth),m,n,tint(c,.68),'stone',.425,.244,idx*.425,.117,c);
}
// The outer relief grid is wider than a village lane. Build a continuous
// longitudinal grade over those triangles instead of reproducing each
// diagonal as a step. At junctions, solve both ribbons to the same elevation.
function wander(s,ordinal,type){
  return type===2?0:sin(.467*s+ordinal)*.018+sin(1.76*s)*.008;
}
function gradeRoutes(sampleHeight){
  const joins=new Map();
  for(const {stations,width,type,ordinal} of routes){
    for(let i=0;i<stations.length;i++){
      const p=stations[i],a=stations[max(i-1,0)],b=stations[min(i+1,stations.length-1)];
      const inv=1/hypot(b.x-a.x,b.z-a.z);
      p.dx=(b.z-a.z)*inv;p.dz=(a.x-b.x)*inv;
      const center=sampleHeight(p.x,p.z);
      const R=width*.5,outer=R+(type===2?.044:.205);
      p.shift=wander(p.s,ordinal,type);
      let top=center;
      for(const q of [-outer,-R,-R*.5,R*.5,R,outer]){
        const h=sampleHeight(p.x+p.dx*(q+p.shift),p.z+p.dz*(q+p.shift));
        top=max(top,h+(abs(q)>R?.026:.022));
      }
      // Low embankments fill a sag on the coarse radial terrain. Above a
      // high bank, lift gradually rather than cutting into the mapped slope.
      p.deck=max(top,min(p.y,center+1.151));
      const k=Math.round(p.x*80)*65536+Math.round(p.z*80);
      const group=joins.get(k);
      if(group)group.push(p);else joins.set(k,[p]);
    }
    // A retaining slope can cross a single pavement quad between stations.
    // Keep both concrete edges clear of the exposed ridge in that interval.
    if(type!==2)for(let i=1;i<stations.length;i++){
      const a=stations[i-1],b=stations[i];
      let rise=0;
      for(const q of [-width*.5-.205,-width*.5,width*.5,width*.5+.205]){
        const x=a.x+a.dx*(q+a.shift),z=a.z+a.dz*(q+a.shift);
        const u=b.x+b.dx*(q+b.shift),v=b.z+b.dz*(q+b.shift);
        for(const t of [.25,.5,.75]){
          const y=sampleHeight(lerp(x,u,t),lerp(z,v,t));
          rise=max(rise,y+(abs(q)>width*.5?.024:.016)-lerp(a.deck,b.deck,t));
        }
      }
      if(rise>0){a.deck+=rise;b.deck+=rise}
    }
  }
  const junctions=[...joins.values()].filter(a=>a.length>1);
  // A short, shallower transition keeps adjacent branches walkable at Y turns.
  const sharedStations=new Set(junctions.flat()),transitions=[];
  for(const {stations} of routes){
    for(let i=0;i<stations.length;i++){
      const p=stations[i];
      if(!sharedStations.has(p))continue;
      for(let j=max(0,i-3);j<=min(stations.length-1,i+3);j++)if(i!==j){
        const other=stations[j];
        const span=abs(other.s-p.s);
        if(span<1.66)transitions.push([p,other,span*.085]);
      }
    }
  }
  for(let pass=0;pass<5;pass++){
    for(const group of junctions){
      const y=max(...group.map(p=>p.deck));
      for(const p of group)p.deck=y;
    }
    if(pass<3)for(const [a,b,delta] of transitions)b.deck=max(b.deck,a.deck-delta);
    for(const {stations,type} of routes){
      const cap=type===0?.314:.335;
      const count=stations.length;
      // Small cutback at a crest prevents a sharp kink in the surface normal.
      if(pass<2)for(let i=1;i<count-1;i++){
        const a=stations[i-1],p=stations[i],b=stations[i+1];
        const y=lerp(a.deck,b.deck,(p.s-a.s)/(b.s-a.s));
        p.deck=max(p.deck,.61*p.deck+.39*y);
      }
      for(let i=1;i<count;i++){
        const a=stations[i-1],b=stations[i];
        b.deck=max(b.deck,a.deck-cap*(b.s-a.s));
      }
      for(let i=count-1;i>0;i--){
        const a=stations[i-1],b=stations[i];
        a.deck=max(a.deck,b.deck-cap*(b.s-a.s));
      }
    }
  }
}

function drawRoute(route,sampleHeight){
  const {type,width,stations,length,name,ordinal}=route;
  const gate=type===2,grit=type===1;
  // Include the stone shoulders in the same walkable material as the landings.
  const shoulder=landingFinish(),material=gate?shoulder:trackFinish(grit);
  const runs=curbRuns[name]||[];
  const tone=gate?0xd2c7b4:grit?0xc0a781:0xd9cfbf;
  const w=width*.5,unit=gate?.669:grit?1.99:2.43;
  const lift=.078+.004*(ordinal%5)+(gate?.01:0);
  let prev,edge;
  for(let i=0;i<stations.length;i++){
    const a=stations[max(i-1,0)];
    const {x,z,s,dx,dz,deck}=stations[i];
    const waviness=stations[i].shift;
    const trim=gate?.044:.166+.039*sin(1.81*s);
    const end=gate?min(1,(length-s)*2):1;
    const row=[-w-trim,-w,-w*.52,0,w*.52,w,w+trim].map((q,index)=>{
      // Lap adjacent approaches by a few cm to avoid a seam at exact turns.
      const lap=i===0?.10:!gate&&i===stations.length-1?-.08:0;
      const x0=x+dx*(q+waviness)+dz*lap,z0=z+dz*(q+waviness)-dx*lap;
      const rim=index===0||index===6;
      const y=deck+(gate?lerp(.052,lift,end):lift)-(rim?.066:gate?0:.02*(q/w)**2);
      return [x0,y,z0];
    });
    if(i){
      for(let k=0;k<6;k++){
        const rim=k===0||k===5;
        const c=tint(rim?0x8d8066:tone,.966+.034*sin(.584*s+ordinal)+.019*sin(.432*k+.386*i));
        const u=(k-1)*.25,U=u+.25,v=(s+ordinal*4.131)/unit,V=(a.s+ordinal*4.131)/unit;
        patch([prev[k],row[k],row[k+1],prev[k+1]],[[u,V],[u,v],[U,v],[U,V]],c,rim?shoulder:material);
      }
      for(const k of [0,6]){
         const p=prev[k],q=row[k];
         const h0=min(p[1]-.279,sampleHeight(p[0],p[2])-.217);
         const h1=min(q[1]-.279,sampleHeight(q[0],q[2])-.217);
         patch([p,q,[q[0],h1,q[2]],[p[0],h0,p[2]]],
           [[a.s*.512,p[1]*.517],[s*.512,q[1]*.517],[s*.512,h1*.517],[a.s*.512,h0*.517]],
           0x817966,'stone');
      }
    }
    // Close the two exposed returns where the gravel narrows to a stone
    // landing. On through roads the shoulders are already continuous.
    if(i===stations.length-1&&(name==='H20'||name==='H22')){
      for(let j=0;j<6;j++){
        const p=row[j],q=row[j+1];
        const bottom=([x,y,z])=>[x,min(y-.172,sampleHeight(x,z)-.172),z];
        quad(p,q,bottom(q),bottom(p),0x948971,'stone',.204,.51);
      }
    }
    if(runs.length){
      const run=runs.find(([left,right])=>s>=left*length&&s<=right*length);
      if(!run)edge=null;
      else{
         const r=run[2],p=row[r>0?5:1],q={x:p[0],y:p[1],z:p[2],dx,dz};
         if(edge)coping(edge,q,r,i);
         edge=q;
      }
    }
    prev=row;
  }
}

export function buildVillageRoads({ground}){
  origin();
  const sampleHeight=pavementSampler(ground);
  gradeRoutes(sampleHeight);
  for(const route of routes)drawRoute(route,sampleHeight);
  origin();
}

