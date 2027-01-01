import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const STEP=3.45;
const CELL=128;
const DETAIL=29;
const MID=101;
const TWO_PI=Math.PI*2;
const {abs,sin,cos,floor,hypot}=Math;
const crownSpec={
  'small-leaf-banyan':[3.35,10.6,0x3c6439],
  camphor:[2.99,12.2,0x4f763c],
  schima:[2.58,12.4,0x3e6537],
  sweetgum:[2.53,13.2,0x587b40],
  chinaberry:[2.63,10.8,0x668343],
  bayberry:[2.63,9.6,0x466c36],
  'sawtooth-oak':[2.73,12.8,0x517942],
};
const foliage=new T.Color();
const matrix=new T.Object3D();
const sharedUniform={value:0};

// A single low-complexity crown and bole retains the height and silhouette of
// each instance. Only the nearby trees use the full branch and leaf meshes.
function forestGeometry(distant=false){
  const C=distant?8:9;
  const rings=distant?[[.49,.49],[.73,1.04],[.95,.55]]:
    [[.42,.21],[.58,.82],[.73,1.0],[.91,.69],[1,.16]];
  const xyz=[],cols=[],ix=[];
  for(const [j,[y,r]] of rings.entries()){
    for(let i=0;i<C;i++){
      const a=TWO_PI*i/C+j*.16;
      const lobe=1+.14*sin(a*3.+1.1)+.082*cos(a*5.+j*.72);
      const crown=y+(j?(.055*sin(a*3.1+j*.57)+.025*cos(a*6.3)):0);
      xyz.push(cos(a)*r*lobe,crown,sin(a)*r*lobe);
      const shade=(.56+.46*j/(rings.length-1))*(.91+.10*sin(a*2.1+j));
      cols.push(shade,shade,shade*.96);
      if(j){
        const k=j*C+i,next=j*C+(i+1)%C;
        ix.push(k-C,k,next,k-C,next,next-C);
      }
    }
  }
  const n=xyz.length/3;
  xyz.push(0,1.038,0);cols.push(.99,1.01,.96);
  for(let i=0;i<C;i++)ix.push((rings.length-1)*C+i,n,(rings.length-1)*C+(i+1)%C);
  const canopy=new T.BufferGeometry();
  canopy.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  canopy.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  canopy.setIndex(ix);canopy.computeVertexNormals();
  if(distant)return canopy;
  const trunk=new T.CylinderGeometry(.023,.039,.58,5,1,true);
  trunk.translate(0,.285,0);
  const trunkColors=[];
  for(let i=0;i<trunk.attributes.position.count;i++)trunkColors.push(.82,.49,.31);
  trunk.setAttribute('color',new T.Float32BufferAttribute(trunkColors,3));trunk.deleteAttribute('uv');
  return mergeGeometries([canopy,trunk]);
}
const broadleaf=forestGeometry(),distantCrown=forestGeometry(true);

function middleGeometry(variant){
  const hashes=[.79,.42,.53,.88,.24,.64,.31,.47,.12,.59];
  const crown=[];
  for(let i=0;i<7;i++){
    const a=i*2.399963+variant*.81;
    const r=i===0?.05:.49+hashes[(i+variant)%hashes.length]*.18;
    const shape=new T.IcosahedronGeometry(1,1);
    const pos=shape.attributes.position;
    const colors=[];
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
      const wrinkle=1+.105*sin(21*x+7*y+i)*cos(16*z-i*.9);
      pos.setXYZ(j,x*wrinkle*(i===0?.54:.49)+cos(a)*r,
        y*wrinkle*(i===0?.23:.17)+.63+(i===0?.21:.21*hashes[i]),
        z*wrinkle*(i===0?.54:.49)+sin(a)*r);
      const shade=.79+.18*y+.07*hashes[i];
      colors.push(shade,shade,shade*.95);
    }
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    shape.deleteAttribute('uv');shape.computeVertexNormals();
    crown.push(shape);
  }
  const trunk=new T.CylinderGeometry(.025,.046,.69,6,1,true).translate(0,.34,0).toNonIndexed();
  const bark=[];
  for(let i=0;i<trunk.attributes.position.count;i++)bark.push(.93,.76,.63);
  trunk.setAttribute('color',new T.Float32BufferAttribute(bark,3));trunk.deleteAttribute('uv');
  return mergeGeometries([...crown,trunk]);
}

