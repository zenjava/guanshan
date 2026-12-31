import {vegetationDamage} from '../application/vegetation-damage.js';
import {recordPlant,samplePlant} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {scene} from '../../graphics/model.js';
import {updateBlades} from './botany.js';
import {leafCoverage,leafRelief,leafWaterGLSL,leafGrainGLSL,filterLeafGloss} from './plant-optics.js';
import {plantWindGLSL,plantSurfaceGLSL,foliage} from '../domain/plant-response.js';
import {tiles} from '../../graphics/surfaces.js';
import {air,gustGLSL,wetnessGLSL} from '../../weather/application/weather.js';

// Full glTF fronds and leaf meshes. Nothing in this layer rotates towards the viewer.
// Normalised height keeps roots still while allowing a plant's outer tips to move.
const catalogue=new Map(),queue=new Map(),batches=[],levels=new WeakMap();
const frondBatches=[],curves=new WeakMap(),closePlants=[];
let seed=273876;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const vary=(a,b)=>a+(b-a)*rand();
function unpackPlants(){
 const data=tiles.understory;
 const head=JSON.parse(new TextDecoder().decode(new Uint8Array(data,0,1024)));
 const reduced=tiles.plantLevels;
 const size=reduced?new DataView(reduced).getUint32(0,true):0;
 const table=size?JSON.parse(new TextDecoder().decode(new Uint8Array(reduced,4,size))):[];
 let offset=1024,levelStart=4+size+size%2,variant=0;
 for(let [id,n,m] of head){
  const q=new Int16Array(data,offset,n*8);
  offset+=q.byteLength;
  const idx=new Uint16Array(data,offset,m);
  offset+=idx.byteLength;
  const arr=new Float32Array(n*9);
  for(let j=0;j<n;j++){
    for(let i=0;i<8;i++)arr[9*j+i]=q[8*j+i]/(i<3?8100:i<6?31000:16000);
    arr[9*j+8]=T.MathUtils.clamp(.49+arr[9*j+1]*.57+Math.hypot(arr[9*j],arr[9*j+2])*.239,.42,1.19);
  }
  const g=new T.BufferGeometry(),buf=new T.InterleavedBuffer(arr,9);
  for(let [k,size,start] of [['position',3,0],['normal',3,3],['uv',2,6],['exposure',1,8]])
   g.setAttribute(k,new T.InterleavedBufferAttribute(buf,size,start));
  g.setIndex(new T.BufferAttribute(idx,1));
  const list=[{geometry:g,error:0}];
  for(const [count,error] of table[variant++]||[]){
    const level=new T.BufferGeometry();
    for(const [name,a] of Object.entries(g.attributes))level.setAttribute(name,a);
    level.setIndex(new T.BufferAttribute(new Uint16Array(reduced,levelStart,count),1));
    levelStart+=count*2;
    list.push({geometry:level,error});
  }
  levels.set(g,list);
  if(!catalogue.has(id))catalogue.set(id,[]);
  catalogue.get(id).push(g);
 }
}
const tint={
 fern_02:[1.57,1.28,1.55], shrub_02:[.87,1.255,.811],
 shrub_03:[.591,.881,.713],grass_medium_02:[.93,1.19,.91]
};
// The scan packs several curved leaves in one atlas. On a macro shot,
// recover each pinna's centreline from the *same* silhouette that clips
// its visible surface. Stop integrating at a gap to keep the next pinna
// out of the estimate. This branch does no work at normal viewing sizes.
const spanGLSL=`
#ifdef USE_ALPHAMAP
float halfLeafSpan(vec2 uv,vec2 stepUV) {
  float cover=1.,span=0.;
  for(int j=0;j<4;j++){
    cover*=textureLod(alphaMap,uv+(float(j)+.5)*stepUV,1.68).g;
    span+=cover;
  }
  return span;
}
#endif
`;
function venation(grass){
 return `
  // The fern pinnae run across the rachis. Grass blades run vertically
  // except for one horizontal specimen along the foot of its atlas.
  bool horizontal=${grass?'vAlphaMapUv.y<.087&&vAlphaMapUv.x>.21&&vAlphaMapUv.x<.8':'true'};
  vec2 across=horizontal?vec2(0.,1.):vec2(1.,0.);
  vec2 atlasSize=vec2(textureSize(alphaMap,0));
  float spacing=${grass?'5.2':'3.27'};
  vec2 stepUV=across*spacing/atlasSize;
  float upSpan=halfLeafSpan(vAlphaMapUv,stepUV);
  float lowSpan=halfLeafSpan(vAlphaMapUv,-stepUV);
  float along=dot(across.yx,vAlphaMapUv*atlasSize);
  float side=(lowSpan-upSpan)*(.5*spacing);
  float broad=smoothstep(.78,2.13,lowSpan+upSpan);
  float spine=broad*exp2(-side*side*${grass?'.88':'2.33'});
  float phase=${grass?'side*2.12+.11*sin(along*.061)':'along*1.829-1.24*abs(side)+.045*side*side'};
  float ribs=smoothstep(.46,.998,cos(phase+.55*epidermis));
  raised=fineView*(spine+.34*broad*ribs*(1.-spine));
  float rolled=fineView*smoothstep(.31,1.61,min(upSpan,lowSpan));
  skinLift+=.000095*raised+.000116*rolled;
  diffuseColor.rgb*=1.+.095*(rolled-.47*fineView)+.113*raised;
  diffuseColor.rgb+=vec3(.035,.041,.012)*raised;
 `;
}
// Match CPU culling and per-plant coverage. Narrow lenses reveal additional
// layers instead of magnifying an empty patch beyond the usual draw radius.
const frondRange=id=>id==='shrub_02'?104:id==='grass_medium_02'?36:61;
const rangeMargin=5, lensStart=3.2, lensMax=2.4;
const styles=new Map();
function materialFor(id){
 if(styles.has(id))return styles.get(id);
 const short=id==='grass_medium_02', woody=id==='shrub_02', fern=id==='fern_02';
 const map=tiles[id],alphaMap=tiles[id+'-alpha'],normalMap=tiles[id+'-n'];
 const opts={alphaMap,alphaTest:.37,side:T.DoubleSide};
 const m=new T.MeshStandardMaterial({...opts,map,normalMap,normalScale:new T.Vector2(.713,.713),alphaToCoverage:true,
    color:new T.Color(...tint[id]),roughness:woody?.584:.674});
 m.name=id;
 const depth=new T.MeshDepthMaterial({...opts,depthPacking:T.RGBADepthPacking});
 for(const mat of [m,depth]){
  mat.customProgramCacheKey=()=>id+(mat===m?'_frond':'_shadow');
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,air);
   shader.vertexShader=gustGLSL+plantWindGLSL+`
    uniform float uWet;
    attribute float exposure;
    varying vec3 vSpot;
    varying float vExposed,vStandCoverage;
   `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
     vec3 plantBase=instanceMatrix[3].xyz;
     mat3 plantBasis=mat3(instanceMatrix);
     vSpot=plantBase+plantBasis*transformed;
     float f=smoothstep(.015,.991,position.y);
     float radiusPlant=length(plantBasis[1]);
     vec3 gustMove=flutter(vSpot,radiusPlant*f*${short?'.176':woody?'.057':'.101'},radiusPlant*exposure*f*.042);
     vec3 unitSq=vec3(dot(plantBasis[0],plantBasis[0]),dot(plantBasis[1],plantBasis[1]),dot(plantBasis[2],plantBasis[2]));
     transformed+=transpose(plantBasis)*plantBend(gustMove,${short?foliage.grass.flex:'1.'},uWet,0.)/max(unitSq,vec3(.0001));
     vExposed=exposure;
     ${short||fern?`
       // Occlusion is strongest between the lowest overlapping stems.
       vExposed*=.74+.26*smoothstep(.04,.255,position.y+.34*length(position.xz));
     `:''}
     ${mat===depth?'':`
       float lens=clamp(projectionMatrix[1][1]/${lensStart},1.,${lensMax});
       float safeRange=${frondRange(id)}.*lens;
       float outerRange=safeRange+${rangeMargin}.;
       vec3 toRoot=plantBase-cameraPosition;
       vStandCoverage=1.-smoothstep(safeRange*safeRange,outerRange*outerRange,dot(toRoot,toRoot));
     `}
   `);
   if(mat===depth)return;
   shader.fragmentShader=wetnessGLSL+plantSurfaceGLSL+leafWaterGLSL+leafGrainGLSL+`uniform vec3 uLight;
     uniform float uWet,uSunPower;
     varying vec3 vSpot;
     varying float vExposed,vStandCoverage;
   `+shader.fragmentShader
    .replace('#include <alphamap_pars_fragment>',`#include <alphamap_pars_fragment>
      ${short||fern?spanGLSL:''}`)
    .replace('#include <alphatest_fragment>',`
      ${short?'float grassMask=diffuseColor.a;':''}
      #include <alphatest_fragment>
      diffuseColor.a*=vStandCoverage;
      if(diffuseColor.a<.015)discard;
      ${short?'diffuseColor.rgb/=max(.511,pow(grassMask,.78));':''}
      float drops=plantFilm(surfaceWater(vSpot,uWet),${short?foliage.grass.retain:'.95'});
      float bladeTone=dot(diffuseColor.rgb,vec3(.26,.63,.11));
      float waxCover=smoothstep(.037,.263,bladeTone)*smoothstep(.45,1.,vExposed);
      float leafWater=0.,raised=0.,skinLift=0.,fineView=0.,epidermis=0.;
      #ifdef USE_MAP
        vec2 atlasCoord=vMapUv*vec2(textureSize(map,0));
        vec2 texelWidth=fwidth(atlasCoord);
        float pixel=max(texelWidth.x,texelWidth.y);
        fineView=1.-smoothstep(.245,1.056,pixel);
        if(fineView>.001){
          epidermis=leafGrain(atlasCoord*1.526,pixel*1.526);
          float fleck=leafGrain(atlasCoord*.371+vec2(44.,11.),pixel*.371);
          diffuseColor.rgb*=1.+fineView*(.143*epidermis+.114*fleck);
          skinLift=fineView*(.000023*epidermis+.000039*fleck);
          #ifdef USE_ALPHAMAP
            ${short||fern?venation(short):''}
          #endif
        }
        leafWater=leafBeads(vMapUv*${short?'124.':woody?'94.':'87.'},drops);
      #endif
      diffuseColor.rgb*=vExposed*(1.-.16*drops-.073*leafWater);
      diffuseColor.rgb*=mix(vec3(.83,.886,.913),vec3(1.06,1.053,.965),smoothstep(.54,1.,vExposed));
      if(!gl_FrontFacing)diffuseColor.rgb*=vec3(1.04,1.16,1.15);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float dryLeaf=roughnessFactor-.113*waxCover+.093*float(!gl_FrontFacing)
        +.069*raised-fineView*(.108-.093*epidermis);
      roughnessFactor=plantRoughness(dryLeaf,drops,${short?foliage.grass.wetRoughness:'.316'});
      roughnessFactor=mix(roughnessFactor,.16,leafWater);`)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      vec3 liDir=(viewMatrix*vec4(uLight,0.)).xyz;
      float litThrough=plantTranslucence(normal,liDir,uSunPower,.55);
      float towards=pow(max(0.,dot(-liDir,normalize(vViewPosition))),4.);
      float thin=(litThrough+uSunPower*(.12+.731*towards))*(1.-.48*raised);
      reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.06,1.,.609)*thin*vExposed;
      float cloudLight=cloudTransmission(vSpot);
      reflectedLight.directDiffuse*=cloudLight;
      reflectedLight.indirectDiffuse*=vExposed;
      reflectedLight.directSpecular*=cloudLight*(.55+.22*waxCover+.14*float(gl_FrontFacing)+.17*drops);
      reflectedLight.indirectSpecular*=.64+.23*waxCover+.12*drops;`);
   leafCoverage(shader,short);
   leafRelief(shader,'(.00051*bladeTone+skinLift)*(gl_FrontFacing?1.:-1.)+.00053*leafWater');
   filterLeafGloss(shader);
  };
 }
 styles.set(id,{m,depth});return {m,depth};
}
export function plant(id,x,y,z,height){
 if(!tiles.understory)return;
 if(!catalogue.size)unpackPlants();
 const variants=catalogue.get(id);
 const g=variants[Math.floor(rand()*variants.length)];
 const key=g.id+'@'+Math.floor((x+10)/23)+'/'+Math.floor((z+2)/21);
 if(!queue.has(key))queue.set(key,{id,g,records:[]});
 const a=rand()*6.28318;
 const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(vary(-.166,.166),a,vary(-.119,.161),'YXZ'));
 matrix.scale(new T.Vector3(height*vary(.85,1.27),height,height*vary(.83,1.36)));
 matrix.setPosition(x,y-.053*height,z);
 const warm=vary(-.11,.09),strength=vary(.76,1.23);
 const color=new T.Color(1+warm*2.05,1+warm,1-warm*1.62).multiplyScalar(strength);
 queue.get(key).records.push([matrix,color]);
 recordPlant(id);samplePlant(id,x,y,z,height);
}
export function finishPlanting(){
 for(const {id,g,records} of queue.values()){
  const {m,depth}=materialFor(id);
  const mesh=new T.InstancedMesh(g,m,records.length);
  if(!g.boundingSphere)g.computeBoundingSphere();
  const items=[];
  for(const [j,[matrix,c]] of records.entries()){
   mesh.setMatrixAt(j,matrix);mesh.setColorAt(j,c);
   const scale=matrix.getMaxScaleOnAxis();
   const p=matrix.elements, kind=id==='grass_medium_02'?'grass':id==='fern_02'?'fern':'shrub';
   vegetationDamage(scene).addLow(kind,p[12],p[13],p[14],scale,scale*.62);
   const bounds=g.boundingSphere.clone().applyMatrix4(matrix);
   // Keep space for wind deflection even in a thunderstorm.
   bounds.radius+=scale*(id==='grass_medium_02'?2.01:id==='shrub_02'?.83:1.22);
   items.push({matrix,c,scale,bounds,visible:true});
  }
  mesh.name=id;mesh.castShadow=mesh.receiveShadow=true;mesh.customDepthMaterial=depth;
  mesh.matrixAutoUpdate=false;mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.6;
  const group={mesh,items,list:levels.get(g),level:0,draw:items.length};
  if(id==='fern_02'||id==='grass_medium_02')frondBatches.push(group);
  // These spheres already include the maximum displacement of a gust.
  mesh.userData.frondBounds=items.map(item=>item.bounds);
  // Offscreen plants can still project onto a visible path. Only shorten the
  // instance range for a colour pass, after the full shadow list was drawn.
  mesh.onBeforeRender=()=>{mesh.count=group.draw};
  mesh.onAfterRender=()=>{mesh.count=items.length};
  batches.push(group);scene.add(mesh);
 }
 queue.clear();
}

