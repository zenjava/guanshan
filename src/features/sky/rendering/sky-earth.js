import * as T from 'three';
import {scene as village} from '../../../world/graphics/model.js';
import {reliefHeight,coverUV} from '../../../world/terrain/application/relief.js';
import {eastX,eastZ,northX,northZ} from '../../../world/village/domain/site.js';
import {basinTerrain,waterway,spring,springStart,springLip,falls,inlet,dock,lake} from '../../../world/water/domain/watershed.js';
import {cutHighland} from '../../../world/water/domain/highland.js';
import {aerialWater} from './sky-water.js';

const {floor,sin,cos,abs,min,max,sqrt,round,imul,PI}=Math;
const {lerp,smoothstep}=T.MathUtils;
const tau=2*PI,datum=-10000,measured=3730,far=60000;

// A non-periodic gradient field. Rotate each octave so neither its grid nor
// the fall lines of distant ridges follow the two axes of the height map.
function gradient(i,j,u,v){
  let h=imul(i,0x7f4a7c15)^imul(j,0x6a09e667);
  h=imul(h^(h>>>16),0x85ebca6b);
  const q=h^(h>>>13);
  const a=q&1?u:v,b=q&1?v:u;
  return (q&2?-a:a)+(q&4?-.4142:.4142)*b;
}
function noise(x,z){
  const i=floor(x),j=floor(z),a=x-i,b=z-j;
  const s=a*a*a*(10+a*(6*a-15)),t=b*b*b*(10+b*(6*b-15));
  const n=lerp(gradient(i,j,a,b),gradient(i+1,j,a-1,b),s);
  const f=lerp(gradient(i,j+1,a,b-1),gradient(i+1,j+1,a-1,b-1),s);
  return 1.55*lerp(n,f,t);
}

// Beyond the local DSM, continue into fictional hill country. A warped
// drainage network, broad shoulders and successively shorter eroded spurs
// are sampled only while the local mesh spacing can still resolve them.
function hinterland(x,z,spacing){
  const a=x*.000139,b=z*.000139;
  const u=a+.29*noise(1.75*a,1.75*b);
  const v=b+.29*noise(1.73*b+6.6,9.7-1.73*a);
  const basin=noise(u,v);
  const channel=sqrt(.003+basin*basin);
  const plateau=smoothstep(channel,.054,.52);
  let h=-149+min(channel,.74)*558+243*noise(v*.61-6.31,u*.61);
  let p=2.48*u+56.94,q=2.48*v-53.24;
  let weight=258,wavelength=2900;
  for(let i=0;i<6;i++){
    if(wavelength<spacing*1.65)break;
    const n=noise(p,q),filter=smoothstep(wavelength/spacing,1.65,3.36);
    h+=filter*weight*(.395-sqrt(.013+n*n))*(.41+.59*plateau);
    const t=p;
    p=1.62*p+1.24*q+17.15;
    q=1.62*q-1.24*t+2.96;
    wavelength*=.49;
    weight*=.61;
  }
  return h;
}
function height(x,z,r,spacing,localFloor){
  if(r<=measured){
    let h=reliefHeight(x,z);
    if(x>-440&&x<530&&z>-65&&z<375){
      h=basinTerrain(x,z,h);
      if(localFloor&&r<116)h=lerp(localFloor(x,z),h,smoothstep(r,74,116));
      // A sample at either bank of the narrow brook can be above the
      // water. Recess one triangle on each side to carry the real ribbon
      // through the coarse aerial terrain. Do not widen the waterline.
      if(x>=springStart&&x<inlet.x+1&&z>4&&z<182){
        const lower=x>falls.x-5;
        const q=lower?waterway(max(falls.x,min(x,inlet.x))):spring(min(springLip,x));
        const edge=abs(q.z-z)-q.w;
        if(edge<3*spacing){
          const bed=q.y-1.2;
          const cut=lerp(bed,h,smoothstep(edge,spacing*1.4,spacing*3));
          h=min(h,cut);
        }
      }
    }
    if(x>=-1150&&x<=-244)h=cutHighland(x,z,h);
    return h;
  }
  // The two source rasters end at different distances in east and north.
  // Carry the DSM into its corners rather than clipping the survey to a disc.
  const e=eastX*x+eastZ*z,n=northX*x+northZ*z;
  const de=max(0,abs(e)-measured),dn=max(0,abs(n)-4090);
  const pad=max(de,dn);
  if(!pad)return reliefHeight(x,z);
  const model=hinterland(x,z,spacing);
  if(pad>1320)return model;
  const blend=smoothstep(pad,0,1110+192*noise(x*.00087,z*.00087));
  // Roll off the normal derivative but keep along-edge distances intact.
  const east=e-Math.sign(e)*de*de/(de+612);
  const north=n-Math.sign(n)*dn*dn/(dn+630);
  const base=reliefHeight(east*eastX+north*northX,east*eastZ+north*northZ);
  return lerp(base,model,blend);
}