const midAssets=[0,1,2].map(middleGeometry);
const midMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.93});
midMaterial.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 treePoint;\nvarying float foliagePart;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    treePoint=(instanceMatrix*vec4(position,1.)).xyz;
    foliagePart=step(.48,position.y);
  `);
  shader.fragmentShader='varying vec3 treePoint;\nvarying float foliagePart;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    float leaf=sin(treePoint.x*29.+treePoint.y*13.+sin(treePoint.z*17.))*cos(treePoint.z*23.5+treePoint.y*9.4);
    float outline=sin(treePoint.x*8.3+treePoint.y*14.1)*cos(treePoint.z*12.7-treePoint.y*2.8);
    diffuseColor.rgb*=1.+foliagePart*(.105*leaf+.12*outline);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.093,.062,.036)*(1.+.18*leaf),1.-foliagePart);
  `);
};
midMaterial.customProgramCacheKey=()=> 'island-intermediate-crowns';
const farMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.92});
farMaterial.onBeforeCompile=shader=>{
  shader.uniforms.useFullTrees=sharedUniform;
  shader.vertexShader='uniform float useFullTrees;\nvarying vec3 forestPoint;\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`#include <begin_vertex>
      forestPoint=(instanceMatrix*vec4(position,1.)).xyz;
      if(useFullTrees>0.5&&distance(instanceMatrix[3].xz,cameraPosition.xz)<${MID.toFixed(1)}){
        transformed.y=-10000.;
      }
    `);
  shader.fragmentShader='varying vec3 forestPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
    vec3 grit=sin(forestPoint*.87+sin(forestPoint.zxy*1.97));
    float grain=dot(grit,vec3(.049,.057,.043));
    float basis=1.-smoothstep(.19,1.15,length(fwidth(forestPoint)));
    diffuseColor.rgb*=1.+grain*basis;
  `);
};
farMaterial.customProgramCacheKey=()=> 'island-canopy-projection-v1';

function crownMatrix(tree,detail=false){
  const {wx,wy,wz,angle,rx,rz,h,s}=tree;
  matrix.position.set(wx,wy,wz);
  matrix.rotation.set(0,angle,0);
  if(detail){
    const natural=s.h*s.spread*.93;
    matrix.scale.set(rx/natural,h/(1.055*s.h),rz/natural);
  }else matrix.scale.set(rx,h,rz);
  matrix.updateMatrix();
  return matrix.matrix;
}

