import * as T from 'three';
import {tickerCascade} from '../hydro/high-falls.js';
import {sourceX,joinX,flights,highWater,cutHighland,mountainPoolDepth} from '../hydro/highland.js';
import {meadow,huntRadius,meadowHeight} from '../wildlife-range.js';
import {reliefHeight} from '../relief.js';
import {basinTerrain} from '../watershed.js';
import {noise} from './ranges.js';
import {torrent as p} from './sites.js';
import {tiles} from '../surfaces.js';
import {air} from '../weather.js';
import {kit,randFor,tint} from './mesh.js';

const {sin,cos,max,min,abs,hypot}=Math,{lerp:L,smoothstep:S,clamp:C}=T.MathUtils;
const summit=p.y;
const merge=(a,b,k)=>max(a,b)+k*.25*max(0,1-abs(a-b)/k)**2;
function sectionAt(x){
  const q=highWater(C(x,sourceX,joinX));
  let cliff=q.y,bed=q.w;
  for(const f of flights){
    const d=x-f.x;
    if(d<=0&&d>-2.9){
      const t=S(d,-2.9,-.25);
      cliff-=f.drop*t;
      bed=L(q.w,highWater(f.x+.05).w,t);
    }
  }
  return {...q,cliff,bed};
}
// Replace the abrupt hydraulic step only outside its channel. A rock face
// spreads into lateral fans and receding buttresses, not a copy of the
// vertical drop translated along the whole ridge.
function scarp(x,z,q){
  let h=q.cliff;
  for(const lip of flights){
    const along=x-lip.x;
    if(abs(along)>137)continue;
    const v=z-lip.z,d=min(147,abs(v),1.34*abs(z-q.z));
    const u=S(d,4,25),spread=max(0,d-5);
    const ledge=noise(z*.052,lip.x*.035)+.44*noise(z*.14,lip.y*.27);
    const width=2.65+spread*(.75+.32*ledge);
    const bend=noise(.023*z,.014*lip.x)-.28*v/(abs(v)+1);
    const retreat=spread*(.12+.42*bend+.12*ledge)+1.68*u*ledge;
    const t=C((along+2.9-retreat+.34*(width-2.65))/width,0,1);
    const fracture=.094*noise(t*6.3,z*.172)+.037*noise(t*15.4,z*.41);
    const fall=S(t,0,1)+fracture*u*4*t*(1-t);
    h+=lip.drop*(S(along,-2.9,-.25)-C(fall,0,1))*(1-S(abs(along),89,137));
  }
  return h;
}
function terrainHeight(x,lateral,q){
  const z=q.z+lateral,d=abs(lateral),offset=d-q.bed;
  // A chain of worn spurs. In the gorge the lip retreats behind the sheet
  // to leave a dry cavity. Farther from the water line both sides have
  // their own summit, weathering and slope break.
  const dx=x-p.x,dz=z-p.z;
  const r=hypot(dx,dz);
  const rough=.53*noise(.0072*x+.0022*z,.0068*z-.0037*x)+
    .29*noise(x*.017,z*.015)+.133*noise(x*.032,z*.042)+.047*noise(x*.073,z*.069);
  const face=1-abs(noise(x*.009+rough*.71,z*.017-.003*x));
  const radial=hypot(dx*.88,dz*1.06);
  const spur=45*noise(.006*x-.001*z,.0035*z)+26*noise(.003*x,.006*z);
  const flank=max(0,(p.y-23)-.765*radial+spur);
  const rib=flank+78*rough+39*face-44+22*sin(.009*x+.017*z);
  const step=scarp(x,z,q);
  const falling=L(step,726-.798*(x-sourceX),S(d,28,164));
  const terrace=falling+17+rough*29+18*face-.59*d+min(0,x-sourceX)*1.44;
  const apron=163+.48*(joinX-max(sourceX,x))+.63*min(0,x-sourceX)+94*rough-.73*d;
  const side=merge(terrace,merge(rib,apron,46),52);
  const wall=step+3.7+(7*rough+.59*d)*S(d,2,16)+min(0,x-sourceX)*.57;
  let h=L(side,wall,(1-S(d,8,124))*S(x,sourceX-86,sourceX));
  const crest=max(0,r-5.5);
  const remnant=summit-crest*crest/(crest+17)*(.69+.14*face-.23*rough);
  h=L(h,remnant,1-S(r,15,58));
  h=L(h,-merge(-summit+min(57,crest*.26),-h,32),S(r,12,47));
  const wet=S(x,sourceX-6,sourceX)*S(joinX+5-x,0,4);
  const cut=-mountainPoolDepth+(2.92+rough*.85)*S(offset,-1.11,1.76);
  h=L(h,q.cliff+cut,(1-S(offset,.85,7))*wet);
  h=min(summit,h);
  const warped=abs(dz+32*sin(x*.009)+27*rough)-min(52,59*rough);
  const blend=max(S(warped,198,859),S(d,719,861),S(-x,1390,1860),S(x+.37*d,-467,-232));
  if(blend>0){
    const land=basinTerrain(x,z,reliefHeight(x,z));
    const join=S(x,joinX-18,joinX+8);
    const full=max(blend*(1-wet*(1-S(d,10,68))),join);
    const level=cutHighland(x,z,land);
    // Continue the graded bed into the original headwater before burying
    // the overlay, never the curtain mesh, beneath the surveyed mountain.
    h=L(h,level-3.2,full);
  }
  // The coarser gorge grid can span 18 metres across a single triangle.
  // Bury its inner edge under the fine meadow mesh, including the pond bed.
  // Preserve the bed and banks around every hydraulic section.
  if (x>meadow.x-218&&x<meadow.x+218&&z<99) {
    const r=hypot(x-meadow.x,z-meadow.z);
    const weight=(1-S(r,huntRadius+21,huntRadius+124))*S(offset,13,52);
    if(weight>0)h=L(h,min(h,meadowHeight(x,z)-7),weight);
  }
  return h;
}

