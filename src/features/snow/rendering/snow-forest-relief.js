import * as T from 'three';
import {seedStream} from '../domain/snow-forest-layout.js';

// Carve the same block at two scales. All cut planes are sampled in stone
// space, including both copies of the UV seam. The contact hull stays fixed.
const {sin,cos,abs,min,max} = Math;
function distort(x,y,z,seed,snow) {
  const p=x+.43*z, q=z-.59*x;
  const cleft=abs(sin(5.9*p+seed+1.47*y+.53*sin(8.1*q+2.1*y)));
  const step=sin(8*q+seed-3.2*p+1.08*y);
  const wave=sin(7.42*p+seed+1.16*step)*cos(5.31*q-2.4*y);
  const crack=max(0,1-cleft*5.9);
  const low=max(0,min(1,(y+.6)*1.8));
  const edge=snow?max(0,min(1, 1.75*(x*x+z*z))):1;
  const side=low*(snow ? edge*(.069*step+.094*wave) :
    .041*step+.038*wave-.046*crack+.029*sin(16*y-5.7*p+.81*step));
  const h=snow ? edge*(.099*wave-.056*step-.103*max(0,-sin(3*q+seed)))+.014*step :
    .092*wave+.052*step-.027*crack+.025*sin(12.7*q+2.1*p+3.18*y);
  return [x*(1+side),y+h*low,z*(1+side),snow?1:1-.27*crack+.072*wave];
}

// Keep shared midpoints and the exact barycentric parent position and normal.
// The last few metres of each switch flatten back into the parent mesh.
function split(g, passes) {
  const p=Array.from(g.attributes.position.array), tint=Array.from(g.attributes.color.array);
  const normal=Array.from(g.attributes.normal.array), uv=Array.from(g.attributes.uv.array);
  let index=Array.from(g.index.array);
  for(let step=0;step<passes;step++) {
    const edges=new Map(), next=[], count=p.length/3;
    function middle(a,b){
      const key=min(a,b)*count+max(a,b);
      let i=edges.get(key);
      if(i!=null)return i;
      i=p.length/3;edges.set(key,i);
      for(const values of [p,tint,normal,uv]){
        const n=values===uv?2:3;
        for(let k=0;k<n;k++) values.push(.5*(values[n*a+k]+values[n*b+k]));
      }
      return i;
    }
    for(let i=0;i<index.length;i+=3){
      const a=index[i], b=index[i+1], c=index[i+2];
      const ab=middle(a,b),bc=middle(b,c),ca=middle(c,a);
      next.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca);
    }
    index=next;
  }
  const fine=new T.BufferGeometry();
  fine.setIndex(index);
  for(const [name,values,n] of [['parentPos',p,3],['parentNorm',normal,3],['color',tint,3],['uv',uv,2]])
    fine.setAttribute(name,new T.Float32BufferAttribute(values,n));
  return {fine,p};
}

export function fractureStone(g,seed,snow=false) {
  const {position, color}=g.attributes;
  for(let i=0;i<position.count;i++){
    const [x,y,z,l]=distort(position.getX(i),position.getY(i),position.getZ(i),seed,snow);
    position.setXYZ(i,x,y,z);
    color.setXYZ(i,l*color.getX(i),l*color.getY(i),l*color.getZ(i));
  }
  g.computeVertexNormals();
  const {fine,p}=split(g,2);
  for(let i=0;i<p.length;i+=3) {
    const x=p[i],y=p[i+1],z=p[i+2];
    if(y<-.55)continue;
    const a=sin(11.6*x-14.1*z+.8*y+seed);
    const b=cos(13.7*z+5.2*x-3*y+.7*a);
    const ridge=abs(sin(27.7*y+8*x+seed+1.32*b));
    const cut=max(0,1-4*abs(sin(23*x+16*z-1.65*y+seed+1.2*a)));
    const teeth=sin(56*x+28*z-16*y)*sin(46*z+53*y+seed);
    const wave=a*b+.49*sin(16*y-18*x+29*z+seed);
    const rim=min(1,1.76*(x*x+z*z));
    const size=snow?.031*rim*wave+.004*teeth:.024*wave+.019*(ridge-.58)-.023*cut+.009*teeth;
    p[i]+=x*size;
    p[i+2]+=z*size;
    p[i+1]+=snow?.022*wave*(.18+.82*rim)+.0027*teeth:.009*wave+.009*teeth-.011*cut;
  }
  fine.setAttribute('position',new T.Float32BufferAttribute(p,3));
  fine.computeVertexNormals();
  return fine;
}

function morphSource(shader) {
  shader.vertexShader=`
    attribute vec3 parentPos,parentNorm;
    float rockDetail(){
      vec3 centre=instanceMatrix[3].xyz+.45*instanceMatrix[1].xyz;
      float r=min(58.,18.+7.*length(instanceMatrix[0].xyz));
      return 1.-smoothstep(.56*r,r,distance(cameraPosition,centre));
    }
  `+shader.vertexShader.replace('#include <beginnormal_vertex>',
    '#include <beginnormal_vertex>\nobjectNormal=mix(parentNorm,objectNormal,rockDetail());')
    .replace('#include <begin_vertex>',
    '#include <begin_vertex>\ntransformed=mix(parentPos,transformed,rockDetail());');
}
export function stoneDepth(){
  const mat=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  mat.customProgramCacheKey=()=>'ridge-relief-depth';
  mat.onBeforeCompile=morphSource;
  return mat;
}