export function buildIslandForest({group,R,dry,ground,polar,river,choice,species,plantMesh,
  plantMaterial,rng,keepers,project,relative,seaLevel,rotation}){
  const maxX=R*1.50,maxZ=R*1.19;
  const nx=Math.ceil(2*maxX/STEP),nz=Math.ceil(2*maxZ/STEP);
  const grid=new Array(nx*nz);
  const tileKey=(x,z)=>floor(x/CELL)+','+floor(z/CELL);
  const tiles=new Map(),counts=new Map();
  const oldTrees=keepers.flatMap(({id,rows})=>{
    const {s}=species.get(id);
    return rows.map(([x,y,z,a,size])=>({x,z,y,a,id,s,h:s.h*size,rx:s.h*s.spread*size*.9,rz:s.h*s.spread*size*.9,color:1}));
  });
  function suitability(x,z,u=polar(x,z).u){
    if(dry||u>(R>500?.951:.969))return false;
    const y=ground(x,z);
    if(y<(R>500?4.1:2.38)||river(x,z))return false;
    const slope=hypot(ground(x+2.1,z)-y,ground(x,z+2.1)-y)/2.1;
    return slope<1.71+.09*sin(x*.060)*cos(z*.047);
  }
  if(!dry){
    for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
      const x=-maxX+(i+.105+.79*rng())*STEP,z=-maxZ+(j+.105+.79*rng())*STEP;
      if(!suitability(x,z)||oldTrees.some(r=>(x-r.x)**2+(z-r.z)**2<4.3**2))continue;
      // Rare openings in the canopy follow broad slope patterns.
      if(rng()<.037+.037*(.5+.5*sin(x*.041+sin(z*.017)*1.8)*cos(z*.024)))continue;
      const id=choice(x,z);
      const color=.83+.25*rng()+.082*sin(x*.023+cos(z*.019)*2.7);
      const [radius,height]=crownSpec[id],s=species.get(id).s;
      const size=.79+.42*rng(),angle=rng()*TWO_PI;
      const world=project(x,z);
      const row={x,z,wx:world.x,wy:seaLevel+ground(x,z)-.045,wz:world.z,
        a:angle,angle:angle+rotation,id,s,h:height*(.76+.40*rng()),
        rx:radius*size,rz:radius*size*(.82+.26*rng()),color};
      grid[j*nx+i]=row;
      const key=tileKey(x,z);
      if(!tiles.has(key))tiles.set(key,[]);
      tiles.get(key).push(row);
      counts.set(id,(counts.get(id)||0)+1);
    }
  }
  const tileMeshes=[];
  for(const rows of tiles.values()){
    const mesh=new T.InstancedMesh(broadleaf,farMaterial,rows.length);
    mesh.name='海岛远景阔叶林冠';
    rows.forEach((row,i)=>{
      mesh.setMatrixAt(i,crownMatrix(row));
      foliage.setHex(crownSpec[row.id][2]).multiplyScalar(row.color);
      mesh.setColorAt(i,foliage);
    });
    mesh.computeBoundingSphere();
    tileMeshes.push(mesh);
    group.add(mesh);
  }
  const details=new Map();
  const mids=[];
  const lastEye=new T.Vector3(Infinity,0,0);
  let lastX=Infinity,lastZ=Infinity,wasClose=false;
  function prepareMiddle(){
    if(mids.length)return;
    for(const geometry of midAssets){
      const mesh=new T.InstancedMesh(geometry,midMaterial,1536);
      mesh.count=0;mesh.frustumCulled=false;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      group.add(mesh);mids.push(mesh);
    }
  }
  function refresh(camera) {
    if(dry)return;
    const eye=camera.position;
    if(lastEye.distanceToSquared(eye)>18*18){
      lastEye.copy(eye);
      for(const mesh of tileMeshes){
        const distance=mesh.boundingSphere.center.distanceToSquared(eye);
        if(distance>540*540)mesh.geometry=distantCrown;
        else if(distance<490*490)mesh.geometry=broadleaf;
      }
    }
    const {x,z}=relative(eye);
    const close=camera.position.y-seaLevel-ground(x,z)<37&&abs(x)<maxX&&abs(z)<maxZ;
    sharedUniform.value=close?1:0;
    if(close===wasClose&&hypot(x-lastX,z-lastZ)<.72)return;
    lastX=x;lastZ=z;wasClose=close;
    if(close)prepareMiddle();
    for(const mesh of [...details.values(),...mids]){mesh.visible=close;mesh.count=0}
    if(!close)return;
    const i0=Math.max(0,floor((x+maxX-MID)/STEP));
    const i1=Math.min(nx-1,floor((x+maxX+MID)/STEP));
    const j0=Math.max(0,floor((z+maxZ-MID)/STEP));
    const j1=Math.min(nz-1,floor((z+maxZ+MID)/STEP));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const tree=grid[j*nx+i];
      if(!tree)continue;
      const distance=(tree.x-x)**2+(tree.z-z)**2;
      if(distance>=MID**2)continue;
      if(distance>=DETAIL**2){
        const mesh=mids[(i*43+j*137)%3];
        if(mesh.count<1536){
          mesh.setMatrixAt(mesh.count,crownMatrix(tree));
          foliage.setHex(crownSpec[tree.id][2]).multiplyScalar(tree.color);
          mesh.setColorAt(mesh.count++,foliage);
        }
        continue;
      }
      let mesh=details.get(tree.id);
      if(!mesh){
        mesh=new T.InstancedMesh(plantMesh(tree.id,true),plantMaterial,192);
        mesh.frustumCulled=false;mesh.count=0;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
        details.set(tree.id,mesh);group.add(mesh);
      }
      if(mesh.count<192)mesh.setMatrixAt(mesh.count++,crownMatrix(tree,true));
    }
    for(const mesh of details.values())if(mesh.count)mesh.instanceMatrix.needsUpdate=true;
    for(const mesh of mids)if(mesh.count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true}
  }

  // Estimate the union of projected crown outlines with evenly spaced,
  // staggered sample points. Each point contributes once even with overlap.
  const sampleStep=R>500?4.2:2.45;
  let land=0,forest=0,landCovered=0,forestCovered=0;
  function covers(r,x,z){
    const dx=x-r.x,dz=z-r.z;
    const xx=dx*cos(r.a)-dz*sin(r.a),zz=dx*sin(r.a)+dz*cos(r.a);
    return (xx/(r.rx*.97))**2+(zz/(r.rz*.97))**2<=1;
  }
  for(let z=-maxZ+sampleStep*.5,j=0;z<maxZ;z+=sampleStep,j++){
    for(let x=-maxX+sampleStep*(j%2?.29:.71);x<maxX;x+=sampleStep){
      const {u}=polar(x,z);
      if(u>1)continue;
      land++;
      const eligible=suitability(x,z,u);
      if(eligible)forest++;
      const i=floor((x+maxX)/STEP),k=floor((z+maxZ)/STEP);
      let has=false;
      for(let dz=-2;dz<=2&&!has;dz++)for(let dx=-2;dx<=2&&!has;dx++){
        const a=i+dx,b=k+dz;
        if(a<0||b<0||a>=nx||b>=nz)continue;
        const r=grid[b*nx+a];
        has=!!r&&covers(r,x,z);
      }
      if(!has&&oldTrees.length)has=oldTrees.some(r=>covers(r,x,z));
      if(has){landCovered++;if(eligible)forestCovered++}
    }
  }
  function deactivate(){
    wasClose=false;lastX=lastZ=Infinity;
    for(const mesh of [...details.values(),...mids])mesh.visible=false;
  }
  const number=[...counts.values()].reduce((a,b)=>a+b,0)+oldTrees.length;
  const hectares=forest*sampleStep**2/10000;
  return {counts,refresh,deactivate,number,hectares,landCover:landCovered/land,
    forestCover:forest?forestCovered/forest:0,density:hectares?number/hectares:0};
}
