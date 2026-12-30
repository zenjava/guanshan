import * as T from 'three';
import {falls,spring,springStart,springLip} from '../domain/watershed.js';
import {fallWater} from '../application/cascade.js';
import {highWater} from '../domain/highland.js';
import {tiles} from '../../graphics/surfaces.js';

export function buildFalls(scene){
  const parent=new T.Group();
  parent.name='溪源 · 叠泉';
  parent.position.set(falls.x,falls.y,falls.z);
  const H=falls.top-falls.y;
  let seed=1961;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos}=Math;
  // Continuous stratified wall. The face wraps under the lip, around the
  // plunge pool, and into the DEM so the ledges have a solid backing.
  const {abs,min,max}=Math,{smoothstep}=T.MathUtils;
  const rockGeometry=new T.IcosahedronGeometry(1,2);
  const rockPoints=rockGeometry.attributes.position;
  for(let i=0;i<rockPoints.count;i++){
    const x=rockPoints.getX(i),y=rockPoints.getY(i),z=rockPoints.getZ(i);
    const r=.95+.09*cos(9*x+4*z)*sin(7*y+z)+.035*sin(17*z-3*y);
    rockPoints.setXYZ(i,x*r,y*r,z*r);
  }
  rockGeometry.computeVertexNormals();
  const cliff=new T.InstancedMesh(rockGeometry,
    new T.MeshStandardMaterial({map:tiles.rock,normalMap:tiles['rock-n'],roughness:.83}),284);
  const item=new T.Object3D();
  let n=0;
  function rock(x,y,z,a,b,c){
    item.position.set(x,y,z);item.rotation.set((rand()-.5)*.25,rand()-.5,.26*(rand()-.5));
    item.scale.set(a,b,c);item.updateMatrix();
    cliff.setMatrixAt(n,item.matrix);
    const color=new T.Color(rand()<.26?0x7b8457:0x7a7c78).multiplyScalar(1.48+rand()*.94);
    cliff.setColorAt(n++,color);
  }
  function crest(z){
    return H+.06+smoothstep(abs(z),3.8,25)*(4.3+6.7*cos(.123*z)+1.9*cos(.56*z)+1.2*sin(1.83*z))
      -smoothstep(abs(z),32,56)*43;
  }
  function face(y,z){
    const f=1-y/H,outer=smoothstep(abs(z),4,21);
    const bed=y+3*sin(z*.226)+1.86*sin(z*.49+y*.092);
    const ledge=1.42*sin(.56*bed+.3*cos(.33*y))+cos(1.48*bed)+.34*sin(4.14*bed)+.38*cos(5.2*z+y*.44);
    const ribs=3.4*sin(z*.374+y*.073)+2.7*cos(1.05*z+.127*y)+1.17*sin(z*2.03);
    const detail=ledge+.11*sin(y*12+z*.79)*cos(z*8)+1.43*sin(y*.64+z*.37)+ribs;
    return -2.66+f*3.05+outer*(4.1+f*10.2+detail)+.43*sin(z*1.34+y*.19)
       +.36*sin(y*.57+z*1.1)-smoothstep(abs(z),31,57)*54;
  }
  const pos=[],uv=[],ix=[],colors=[];
  const rockColor=new T.Color(),moss=new T.Color(.51,.86,.44);
  for(let i=0;i<=133;i++)for(let j=0;j<=224;j++){
    const z=j/224*114-57,top=crest(z),u=Math.min(1,i/124);
    const y=-4+(top+4)*u-Math.max(0,i-126)**1.5*.73;
    const x=face(y,z)-Math.max(0,i-124)*1.83;
    const k=pos.length/3;
    pos.push(x,y,z);
    uv.push((z*.082-.031*x+.193*cos(y*.118+z*.13)),(y-.38*x)*.068+.146*sin(z*.28+y*.065));
    if(i&&j)ix.push(k-226,k-1,k,k-226,k,k-225);
    const green=smoothstep(cos(z*.43+y*.23)*.61+sin(z*.92-y*.19)+.59*sin(z*1.16+y*1.18)
      +.81*cos(z*.17+y*.09),.45,1.93);
    const dry=smoothstep(abs(z),2.9,12);
    rockColor.setRGB(.79,.94,1.11).lerp(moss,green*dry)
      .multiplyScalar(.68+.58*dry+.12*sin(y*.57-z*.45)+.38*smoothstep(u,.72,1)+.23*cos(.18*z+.13*y));
    colors.push(rockColor.r,rockColor.g,rockColor.b);
  }
  const rockFace=new T.BufferGeometry();
  rockFace.setIndex(ix);
  for(const [key,values,dim] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
    rockFace.setAttribute(key,new T.Float32BufferAttribute(values,dim));
  rockFace.computeVertexNormals();
  const wall=new T.Mesh(rockFace,new T.MeshStandardMaterial({
    vertexColors:true,map:tiles.rock,normalMap:tiles['rock-n'],normalScale:new T.Vector2(.87,.87),
    side:T.DoubleSide,roughness:.81
  }));
  wall.material.onBeforeCompile=shader=>{
    shader.uniforms.lichen={value:tiles.moss};
    shader.fragmentShader='uniform sampler2D lichen;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 st=mat2(.752,.659,-.659,.752)*vMapUv;
      vec3 vein=texture2D(map,st*.279).rgb;
      vec3 stain=texture2D(lichen,st*.196).rgb;
      diffuseColor.rgb*=.58+vein*1.24+stain.g*.61;
      diffuseColor.rgb=mix(diffuseColor.rgb,stain*vec3(.62,.82,.53),smoothstep(.34,.66,stain.g+vein.g*.39)*.59);`);
  };
  wall.name='泉壁 · 岩层';wall.receiveShadow=true;parent.add(wall);
  const leaf=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshLambertMaterial({
    map:tiles['plant-shoots'],alphaTest:.33,side:T.DoubleSide}),1920);
  let l=0;
  for(let i=0;i<277;i++){
    const z=(rand()<.5?1:-1)*(4.64+rand()*30.9);
    const y=i<74?crest(z)-.29:.32+rand()*(crest(z)-.58),x=face(y,z);
    const size=.55+rand()**2*1.51;
    if(i%5===0)rock(x-.48,y,z,1.24+size*.46,.33+size*.26,.94+size*.52);
    for(let j=0;j<6;j++){
      item.position.set(x+rand()*.56,y+size*(.17+rand()*.31),z+(rand()-.5)*size);
      item.rotation.set(rand()*.89,1.58+(rand()-.5)*1.71,(rand()-.5)*2);
      item.scale.set(size,size*(.77+rand()*.39),1);item.updateMatrix();
      leaf.setMatrixAt(l,item.matrix);leaf.setColorAt(l++,new T.Color(.27+rand()*.45,.37+rand()*.48,.2+rand()*.42));
    }
  }
  leaf.count=l;leaf.name='泉壁 · 林下灌木';parent.add(leaf);
  for(let i=0;i<94;i++){
    const s=rand()<.5?1:-1,r=.25+rand()**2*1.28;
    rock(1+rand()*12,r*.035,(5.8+3.4*rand())*s,r,r*(.29+rand()*.42),r*1.22);
  }
  cliff.receiveShadow=true;cliff.name='泉壁 · 湿岩';parent.add(cliff);
  fallWater(parent,rand);
  // Use the wet-rock instancer already present on the cliff. Larger stones
  // surround the spring and straddle the transition at the head of the fall.
  for(let i=0;i<104;i++){
    const x=springStart+(springLip-springStart)*(Math.floor(i/2)+rand())/52;
    const {w,y,z}=spring(x),sign=i%2?1:-1,cluster=.5+.5*sin(x*1.27+sign*1.51);
    const r=.18+rand()**2*(.48+.96*cluster)+(x>falls.x-7?.5:0);
    const offset=rand()**2*1.15+.54*cluster-.45;
    const side=max(w+offset,1.52+r*1.14);
    rock(x-falls.x,y-falls.y-.17+max(0,offset)*.3,z-falls.z+sign*side,
      r*1.34,r*(.42+rand()*.57),r*.97);
    if(cluster>.58&&offset>.07&&l+5<=leaf.instanceMatrix.count){
      for(let j=0;j<5;j++){
        const h=.47+rand()*.89;
        item.position.set(x-falls.x+(rand()-.5)*1.4,y-falls.y+offset*.46+h*.27,
          z-falls.z+sign*(side+rand()*.83));
        item.rotation.set(rand()*.47,rand()*Math.PI,(rand()-.5)*1.35);
        item.scale.set(h,h*1.21,1);item.updateMatrix();
        leaf.setMatrixAt(l,item.matrix);leaf.setColorAt(l++,new T.Color(.43,.68,.37));
      }
    }
  }
  // The old spring used to end here. The fourth cascade now feeds it
  // directly, so the same outcrops follow the two banks of the junction.
  for(let i=0;i<21;i++){
    const sign=i%2?1:-1;
    const x=springStart-12.3+Math.floor(i/2)*1.31+.39*cos(i*2.32);
    const s=x<springStart?highWater(x):spring(x);
    const r=.56+rand()**2*1.39,side=s.w+r*.76+.24*sin(i*1.55);
    rock(x-falls.x,s.y-falls.y-.15,s.z-falls.z+sign*side,
      r*1.42,r*(.62+rand()*.63),r*1.17);
  }
  leaf.count=l;cliff.count=n;scene.add(parent);
}