// Only the one or two plants under a macro lens get these extra triangles.
// Each edge is split once for both adjoining faces. The first nine fields
// retain the linear scan and its original UVs; the last three describe a
// smooth Loop surface. Keeping both lets a zoom continuously reveal the
// curvature while holding the root, veins and texture seams in place.
function refineFrond({vertices,triangles}){
 const n=vertices.length/12, next=new Float32Array((n+triangles.length)*12);
 next.set(vertices);
 const index=new Uint16Array(triangles.length*4),edges=new Map();
 const ring=Array.from({length:n},()=>[]),rim=Array.from({length:n},()=>[]);
 function middle(a,b,opposite){
   const key=Math.min(a,b)*n+Math.max(a,b);
   const edge=edges.get(key);
   if(edge){
     const k=12*edge.point;
     for(let j=9;j<12;j++)next[k+j]=.75*next[k+j]+.125*(vertices[12*opposite+j]+vertices[12*edge.opposite+j]);
     edge.inner=true;
     return edge.point;
   }
   const point=n+edges.size;
   edges.set(key,{point,a,b,opposite,inner:false});
   ring[a].push(b);ring[b].push(a);
   for(let j=0;j<12;j++)next[12*point+j]=.5*(vertices[12*a+j]+vertices[12*b+j]);
   return point;
 }
 for(let t=0;t<triangles.length;t+=3){
   const a=triangles[t],b=triangles[t+1],c=triangles[t+2];
   const ab=middle(a,b,c),bc=middle(b,c,a),ca=middle(c,a,b);
   index.set([a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca],4*t);
 }
 for(const {a,b,inner} of edges.values()){
   if(!inner){rim[a].push(b);rim[b].push(a)}
 }
 for(let i=0;i<n;i++){
   const boundary=rim[i].length;
   if(boundary&&boundary!==2)continue;
   const neighbours=boundary?rim[i]:ring[i];
   if(!neighbours.length)continue;
   const beta=boundary ? .125 : .375/neighbours.length;
   for(const other of neighbours)for(let j=9;j<12;j++)
     next[i*12+j]+=beta*(vertices[other*12+j]-vertices[i*12+j]);
 }
 return {vertices:next.subarray(0,12*(n+edges.size)),triangles:index};
}
function roundedFrond(g){
 if(curves.has(g))return curves.get(g);
 const src=g.attributes.position.data.array;
 const initial=new Float32Array(g.attributes.position.count*12);
 for(let i=0,j=0;i<src.length;i+=9,j+=12){
   for(let k=0;k<9;k++)initial[j+k]=src[i+k];
   for(let k=0;k<3;k++)initial[j+9+k]=src[i+k];
 }
 const {vertices,triangles}=refineFrond(refineFrond({vertices:initial,triangles:g.index.array}));
 for(let j=0;j<vertices.length;j+=12){
   const side=T.MathUtils.smoothstep(vertices[j+1],.022,.116);
   for(let k=0;k<3;k++)vertices[j+9+k]=side*(vertices[j+9+k]-vertices[j+k]);
 }
 const result=new T.BufferGeometry(),buf=new T.InterleavedBuffer(vertices,12);
 for(const [name,size,start] of [['position',3,0],['normal',3,3],['uv',2,6],['exposure',1,8],['curveOffset',3,9]])
   result.setAttribute(name,new T.InterleavedBufferAttribute(buf,size,start));
 result.setIndex(new T.BufferAttribute(triangles,1));
 curves.set(g,result);
 return result;
}