// Metre-scale mineral texture projected on all three axes. Tilted layers,
// rime on ledges and fracture streaks continue over UV cuts and around lips.
export function stoneFinish(tiles,fine=false,snow=false) {
  const mat=new T.MeshStandardMaterial({name:snow?'风积雪檐':'岩层 · 冻融剥蚀',vertexColors:true,
    roughness:snow?.89:.97,envMapIntensity:snow?.4:.28});
  if(!tiles.rock||!tiles['rock-n'])return mat;
  mat.customProgramCacheKey=()=>'ridge-relief-'+fine+'-'+snow;
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{veinSource:{value:tiles.rock},fractureSource:{value:tiles['rock-n']},
      grainSource:{value:tiles['granite-n']||tiles['rock-n']}});
    if(fine)morphSource(shader);
    const io='varying vec3 vOutcrop, vBedNormal;\n';
    shader.vertexShader=io+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      #ifdef USE_INSTANCING
        vOutcrop=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        vOutcrop=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
      vBedNormal=inverseTransformDirection(transformedNormal,viewMatrix);
    `);
    shader.fragmentShader=io+`
      uniform sampler2D veinSource,fractureSource,grainSource;
      vec3 stoneProject(sampler2D src,vec3 p,vec3 w){
        return texture2D(src,p.zy).rgb*w.x+texture2D(src,p.xz).rgb*w.y+texture2D(src,p.xy).rgb*w.z;
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 fn=normalize(vBedNormal);
      vec3 w=fn*fn; w*=w; w/=max(.001,dot(w,vec3(1.)));
      vec3 domain=vOutcrop;
      float bed=dot(domain,vec3(.193,1.,-.147));
      vec3 coord=vec3(domain.x+.061*domain.z,bed,domain.z-.043*domain.x);
      vec3 grain=stoneProject(grainSource,coord*2.7,w)*2.-1.;
      ${snow?`
        float coat=1.;
        vec3 small=stoneProject(fractureSource,coord*.417,w)-.5;
        diffuseColor.rgb*=.981+.057*grain.g+.041*small.g;
        vec2 rough=.073*small.xy+.058*grain.xy;
      `:`
        vec3 macro=stoneProject(veinSource,coord*vec3(.21,.315,.21),w);
        vec3 small=stoneProject(fractureSource,coord*vec3(.21,.315,.21),w)*2.-1.;
        vec3 shale=stoneProject(veinSource,coord.zxy*vec3(.62,.59,.83),w.zxy);
        float luma=dot(macro,vec3(.25,.58,.17));
        float fault=dot(shale,vec3(.25,.65,.1));
        vec3 mineral=mix(vec3(luma),macro,.34);
        float fold=bed*15.8+2.9*sin(.83*domain.x+domain.z)+3.2*small.r+7.6*fault;
        float quartz=smoothstep(.82,1.,cos(fold))*.26*smoothstep(.075,.32,fault);
        float coat=smoothstep(.58,.92,fn.y+.54*small.g+.33*grain.g+.45*(fault-luma)-.082);
        diffuseColor.rgb*=min(vec3(.35),(.026+.89*min(.21,fault))*vec3(.89,.84,.79)+.53*mineral);
        diffuseColor.rgb*=.82+.21*grain.r+.085*sin(fold*.69)+quartz;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.56,.665,.797),.91*coat);
        vec2 rough=(small.xy*.68+grain.xy*.31)*(1.-.86*coat);
      `}
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 offsetN=vec3(0.,rough.y,rough.x)*w.x+vec3(rough.x,0.,rough.y)*w.y+vec3(rough.xy,0.)*w.z;
      normal=normalize(normal+mat3(viewMatrix)*(offsetN-fn*dot(fn,offsetN)));
    `);
  };
  return mat;
}

// Chips partly buried in the snow. Store only transforms for visited sites,
// not a second set of full size boulders or additional course obstacles.
export function makeScree(route, batch, material, count){
  const geometry=new T.IcosahedronGeometry(1,0);
  const pos=geometry.attributes.position;
  const tints=[];
  for(let j=0;j<pos.count;j++){
    const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
    pos.setXYZ(j,x+.21*y, y*(.81+.19*sin(42*x))+.08*z, z+.16*x-.1*y);
    const k=.68+.39*y;
    tints.push(k,1.15*k,1.32*k);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  geometry.computeVertexNormals();
  const fragments=batch('冰碛 · 碎屑',count*16,[[geometry,material]]);
  const euler=new T.Euler();
  return site=>{
    if(site.width<1.55)return;
    if(!site.scree){
      const rnd=seedStream(Math.round(731*site.x-951*site.z));
      const chips=site.scree=[];
      const n=6+Math.floor(11*rnd()),az=6.28*rnd();
      for(let i=0;i<n;i++){
        const a=az+6.28*(i%3)/3+(rnd()-.5)*1.26;
        const r=site.width*(.82+.56*rnd())+.06;
        const x=site.x+r*cos(a),z=site.z+r*sin(a);
        const y=route.height(x,z);
        const size=.058+.38*rnd()**2;
        const transform=new T.Matrix4().makeRotationFromEuler(euler.set((rnd()-.5)*.74,az+rnd()*2,(rnd()-.5)*.45));
        transform.scale(new T.Vector3(size,size*(.29+.31*rnd()),size*(.39+.38*rnd())));
        transform.setPosition(x,y-size*.13,z);
        chips.push(transform);
      }
    }
    for(const transform of site.scree)fragments.add(transform,site.shade);
  };
}