// Nearly equilateral annuli, from 4.25 m at the brook to 29 m near the
// edge of the local watershed, then following perspective. Both directions
// decimate together. A changing vertex count is stitched at the angular
// bisectors, keeping a single indexed draw without T junctions or skirts.
function geometry(localFloor){
  const rings=[];
  let count=1,r=0;
  const step=r=>min(29,4.25+.0185*max(0,r-285))+1e-6*r*r;
  while(r<far){
    r+=step(r);
    const spacing=step(r);
    const n=max(7,round(tau*r/spacing));
    rings.push({r,n,spacing,first:count});
    count+=n;
  }
  const p=new Float32Array(count*3);
  const indices=new Uint32Array(3*(2*(count-1)-rings[rings.length-1].n));
  let cursor=0,prev=0,inner=0;
  p[1]=datum+(localFloor?localFloor(0,0):reliefHeight(0,0));
  for(const {r,n,spacing,first} of rings){
    for(let i=0;i<n;i++){
      const a=tau*i/n,x=r*sin(a),z=r*cos(a),k=3*(first+i);
      p[k]=x;
      p[k+1]=datum+height(x,z,r,spacing,localFloor)-r*r/12742000;
      p[k+2]=z;
    }
    let j=0,k=0;
    while(j<n||k<inner){
      indices[cursor++]=inner?prev+k%inner:0;
      indices[cursor++]=first+j%n;
      if(j<n&&(k===inner||(j+.5)*inner<(k+.5)*n)){
        indices[cursor++]=first+(++j)%n;
      }else{
        indices[cursor++]=prev+(++k)%inner;
      }
    }
    inner=n;prev=first;
  }
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.BufferAttribute(p,3));
  surface.setIndex(new T.BufferAttribute(indices,1));
  surface.computeVertexNormals();
  return surface;
}

const vertexShader=`
  varying vec3 world,slope;
  varying vec2 atlas;
  uniform vec2 mapOrigin;
  uniform mat2 mapAxes;
  void main(){
    world=position;
    slope=normal;
    atlas=mapOrigin+mapAxes*position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`;

const fragmentShader=`
  uniform sampler2D grain,cover;
  uniform float time,hasCover;
  varying vec3 world,slope;
  varying vec2 atlas;
  const mat2 twist=mat2(.8,.6,-.6,.8);
  void main(){
    vec2 xz=world.xz;
    float h=world.y+10000.;
    vec3 ray=world-cameraPosition;
    float d=length(ray);
    vec3 light=normalize(vec3(.68,.465,-.68));
    vec3 normalAt=normalize(slope);
    float steep=length(normalAt.xz);
    vec4 broad=texture2D(grain,xz*.0000123);
    vec4 grove=texture2D(grain,(twist*xz)*.0000408);
    vec4 local=texture2D(grain,xz*.000161);
    vec4 crowns=texture2D(grain,(twist*xz)*.000627);
    // Fractional masks were already generated by the village material.
    // Filter them after class separation so no new classes appear in a mip.
    vec2 boundary=min(atlas,1.-atlas);
    float outside=smoothstep(-.014,.116,-min(boundary.x,boundary.y));
    // Keep the measured mask intact all the way to its edge. Outside it,
    // borrow only the scale and density of the native patches. Deform and
    // constrain those patches to the custom valley floor. No mirrored towns.
    vec2 warp=.043*(broad.ba-.5)+.013*(grove.ga-.5)+.0027*(local.rg-.5);
    vec2 regionUV=atlas+.00044*(crowns.rb-.5)+outside*(warp+vec2(.072,-.039));
    vec4 region=texture2D(cover,1.-abs(2.*fract(.5*regionUV)-1.));
    float flatland=(1.-smoothstep(.06,.42,steep))*
          (1.-smoothstep(-110.,133.,h+65.*(broad.a-.5)));
    vec2 valleyFields=(region.rg+vec2(.08,.11))*
          (.19+1.1*flatland)*smoothstep(.10,.54,.52*broad.r+.48*local.r);
    vec4 invented=vec4(valleyFields,0.,0.);
    if(hasCover<.5)invented=vec4(flatland*.41,flatland*.22,0.,0.);
    region=mix(invented,region,(1.-outside)*hasCover);
    float fields=clamp(.62*region.r+region.g,0.,1.);
    // Forest cover, tea rows, roofs and water. The highest bands attenuate
    // through the noise sampler's mip chain as the viewing angle flattens.
    float growth=.41*broad.r+.32*grove.b+.27*local.g;
    vec3 forest=mix(vec3(.018,.048,.036),vec3(.102,.157,.066),growth);
    vec3 pasture=mix(vec3(.124,.152,.062),vec3(.359,.308,.129),grove.g);
    vec3 land=mix(forest,pasture,fields);
    land=mix(land,mix(vec3(.103,.096,.073),vec3(.52,.47,.371),crowns.r),region.b*.9);
    land=mix(land,vec3(.035,.109,.128),region.a);
    float tone=.55*local.r+.45*crowns.g;
    land*=.54+.92*tone;
    vec2 relief=(local.ba-.5)*.16+(crowns.ga-.5)*.23;
    vec3 N=normalize(normalAt+vec3(relief.x,0.,relief.y)*(1.-region.a));
    // Projected sunlight moves across the land independently of the camera.
    vec2 cloud=(xz-time*vec2(15.,3.9))*.00000223;
    float mist=.57*texture2D(grain,cloud).a+.29*texture2D(grain,twist*cloud*2.54).b
      +.14*texture2D(grain,cloud*6.12).r;
    float shade=1.-.49*smoothstep(.48,.79,mist);
    vec3 skylight=vec3(.258,.31,.42)*(.56+.44*N.y);
    float direct=smoothstep(-.105,.14,dot(normalAt,light))*max(0.,dot(N,light));
    vec3 lit=land*(skylight+shade*direct*vec3(1.99,1.8,1.62));
    // Blue airlight grows along oblique paths, with a shallow veil in the
    // valley bottoms. The furthest ring matches the underside of the sky dome.
    float valley=1.-smoothstep(-185.,223.,h+75.*(broad.a-.5));
    float slant=length(ray.xz);
    float density=.0000102*d+.000031*slant;
    density*=mix(.86,1.23,valley);
    float forward=pow(max(0.,dot(ray/d,light)),4.);
    vec3 air=mix(vec3(.277,.442,.625),vec3(.66,.754,.84),smoothstep(4000.,32000.,slant));
    air+=vec3(.16,.094,.041)*forward;
    vec3 fogged=mix(lit,air,1.-exp(-density));
    vec3 horizon=vec3(.84,.86,.88)+vec3(.24,.14,.056)*forward;
    gl_FragColor=vec4(mix(fogged,horizon,smoothstep(21800.,55500.,slant)),1.);
  }
`;