function nearPlant(item){
 const source=item.batch.mesh.material,geometry=roundedFrond(item.batch.list[0].geometry);
 let slot=closePlants.find(s=>!s.item&&s.source===source);
 if(!slot){
   slot=makeSlot(source,geometry);
   closePlants.push(slot);
 }
 const {mesh}=slot;
 mesh.geometry=geometry;
 mesh.setMatrixAt(0,item.matrix);mesh.setColorAt(0,item.c);
 mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
 mesh.boundingSphere=null;
 mesh.visible=true;
 slot.item=item;
 return slot;
}

// Retain the short instance buffers and linked programs across zoom changes.
// No hidden plant is submitted to the GPU, and the curved scan is shared.
function makeSlot(source,geometry){
 const mesh=new T.InstancedMesh(geometry,source.clone(),1);
 const blend={value:0},material=mesh.material;
 material.onBeforeCompile=shader=>{
   source.onBeforeCompile(shader);
   shader.uniforms.uFrondCurve=blend;
   shader.vertexShader='attribute vec3 curveOffset; uniform float uFrondCurve;\n'+shader.vertexShader.replace(
     '#include <begin_vertex>','#include <begin_vertex>\ntransformed+=uFrondCurve*curveOffset;');
 };
 material.customProgramCacheKey=()=>source.customProgramCacheKey()+'-curve';
 mesh.name=source.name+' · 近摄';
 mesh.receiveShadow=true;mesh.matrixAutoUpdate=false;mesh.frustumCulled=false;
 // The full batch keeps the original shadow and interaction geometry.
 mesh.raycast=()=>{};
 scene.add(mesh);
 return {mesh,blend,source,item:null};
}