// Rock ribs, river stones and the whole slope use one lighting model.
// Mapping from all three axes keeps the same grain scale at the brink and
// on a near-vertical fault. Local coordinates are shared with the sky copy.
function granite(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...air,stone:{value:tiles.rock},fissure:{value:tiles['rock-n']},
      lichen:{value:tiles.moss},turf:{value:tiles.grass}},
    vertexShader:`
      attribute vec2 habitat;
      varying vec3 site,face,world;
      varying vec2 zone;
      void main(){
        site=position;face=normal;zone=habitat;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D stone,fissure,lichen,turf;
      uniform vec3 uLight,uHorizon,uSunColor;
      uniform float uHazeDensity,uTwilight,uNight,uCloud,uFlash,uSunPower,uWet;
      varying vec3 site,face,world;
      varying vec2 zone;
      void main(){
        float d=distance(cameraPosition,world);
        vec3 n=normalize(face+vec3(0.,.00001,0.));
        vec3 w=abs(n);w=w*w*w;w/=max(.01,w.x+w.y+w.z);
        vec2 flatUV=site.xz+vec2(-.08,.11)*site.y;
        vec2 west=site.zy+vec2(.04*site.x,.135*site.z);
        vec2 north=site.xy+vec2(-.04*site.z,-.076*site.x);
        vec2 seam=mix(north,west,step(abs(n.z),abs(n.x)));
        vec2 valley=vec2(.61*site.x+.78*site.z,.91*site.y+.19*site.z-.06*site.x);
        vec3 blocks=texture2D(stone,valley*.0087).rgb;
        vec2 shift=(blocks.rg-.24)*.39;
        vec3 chips=texture2D(stone,west*.059+shift).rgb*w.x
                  +texture2D(stone,flatUV*.061+shift).rgb*w.y
                  +texture2D(stone,north*.055+shift).rgb*w.z;
        vec2 small=mix(seam,flatUV,step(.6,n.y));
        vec2 crack=texture2D(fissure,small*.138).rg*2.-1.;
        float detail=1.-smoothstep(65.,490.,d);
        float bed=texture2D(stone,valley*vec2(.021,.064)+shift*.42).r;
        float cover=texture2D(lichen,flatUV*.011+valley*.009).g;
        float grass=texture2D(turf,flatUV*.04).g;
        float soils=smoothstep(.40,.82,n.y+crack.y*.073+.21*(cover-.24))*(1.-zone.y);
        float damp=clamp(zone.x*.79+uWet*.47,0.,1.);
        float moss=smoothstep(.19,.54,cover*.84+blocks.g*.38+.11*damp+.07*n.y);
        vec3 pigment=mix(chips,blocks,.25)*.81+bed*.19;
        vec3 rock=vec3(.049,.052,.057)+vec3(.68,.66,.62)*pigment
                 +vec3(.187,.203,.212)*sqrt(max(pigment,vec3(0.)));
        rock=mix(rock,vec3(.091,.141,.06)*(1.04+pigment.g),.53*moss);
        rock*=1.-.28*damp;
        vec3 green=mix(vec3(.023,.047,.017),vec3(.138,.196,.071),
          clamp(.13+cover*1.25+grass*.65,0.,1.));
        vec3 albedo=mix(rock,green,soils);
        vec3 tilt=vec3(crack.x*.27,crack.y*.39,-crack.x*.19);
        vec3 N=normalize(n+tilt*(.26+.74*detail));
        float sunlight=max(0.,dot(N,uLight));
        vec3 ambient=mix(vec3(.40,.47,.55),vec3(.30,.386,.456),soils);
        vec3 light=ambient*(1.-.49*uTwilight)
                  +uSunColor*sunlight*1.14*uSunPower*(1.-.52*uCloud);
        vec3 rgb=albedo*mix(light,vec3(.038,.074,.119)*(.8+.2*n.y),uNight);
        rgb+=uFlash*.57*vec3(.65,.77,.91);
        float density=world.y< -5500.?.000015:uHazeDensity*mix(.81,.29,smoothstep(38.,761.,cameraPosition.y));
        float haze=1.-exp(-max(0.,d-95.)*density);
        gl_FragColor=vec4(mix(rgb,uHorizon,haze*.84),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
function find(a,x){
  let i=0,b=a.length-1;
  while(b-i>1){const m=(i+b)>>1;if(a[m]>x)b=m;else i=m}
  return i;
}
export function buildTorrent(world){
  const group=new T.Group();group.name='瀑布山 · 五叠泉';world.add(group);
  const nodes=new Set([p.x,sourceX,joinX]);
  for(let x=-1860;x<-246;x+=x< -1192?18:x<sourceX?3:2)nodes.add(x);
  for(const f of flights)for(let i=-17;i<15;i++)nodes.add(f.x+i*.34);
  const x=[...nodes].sort((a,b)=>a-b);
  const cuts=[];
  for(let v=1;v<880;v+=v<19?1:v<43?2:v<107?4:v<227?8:18)cuts.push(v);
  const z=[...cuts.map(v=>-v).reverse(),0,...cuts],nx=x.length,nz=z.length;
  const pos=new Float32Array(nx*nz*3),habitat=new Float32Array(nx*nz*2),idx=[];
  const sections=x.map(sectionAt);
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const k=i*nz+j,q=sections[i],h=terrainHeight(x[i],z[j],q);
    pos[k*3]=x[i];pos[k*3+1]=h;pos[k*3+2]=q.z+z[j];
    habitat[2*k]=(1-S(abs(z[j])-q.bed,.2,9))*S(x[i],sourceX-3,sourceX);
    if(i&&j)idx.push(k-nz-1,k-nz,k-1,k-nz,k,k-1);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));
  g.setAttribute('habitat',new T.BufferAttribute(habitat,2));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  const material=granite(),mountain=new T.Mesh(g,material);
  mountain.name='瀑布山 · 主峰 1200 m';group.add(mountain);
  // For a swept grid z = centre(x) + offset. Invert the same affine
  // shear as the rendering triangle so cliff and footing stay aligned.
  function height(u,v,foot){
    if(u<x[0]||u>x[nx-1])return -Infinity;
    const i=find(x,u),a=(u-x[i])/(x[i+1]-x[i]);
    const lateral=v-L(sections[i].z,sections[i+1].z,a);
    if(abs(lateral)>z[nz-1])return -Infinity;
    const j=find(z,lateral),b=(lateral-z[j])/(z[j+1]-z[j]);
    const k=(i*nz+j)*3+1;
    const left=pos[k+nz*3],right=pos[k+3];
    if(foot){
      // Derive the plane normal and stream clearance from the same face.
      // A separate finite difference can straddle the brink of a fall.
      const top=pos[k+nz*3+3],low=a+b<1;
      foot.dz=(low?right-pos[k]:top-left)/(z[j+1]-z[j]);
      foot.dx=((low?left-pos[k]:top-right)-foot.dz*(sections[i+1].z-sections[i].z))/(x[i+1]-x[i]);
      foot.bank=abs(lateral)-L(sections[i].w,sections[i+1].w,a);
    }
    return a+b<1?pos[k]*(1-a-b)+left*a+right*b:
      pos[k+nz*3+3]*(a+b-1)+left*(1-b)+right*(1-a);
  }
  const water=tickerCascade(group);
  const seed=randFor(6098),rock=kit();
  const outcrop=new T.IcosahedronGeometry(1,1),corners=outcrop.attributes.position;
  for(let i=0;i<corners.count;i++){
    const u=corners.getX(i),v=corners.getY(i),w=corners.getZ(i);
    const r=1+.13*sin(u*7+v*4)*cos(w*3-v*6)+.073*cos(w*8+u*4);
    corners.setXYZ(i,u*r+.13*v,v*r,w*r-.095*v);
  }
  outcrop.computeVertexNormals();
  // Scatter low fractured shelves over the single eroded surface. Every
  // outcrop intersects its terrain triangle, including in the splash zone.
  const slopes={};
  for(const f of flights){
    for(const sign of [-1,1])for(let j=0;j<f.drop*.47;j++){
      const scale=.82+seed()*3.2;
      const offset=6+1.3*scale+seed()**1.5*74;
      const z=f.z+sign*offset;
      const u=f.x-1.7+(seed()-.39)*(.6*offset+3.6);
      const y=height(u,z,slopes);
      if(y<f.y-f.drop+1.6||y>f.y+5||slopes.bank<4+1.42*scale)continue;
      if(Math.hypot(slopes.dx,slopes.dz)<.83)continue;
      const w=scale*(.87+.54*seed()),h=scale*(.43+seed()*.73);
      rock.add(outcrop,u-.23*w,y-.24*h,z,w,h,scale*(1.16+.64*seed()),
        0xffffff,[.23*(seed()-.5),seed()*.39,.27*(seed()-.5)]);
    }
  }
  outcrop.dispose();
  for(let i=0;i<812;i++){
    const u=sourceX+seed()*(joinX-sourceX),q=highWater(u);
    const s=(seed()-.5)*2,d=.12+seed()**2*1.33;
    const z=q.z+(s>0?1:-1)*(q.w+(abs(s)-.24)*7.5);
    const y=height(u,z);
    if(y<q.y-6||!Number.isFinite(y))continue;
    rock.rock(u,y-.18,z,d,d*(.62+seed()*.47),d*.82,tint(0xb2a899,.58+.31*seed()),[seed()*.4,seed()*5,-seed()*.4],0);
  }
  const cliffs=rock.make(material,'溪谷 · 断岩与河石',group);
  const stone=cliffs.geometry.attributes.position;
  const zone=new Float32Array(stone.count*2);
  for(let i=0;i<stone.count;i++){
    zone[2*i]=.28;
    zone[2*i+1]=1;
  }
  cliffs.geometry.setAttribute('habitat',new T.BufferAttribute(zone,2));
  return {group,mountain,height,water,cliffs};
}
