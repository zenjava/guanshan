import * as T from 'three';
import {tickerCascade} from '../../water/rendering/high-falls.js';
import {sourceX,joinX,flights,highWater} from '../../water/domain/highland.js';
import {reliefHeight} from '../../terrain/application/relief.js';
import {mountTorrent,sampleTorrent as sampleSlope} from './torrent-mesh.js';
export const sampleTorrent=step=>sampleSlope(step,reliefHeight);
import {tiles} from '../../graphics/surfaces.js';
import {air} from '../../weather/application/weather.js';
import {kit,randFor,tint} from './statues/mesh.js';

const {sin,cos,abs}=Math;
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
export function buildTorrent(world,sample){
  const {g,height}=mountTorrent(sample);
  const group=new T.Group();group.name='瀑布山 · 五叠泉';world.add(group);
  const material=granite(),mountain=new T.Mesh(g,material);
  mountain.name='瀑布山 · 主峰 1200 m';group.add(mountain);
  const water=tickerCascade(group);
  let cliffs;
  return {group,mountain,height,water,
    showCliffs(visible){
      if(visible&&!cliffs)cliffs=outcrops(group,height,material);
      if(cliffs)cliffs.visible=visible;
    }};
}
function outcrops(group,height,material){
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
  return cliffs;
}