const focusPoint=new T.Vector3();
function updateFronds(camera,pixels){
 let first,second;
 for(const group of frondBatches){
   if(!camera.isPerspectiveCamera||group.mesh.boundingSphere.distanceToPoint(camera.position)>2.15)continue;
   const bound=group.list[0].geometry.boundingSphere.radius,projection=camera.projectionMatrix.elements;
   for(const item of group.items){
     const p=item.bounds.center,d2=p.distanceToSquared(camera.position);
     if(d2>2.15*2.15||d2*460**2>pixels*pixels*item.scale*item.scale)continue;
     focusPoint.copy(p).project(camera);
     if(focusPoint.z>1||focusPoint.z< -1)continue;
     const d=Math.sqrt(d2),span=pixels*item.scale/Math.max(.01,d);
     // A leaf tip can fill the viewport even when the root is offscreen.
     // Use the original scan radius here, not the storm culling allowance.
     const angular=bound*item.scale/Math.max(.01,d);
     const radius=(focusPoint.x/Math.max(1,angular*projection[0]))**2+
       (focusPoint.y/Math.max(1,angular*projection[5]))**2;
     if(radius>2.8)continue;
     item.curve=T.MathUtils.smoothstep(span,460,1190)*(1-T.MathUtils.smoothstep(d,1.34,2.15))*
       (1-T.MathUtils.smoothstep(radius,1.15,2.8));
     if(item.curve<.001)continue;
     item.batch=group;
     item.rank=item.curve*(item.close?1.14:1)/(1+radius);
     if(!first||item.rank>first.rank){second=first;first=item}
     else if(!second||item.rank>second.rank)second=item;
   }
 }
 for(const old of closePlants){
   if(!old.item||old.item===first||old.item===second)continue;
   old.item.close=null;
   old.item=null;
   old.mesh.visible=false;
 }
 if(!first)return;
 for(const item of [first,second]){
   if(!item)break;
   if(!item.close)item.close=nearPlant(item);
   item.close.blend.value=item.curve;
 }
}
const clip=new T.Matrix4(),last=new T.Matrix4(),frustum=new T.Frustum();
let lastHeight=0,viewport;
export function updateUnderstory(camera){
 camera.updateMatrixWorld();
 clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 if(!viewport&&typeof document!=='undefined')viewport=document.querySelector('canvas');
 const height=viewport?.height||1080;
 if(last.equals(clip)&&lastHeight===height)return;
 last.copy(clip);lastHeight=height;
 updateBlades(camera,height);
 frustum.setFromProjectionMatrix(clip);
 const scalePx=height*camera.projectionMatrix.elements[5]*.5;
 updateFronds(camera,scalePx);
 const viewScale=T.MathUtils.clamp(camera.projectionMatrix.elements[5]/lensStart,1,lensMax);
 const view=camera.matrixWorldInverse.elements;
 for(const group of batches){
   const {mesh:m,items,list}=group;
   const d=m.boundingSphere.distanceToPoint(camera.position);
   const reach=frondRange(m.name)*viewScale+rangeMargin;
   m.visible=d<reach;
   m.castShadow=d<30;
   if(!m.visible)continue;
   let changed=false,draw=0,px=0;
   for(const item of items){
     const seen=!item.close&&frustum.intersectsSphere(item.bounds)&&
       item.bounds.center.distanceToSquared(camera.position)<(reach+item.bounds.radius)**2;
     if(seen!==item.visible){changed=true;item.visible=seen}
     if(!seen)continue;
     draw++;
     const {x,y,z}=item.bounds.center;
     const depth=-(x*view[2]+y*view[6]+z*view[10]+view[14])-item.bounds.radius;
     px=Math.max(px,scalePx*item.scale/Math.max(.01,depth));
   }
   group.draw=draw;
   if(!draw&&!m.castShadow){m.visible=false;continue}
   if(changed&&draw>0&&draw<items.length){
     let a=0,b=draw;
     for(const item of items){
       const index=item.visible?a++:b++;
       m.setMatrixAt(index,item.matrix);m.setColorAt(index,item.c);
     }
     m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
   }
   // Only simplify if the measured geometric error projects below a pixel.
   // A small dead band prevents toggling at a distance boundary.
   let k=group.level;
   if(m.castShadow)px=Math.max(px,120);
   while(k>0&&px*list[k].error>.79)k--;
   while(k+1<list.length&&px*list[k+1].error<.59)k++;
   if(k!==group.level){m.geometry=list[k].geometry;group.level=k}
 }
}