// Bring across just the projected faces that can still be resolved at
// maximum telescope zoom. The support spans are the same ones used by the
// walking surface sampler. No second copy of the village drawing batches.
function silhouettes(parent){
  const points=[],colors=[];
  for(const item of village.children){
    if(!item.isMesh||item.isInstancedMesh||!item.geometry?.index)continue;
    const wood=item.material.name==='timber',deck=item.material.name==='valley-slab';
    if(!wood&&!deck&&!item.userData.roofs)continue;
    const {position,color}=item.geometry.attributes;
    if(!position?.array||!color?.array||position.itemSize!==3||color.itemSize!==3)continue;
    const p=position.array,c=color.array,ix=item.geometry.index.array;
    function faces(first,last){
      for(let i=first;i<last;i+=3){
        const a=3*ix[i],b=3*ix[i+1],k=3*ix[i+2],x=p[a],y=p[a+1],z=p[a+2];
        if(wood){
          if(abs(x-dock.x)>27||abs(z-dock.z)>27||abs(y-lake.y-.92)>.05)continue;
        }else if(deck){
          if(abs(x+30.5)>4||abs(z-43)>12.6||abs(y+8.1)>.74)continue;
        }else if(x*x+z*z>108*108)continue;
        const area=abs((p[b]-x)*(p[k+2]-z)-(p[k]-x)*(p[b+2]-z));
        if(area<(deck?.024:.065))continue;
        const shade=wood?.69:deck?.61:.53;
        for(const m of [a,b,k]){
          points.push(p[m],p[m+1],p[m+2]);
          colors.push(c[m]*shade+.032,c[m+1]*shade+.046,c[m+2]*shade+.06);
        }
      }
    }
    if(wood||deck)faces(0,ix.length);
    else for(const [id,a,b] of item.userData.roofs)if(!id.startsWith('village '))faces(a,b);
  }
  if(!points.length)return;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const landmarks=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}));
  landmarks.name='观山 · 屋脊、石桥与码头';
  parent.add(landmarks);
}

export function mountains(scene,uniforms,localFloor){
  // Reuse the existing 1024² WorldCover map and leave its lifetime with the
  // low-altitude renderer. Without that optional asset, use the biome fallback.
  const source=village.getObjectByName('真实高程 · 观山村山脊与林地');
  const material=Array.isArray(source?.material)?source.material[0]:source?.material;
  const cover=material?.uniforms?.cover?.value;
  const [u,v]=coverUV(0,0),dx=coverUV(1,0),dz=coverUV(0,1);
  const mesh=new T.Mesh(geometry(localFloor),new T.ShaderMaterial({
    uniforms:{...uniforms,cover:{value:cover||null},hasCover:{value:cover?1:0},
      mapOrigin:{value:new T.Vector2(u,v)},
      mapAxes:{value:new Float32Array([dx[0]-u,dx[1]-v,dz[0]-u,dz[1]-v])}},
    vertexShader,fragmentShader,
  }));
  mesh.name='观山 · 高空地形';
  // The far earth vertices already include the offset. Every local
  // landmark shares one translation and keeps its true X/Z and scale.
  const local=new T.Group();
  local.name='观山 · 高空地标';local.position.y=datum;
  mesh.add(local);
  village.userData.attachHighAtlas?.(local);
  silhouettes(local);
  aerialWater(local,uniforms);
  scene.add(mesh);
  return mesh;
}
