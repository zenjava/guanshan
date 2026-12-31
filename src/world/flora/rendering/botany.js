import {vegetationDamage} from '../application/vegetation-damage.js';
import {fallMeshes} from './plant-fall.js';
import {staticInstances} from '../../../engine/rendering/static-instances.js';
import {recordPlant,specimen} from '../../../features/gallery/domain/catalogue.js';
import * as T from 'three';
import {protectRideView} from '../../../features/rides/rendering/rides-view.js';
import {skinShader} from './leaf-skin.js';
import {leafRelief} from './plant-optics.js';
import {foliage,plantWindGLSL,plantSurfaceGLSL} from '../domain/plant-response.js';
import {scene,V,pi,tau} from '../../graphics/model.js';
import {tiles} from '../../graphics/surfaces.js';
import {air,gustGLSL,wetnessGLSL} from '../../weather/application/weather.js';

// Local photographic references: 林婕, 东南网 2020-12-11 (figs. 6, 14) and
// 南安观山村挖掘古厝生态资源, 闽南网 2013-11-04. Positions are not survey data.
const up=V(0,1,0), right=V(1,0,0);
let seed=3198132;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const between=(a,b)=>a+random()*(b-a);
const choose=a=>a[Math.floor(random()*a.length)];
const polar=(a,len,h)=>V(Math.cos(a)*len,h,Math.sin(a)*len);
const shade=(hex,k)=>new T.Color(hex).multiplyScalar(k);
const palettes={
 osmanthus:[0x32642c,0x334e29,0x395d27,0x436438,0x365732,0x445d2d,0x4c692e,0x52692d],
 persimmon:[0x546e23,0x587823,0x5e782b,0x617b2e,0x73923a,0x658136,0x7f8335,0x45612a],
 camellia:[0x335329,0x375c25,0x2a4c29,0x3f652b,0x496d2d],
 tieguanyin:[0x546829,0x336021,0x557229,0x597e22,0x628538,0x527f31],
};
// Tree-local wind contract. Each parent and child shares a continuous displacement field.
// Leaf pivots are held to the stems. Only the free ends get high-frequency flutter.
function wind(shader,root,height,type){
 Object.assign(shader.uniforms,air,{groundY:{value:root},plantH:{value:height}});
 const isTwig=type==='twig', blade=type==='blade', bloom=type==='bloom';
 // The displaced point is the attachment. The blossom's centre and the
 // persimmon's centre of mass have quite different lever arms from it.
 const anchor=bloom?'-instanceMatrix[1].xyz':type==='persimmon'?'+.694*instanceMatrix[1].xyz':'';
 const motion=`
   vec3 originalTree=transformed;
   #ifdef USE_INSTANCING
     vec3 treeOrigin=instanceMatrix[3].xyz;
     originalTree=(instanceMatrix*vec4(transformed,1.)).xyz;
     vec3 drive=treeOrigin${anchor};
   #else
     vec3 drive=originalTree;
   #endif
   float depth=clamp((drive.y-groundY)/plantH,0.,1.18);
   float rise=pow(depth,1.42);
   float stemWeight=(.0076*plantH+.026)*rise;
   float tipFlex=${blade?'smoothstep(.0,1.,position.y)':bloom?'.033*smoothstep(-1.,0.,position.y)':'.0'};
   float flexSize=clamp(plantH*.28,.26,1.);
   ${blade?'flexSize*=clamp(length(instanceMatrix[1].xyz)*6.1,.21,1.);':''}
   vec3 sway=flutter(drive,stemWeight,tipFlex*.016*flexSize);
   ${blade?'sway.y+=.005*tipFlex*flexSize*uWind*sin(3.94*uWindClock+dot(drive,vec3(3.5,1.41,2.86)));':''}
   sway=plantBend(sway,1.,uWet,0.);
   #ifdef USE_INSTANCING
     mat3 matTree=mat3(instanceMatrix);
     vec3 lengths2=vec3(dot(matTree[0],matTree[0]),dot(matTree[1],matTree[1]),dot(matTree[2],matTree[2]));
     transformed+=transpose(matTree)*sway/max(lengths2,vec3(.0000001));
   #else
     transformed+=sway;
   #endif
 `;
 shader.vertexShader=gustGLSL+plantWindGLSL+'\nuniform float groundY,plantH,uWet;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+motion);
 if((blade||type==='calyx'||type==='persimmon')&&shader.fragmentShader.includes('#include <roughnessmap_fragment>'))
   skinShader(shader,type!=='persimmon');
 if(bloom&&shader.fragmentShader.includes('#include <roughnessmap_fragment>')){
   shader.vertexShader='varying vec3 vPetal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPetal=(instanceMatrix*vec4(position,1.)).xyz;');
   shader.fragmentShader=wetnessGLSL+plantSurfaceGLSL+'varying vec3 vPetal; uniform float uWet,uSunPower; uniform vec3 uLight;\n'+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
       float petalFilm=plantFilm(surfaceWater(vPetal,uWet),${foliage.flower.retain});
       roughnessFactor=plantRoughness(roughnessFactor,petalFilm,${foliage.flower.wetRoughness});
       diffuseColor.rgb*=1.-.083*petalFilm;
     `)
     .replace('#include <aomap_fragment>',`#include <aomap_fragment>
       float sunshine=cloudTransmission(vPetal);
       vec3 solar=(viewMatrix*vec4(uLight,0.)).xyz;
       float thinEdge=smoothstep(.22,.7,diffuseColor.g);
       reflectedLight.directDiffuse+=diffuseColor.rgb*thinEdge*plantTranslucence(normal,solar,uSunPower,${foliage.flower.scatter}*2.8);
       reflectedLight.directDiffuse*=sunshine;
       reflectedLight.directSpecular*=sunshine;
     `);
 }
 if(isTwig&&shader.fragmentShader.includes('#include <roughnessmap_fragment>')){
   shader.vertexShader='varying vec3 vWoody;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWoody=position;');
   shader.fragmentShader=wetnessGLSL+plantSurfaceGLSL+'varying vec3 vWoody;uniform float groundY,uWet;\n'+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
       float film=plantFilm(surfaceWater(vWoody,uWet),${foliage.bark.retain});
       float base=1.-smoothstep(.04,.84,vWoody.y-groundY);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.68,.51),base)*(1.-.28*film);
       roughnessFactor=plantRoughness(roughnessFactor,film,${foliage.bark.wetRoughness});
     `)
     .replace('#include <aomap_fragment>', `#include <aomap_fragment>
       float filteredSun=cloudTransmission(vWoody);
       reflectedLight.directDiffuse*=filteredSun;
       reflectedLight.directSpecular*=filteredSun;
     `);
 }
}
function add(g,m,root,h,kind,records,doCast=true){
 if(records&&!records.length)return;
 const mesh=records?new T.InstancedMesh(g,m,records.length):new T.Mesh(g,m);
 if(records){
   for(let i=0;i<records.length;i++){
      const [matrix,col]=records[i];mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,col);
   }
   mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
 }
 mesh.name=m.name;
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide});
 for(const material of [m,depth]){
    material.onBeforeCompile=shader=>{
      wind(shader,root,h,kind);
      if(material===m)protectRideView(shader);
    };
    material.customProgramCacheKey=()=>kind+(material===m?'_plant':'_depth');
 }
 mesh.customDepthMaterial=depth;mesh.castShadow=doCast;mesh.receiveShadow=true;
 mesh.matrixAutoUpdate=false;scene.add(mesh);return mesh;
}
function basis(p,dir,n,w,h,d){
 const axis=dir.clone().normalize();
 let width=axis.clone().cross(n);
 if(width.lengthSq()<.00001)width=axis.clone().cross(right);
 width.normalize();
 return new T.Matrix4().makeBasis(width.clone().multiplyScalar(w),axis.clone().multiplyScalar(h),
    width.cross(axis).normalize().multiplyScalar(d)).setPosition(p);
}

const leavesModel={};
function lamina(species){
 if(leavesModel[species])return leavesModel[species];
 if(species==='calyx')return leavesModel.calyx=calyxBlade(false);
 const koi=species==='persimmon',young=species==='tieguanyin';
 const g=new T.BufferGeometry(),positions=[],uv=[],indices=[],col=[];
 const N=young?8:koi?11:9;
 // A broad folded, elliptic leaf for persimmon, a narrower leathery blade for osmanthus.
 for(let j=0;j<=N;j++){
   const t=j/N;
   const w=Math.max(.012,(.5*Math.sin(t*pi)**(koi?.63:.85))*(koi?(.892+.275*t):1));
   for(let k=-1;k<=1;k++){
     const edge=k===0?0:1;
     const width=w*k;
     const ripple=(young?.069:.044)*edge*Math.sin(j*2.47+k*1.13)*w;
     const arch=.112*Math.sin(t*pi)-.14*t*t;
     positions.push(width*(1+.034*Math.sin(j*3.82+k*2.36)),t,arch-.105*edge*w+ripple+.063*width*Math.sin(t*4.7));
     // Sample inside the silvery midrib and lateral veins of the scanned leaf.
     const q=t*6,j0=Math.min(5,Math.floor(q)),interpolate=a=>T.MathUtils.lerp(a[j0],a[j0+1],q-j0);
     const mid=interpolate([281,264,256,257,267,275,279]),range=interpolate([6,52,72,77,65,42,5]);
     uv.push((mid+range*k)/1024,1.-(363-321*t)/1024);
     const c=(.77+.28*t)* (k===0?1.088:.882);
     col.push(c,c,c*(.913+.15*t));
     if(j&&k>-1){
      let p=j*3+k+1;
      indices.push(p-4,p-3,p,p-4,p,p-1);
     }
   }
 }
 for(let [name,values,size] of [['position',positions,3],['uv',uv,2],['color',col,3]])g.setAttribute(name,new T.Float32BufferAttribute(values,size));
 g.setIndex(indices);g.computeVertexNormals();leavesModel[species]=g;return g;
}
// The four persistent sepals overlap at the stem, ride the shoulders, then
// turn back at the tips. Coarse and close strips share the exact same form.
function calyxBlade(close){
 const rows=close?18:9,cols=close?8:2,stride=cols+1;
 const positions=[],uv=[],colors=[],indices=[];
 const middle=[281,264,256,257,267,275,279],width=[6,52,72,77,65,42,5];
 for(let j=0;j<=rows;j++){
   const t=j/rows,arc=Math.sin(pi*t);
   const span=.504*arc**.59+.106*(1.-t)**3+.016*t;
   const profile=.17*arc-.394*t*t-.032*t**4+.156*t**12;
   const m=t*6,b=Math.min(5,Math.floor(m));
   const sample=values=>T.MathUtils.lerp(values[b],values[b+1],m-b);
   for(let i=0;i<=cols;i++){
     const u=2*i/cols-1,roll=u*u;
     const edge=Math.sin(11.6*t+u*1.4)*.036*roll;
     const x=u*span*(1.+.055*u*Math.cos(5.97*t));
     const rib=.023*Math.exp(-19*u*u);
     const z=profile+arc*(rib-.134*roll+edge)+.055*x*Math.sin(5.41*t);
     positions.push(x,t-.056*roll*t**4,z);
     uv.push((sample(middle)+sample(width)*u)/1024,1.-(363.-321.*t)/1024);
     const age=.686+.456*t+.11*arc-.147*roll;
     colors.push(age*(.886+.258*t),age*(1.058-.132*t),age*(.846+.158*t));
     if(i&&j){
       const k=j*stride+i;
       indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
     }
   }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.setIndex(indices);
 g.computeVertexNormals();
 return g;
}
function fruitShape(sides,rows){
 const fruitModel=new T.SphereGeometry(1,sides,rows);
 const p=fruitModel.attributes.position;
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
  const a=Math.atan2(x,z),flute=Math.cos(4*a+.17*y),waist=1.-y*y;
  const bulge=(1-.021*flute*waist+.009*Math.sin(3*a-.32)*waist)*(1+.119*y+.029*y*y);
  const ends=.865*y-.171*Math.exp(-16*(1-y))+.078*Math.exp(-19*(1+y));
  p.setXYZ(j,x*bulge,ends-.027*flute*waist*y,z*bulge);
 }
 fruitModel.computeVertexNormals();
 // SphereGeometry duplicates the longitudinal seam. On a waxy fruit this
 // otherwise leaves a vertical break in the moving specular reflection.
 const n=fruitModel.attributes.normal;
 for(let j=0;j<=rows;j++){
   if(j===0||j===rows){
     for(let i=0;i<=sides;i++)n.setXYZ(j*(sides+1)+i,0,j===0?1:-1,0);
   }else{
     const l=j*(sides+1),r=l+sides;
     const N=V().fromBufferAttribute(n,l).add(V().fromBufferAttribute(n,r)).normalize();
     n.setXYZ(l,N.x,N.y,N.z);n.setXYZ(r,N.x,N.y,N.z);
   }
 }
 return fruitModel;
}
const batch=()=>({p:[],uv:[],c:[],i:[]});
function tube(g,path,radii,col,sides=6){
 // Transport the frame down the curved branch to keep the bark continuous.
 let start=g.p.length/3,dist=0,across;
 const phase=random()*tau;
 for(let j=0;j<path.length;j++){
    const p=path[j],r=radii[j];
    if(j)dist+=path[j-1].distanceTo(p);
    const d=path[Math.min(j+1,path.length-1)].clone().sub(path[Math.max(j-1,0)]).normalize();
    if(!across)across=d.clone().cross(Math.abs(d.x)>.81?up:right).normalize();
    else across.addScaledVector(d,-d.dot(across)).normalize();
    const other=d.clone().cross(across);
    for(let i=0;i<=sides;i++){
      const a=tau*i/sides;
      const R=r*(1+Math.sin(phase+3*a+j*.17)*.073+.049*Math.cos(5*a-phase));
      const q=p.clone().addScaledVector(across,R*Math.cos(a)).addScaledVector(other,R*Math.sin(a));
      g.p.push(q.x,q.y,q.z);
      g.uv.push(phase/tau+(i/sides)*Math.max(.09,radii[0]*5.1),dist*.79+.96*Math.sin(phase));
      g.c.push(col.r,col.g,col.b);
      if(j&&i){
        const k=start+(sides+1)*j+i;
        g.i.push(k-sides-2,k-sides-1,k,k-sides-2,k,k-1);
      }
    }
 }
}
function shoot(g,a,b,r,R,col,segments=3,bend=.012,nsides=5){
 const pts=[a],radii=[r];
 const n=b.clone().sub(a);
 const l=n.length();
 const deflect=polar(random()*tau,l*between(.04,.125),bend*l);
 for(let k=1;k<=segments;k++){
   let t=k/segments;
   const p=a.clone().lerp(b,t).addScaledVector(deflect,Math.sin(t*pi));
   pts.push(p);radii.push((r-R)*(1-t)**1.151+R);
 }
 tube(g,pts,radii,col,nsides);return pts;
}
function fruit(records,sepals,p,scale){
 const color=choose([0xff8f16,0xce5618,0xed6830,0xf25820,0xe94919,0xed4e28,0xcf4a24]);
 const r=scale*between(.031,.043);
 const rot=new T.Matrix4().makeRotationX(between(-.29,.28));
 const stem=up.clone().applyMatrix4(rot);
 const q=p.clone().addScaledVector(stem,-r*.694);
 records.push([rot.clone().scale(V(r,r,r)).setPosition(q),shade(color,between(.79,1.18))]);
 for(let i=0;i<4;i++){
   const a=i*pi/2+.062*Math.sin(q.x*13+q.z*7+i*2.1);
   const d=polar(a,1,0).applyMatrix4(rot);
   const phase=Math.cos(i*5.2+p.y);
   sepals.push([basis(p,d,stem,r*(1.17+.087*phase),r*(1.118+.049*phase),r),
     shade(phase<-.48?0x8c7234:0x7e843a,.943+.114*phase)]);
 }
}

// The attached petals are only a few millimetres long. In the portrait
// batch keep the vascular fan in petal space so it follows each curl.
function corollaSurface(shader){
 shader.vertexShader='attribute vec3 corolla; varying vec4 vCorolla;\n'+shader.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
     vCorolla=vec4(corolla,fract(dot(instanceMatrix[3].xyz,vec3(35.31,54.78,97.52))));
   `);
 shader.fragmentShader='varying vec4 vCorolla;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
     float flowerRelief=0.;
     if(vCorolla.z>.5&&vCorolla.z<1.5){
       float v=vCorolla.y,u=vCorolla.x,k=vCorolla.w;
       float track=u+.068*sin(v*5.6+u*2.4+k*5.)*v;
       float vein=track*(3.81-.68*v)+.12*sin(track*5.+7.*v);
       float width=max(.012,fwidth(vein));
       float ribs=(1.-smoothstep(.016,.057+width,abs(fract(vein+.5)-.5)))
                 *(1.-smoothstep(.028,.32,width));
       float flute=sin(16.*track+v*1.55)*.62+.38*sin(30.*u+4.*v+3.8*k);
       float root=exp(-4.6*v);
       float paper=smoothstep(.04,.34,v)*(1.-smoothstep(.74,1.,v));
       diffuseColor.rgb*=vec3(1.02,.94+.066*k,.91+.14*k)*
                         (1.+.041*flute-vec3(.048,.088,.128)*ribs*paper);
       diffuseColor.rgb*=1.-root*vec3(.22,.37,.49);
       roughnessFactor=clamp(.55+.057*flute+.074*ribs,.48,.73);
       flowerRelief=(.000005*flute+.000004*ribs)*paper;
     }else if(vCorolla.z>1.5){
       vec2 grain=vCorolla.xy*vec2(8.,11.);
       float dust=sin(grain.x*3.+vCorolla.w)*cos(grain.y*3.1+grain.x);
       dust*=1.-smoothstep(.16,.63,max(fwidth(grain.x),fwidth(grain.y)));
       diffuseColor.rgb*=1.+vec3(.09,.21,.14)*dust;
       roughnessFactor=.81;
       flowerRelief=.000006*dust;
     }
   `);
 leafRelief(shader,'flowerRelief');
}

// An actual corolla at each axil, not a camera-facing atlas. A floret has
// four cupped lobes, a short tubular throat and two anthers. Local y=-1 is
// its stalk root, y=0 the throat. The matrix orients each cluster outwards.
function osmanthusFloret(fine,macro=false){
 const pos=[],colors=[],ix=[],corolla=[];
 function point(x,y,z,r,g,b,u=0,v=0,part=0){
   colors.push(r,g,b);
   if(macro)corolla.push(u,v,part);
   return pos.push(x,y,z)/3-1;
 }
 function ring(x0,y0,r0,x1,y1,r1,n,shade0,shade1){
   const start=pos.length/3;
   for(let i=0;i<n;i++){
     const a=tau*i/n,c=Math.cos(a),s=Math.sin(a);
     point(x0+r0*c,y0,r0*s,...shade0);
     point(x1+r1*c,y1,r1*s,...shade1);
     const l=start+2*i,r=start+2*((i+1)%n);
      ix.push(l,l+1,r);
      if(r1>0)ix.push(r,l+1,r+1);
   }
 }
 // Continuous rings share normals at the pedicel, filaments and anthers.
 function organ(rows,sides,part=0){
   const start=pos.length/3;
   for(let j=0;j<rows.length;j++){
     const [x,y,z,rx,rz,tint]=rows[j];
     for(let k=0;k<sides;k++){
       const a=tau*k/sides,c=Math.cos(a),s=Math.sin(a);
       const i=point(x+rx*c,y,z+rz*s,...tint,c,j/(rows.length-1),part);
       if(j){
         const next=k+1<sides?i+1:start+j*sides;
         ix.push(i-sides,i,next-sides,next-sides,i,next);
       }
     }
   }
 }
 const stem=[.232,.491,.19],base=[.644,.452,.114],throat=[1.03,.66,.212];
 if(macro){
   const neck=[.433,.528,.176],honey=[.863,.473,.097],cream=[1.19,1.14,.936];
   organ([
     [0,-1,0,.067,.067,stem],[.023,-.71,-.021,.062,.064,stem],
     [.044,-.44,-.019,.064,.068,neck],[.018,-.236,-.008,.075,.079,neck],
     [0,-.163,0,.102,.101,base],[0,-.108,0,.134,.133,honey],
     [0,-.055,0,.152,.15,throat],[0,.014,0,.214,.213,cream],
     [0,.011,0,.139,.137,throat],[0,-.021,0,.098,.097,honey],
     [0,-.031,0,.001,.001,base]
   ],12);
   for(let i=0;i<4;i++){
     // Four green teeth cradle the short, fused tube below the lobes.
     const a=(i+.46)*pi*.5,c=Math.cos(a),s=Math.sin(a);
     for(let j=0;j<=4;j++){
       const t=j/4,r=.079+.145*t,w=.012+.091*Math.sin(pi*(.1+.9*t));
       for(let k=-1;k<=1;k++){
         const d=r-.029*k*k;
         const v=point(d*c-w*k*s,-.211+.157*t+.008*t*Math.cos(a),d*s+w*k*c,
           .258+.352*t,.415+.17*t,.093+.115*t);
         if(j&&k>-1)ix.push(v-4,v-3,v,v-4,v,v-1);
       }
     }
   }
   const gold=[1.11,.548,.067],pollen=[1.21,.826,.261],shade=[.739,.356,.033];
   for(const sign of [-1,1]){
     const x=.109*sign,y=.133+sign*.012,z=.029*sign;
     organ([
       [.046*sign,-.012,0,.035,.038,honey],
       [.074*sign,.035,.009*sign,.029,.029,cream],
       [.093*sign,.082,.02*sign,.022,.024,cream],
       [x,y,z,.023,.022,pollen]
     ],7);
     for(const lobe of [-1,1]){
       const dz=z+lobe*.037;
       organ([
         [x-.013*sign,y-.031,dz,.009,.008,shade],
         [x-.009*sign,y-.022,dz,.044,.032,gold],
         [x,y,dz,.058,.043,gold],
         [x+.009*sign,y+.022,dz,.052,.039,pollen],
         [x+.023*sign,y+.034,dz,.029,.026,pollen],
         [x+.026*sign,y+.038,dz,.001,.001,cream]
       ],8,2);
     }
   }
   organ([
     [0,-.021,0,.054,.048,neck],[.003,.011,0,.042,.041,base],
     [0,.051,0,.014,.012,throat],[.002,.059,0,.023,.026,pollen],
     [.002,.065,0,.002,.001,cream]
   ],7);
 }else if(fine){
   ring(0,-1,.059,0,-.134,.103,5,stem,base);
   ring(0,-.134,.103,0,.007,.199,7,base,throat);
   ring(0,.007,.199,0,-.016,0,7,throat,base);
   for(const sign of [-1,1]){
     const x=.109*sign,y=.133+sign*.012;
     ring(.042*sign,-.014,.035,x,y,.026,4,base,[1.2,.937,.54]);
     ring(x,y-.032,.025,x,y,.076,5,base,[1.11,.589,.116]);
     ring(x,y,.076,x,y+.038,0,5,[1.11,.589,.116],[1.31,.934,.477]);
   }
 }else{
   // Two crossed ribbons where a stalk is narrower than a pixel.
   for(const [x,z] of [[.069,0],[0,.069]]){
     const first=point(x,-1,z,...stem);
     point(-x,-1,-z,...stem);point(x,.017,z,...base);point(-x,.017,-z,...base);
     ix.push(first,first+1,first+2,first+2,first+1,first+3);
   }
 }
 for(let petal=0;petal<4;petal++){
   const a=petal*pi*.5+.046*Math.sin(3.8*petal+.2);
   const c=Math.cos(a),s=Math.sin(a),start=pos.length/3;
   const edge=(r,w,h,k,u=0,t=0)=>{
     const distance=r*(1+.074*Math.cos(4*petal+.5));
     return point(c*distance-s*w,h+.036*Math.cos(4.8*petal+.5)*r,s*distance+c*w,
       .91+.29*k,.48+.72*k,.18+1.38*k,u,t,1);
   };
   if(fine){
     const rows=macro?12:4,cols=macro?8:3;
     for(let j=0;j<=rows;j++){
       const t=.5-.5*Math.cos(pi*j/rows);
       const span=.111*(1.-t)**2+.362*Math.sin(2.746*t)**.69;
       for(let i=0;i<=cols;i++){
         const q=i*2/cols-1,fold=Math.sin(4.9*petal+3.81*t+q*.49);
         const h=.004+.171*t-.115*t*t+.033*t*q*q+.026*t*q*fold
             +.014*t*t*Math.sin(2.5*q+petal)+.0045*t*Math.sin(8.5*q+a);
         const r=.118+.887*t-(.035*t+.108*t**4)*q*q+.014*fold*t;
         edge(r,span*q*(1.+.068*q*fold),h,.111+.87*Math.sqrt(t)+.042*q*q,q,t);
         if(i&&j){
           const k=start+j*(cols+1)+i;
           ix.push(k-cols-2,k-cols-1,k-1,k-cols-1,k,k-1);
         }
       }
     }
   }else{
     edge(0,0,.003,0);edge(.48,-.37,.092,.62);edge(.81,-.29,.106,.85);
     edge(.989,0,.085,1);edge(.81,.29,.126,.9);edge(.48,.37,.106,.58);
     for(let j=1;j<=4;j++)ix.push(start,start+j+1,start+j);
   }
 }
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 shape.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 if(macro)shape.setAttribute('corolla',new T.Float32BufferAttribute(corolla,3));
 shape.setIndex(ix);shape.computeVertexNormals();return shape;
}
const partLODs=[];
function closeBatch(mesh,geometry,name){
 const close=mesh.clone();
 close.geometry=geometry;
 close.name=name;
 close.customDepthMaterial=mesh.customDepthMaterial;
 close.visible=false;close.count=0;
 scene.add(close);
 return close;
}
function flowerSprays(records,y,h){
 if(!records.length)return;
 const m=new T.MeshStandardMaterial({roughness:.72,vertexColors:true,side:T.DoubleSide});
 m.name='木犀 · 叶腋四裂花冠';
 const far=add(osmanthusFloret(false),m,y,h,'bloom',records,false);
 far.computeBoundingSphere();far.boundingSphere.radius+=.72;
 const near=closeBatch(far,osmanthusFloret(true),'木犀 · 卷瓣与双蕊');
 const macro=closeBatch(far,osmanthusFloret(true,true),'木犀 · 瓣脉与双囊花药');
 macro.material=m.clone();
 macro.material.onBeforeCompile=shader=>{
   m.onBeforeCompile(shader);
   corollaSurface(shader);
 };
 macro.material.customProgramCacheKey=()=>'bloom_portrait';
 partitionParts(records,4,[far,near,macro]);
}
// Move all four florets of one axil or all four sepals of one fruit together.
function partitionParts(records,groupSize,meshes,fruitCentres){
 // Swap only a changing cluster
 // with the end of its old batch, so a single threshold crossing does not
 // require copying the whole tree's matrices and colours again.
 const far=meshes[0],count=records.length/groupSize;
 const focus=V(),nearby=new Uint8Array(count),slots=new Uint16Array(count);
 const bins=meshes.map(mesh=>{
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   mesh.instanceColor.setUsage(T.DynamicDrawUsage);
   return {mesh,ids:new Uint16Array(count),first:Infinity,end:0};
 });
 for(let i=0;i<count;i++)slots[i]=bins[0].ids[i]=i;
 function place(bin,index,id){
   const start=index*groupSize;
   bin.ids[index]=id;slots[id]=index;
   for(let j=0;j<groupSize;j++){
     const item=records[id*groupSize+j];
     bin.mesh.setMatrixAt(start+j,item[0]);bin.mesh.setColorAt(start+j,item[1]);
   }
   bin.first=Math.min(bin.first,start);
   bin.end=Math.max(bin.end,start+groupSize);
 }
 function changed(attribute,first,end){
   const stride=attribute.itemSize,range=attribute.updateRanges[0];
   // A culled tree may still have a pending transfer from a previous view.
   if(range){
     const lo=Math.min(first*stride,range.start);
     range.count=Math.max(end*stride,range.start+range.count)-lo;range.start=lo;
   }else attribute.addUpdateRange(first*stride,(end-first)*stride);
   attribute.needsUpdate=true;
 }
 let lastRadius=0,lastMacro=0;
 partLODs.push((camera,scale)=>{
   const radius=camera.isOrthographicCamera?0:fruitCentres?
     T.MathUtils.clamp(scale*.00086,.452,1.04):Math.min(1.65,scale*.00175);
   const macro=bins.length>2?Math.min(radius,.354,Math.max(.222,scale*.000186)):0;
   const eye=camera.position;
   if(radius===lastRadius&&macro===lastMacro&&focus.distanceToSquared(eye)<.000625)return;
   lastRadius=radius;lastMacro=macro;focus.copy(eye);
   const inspect=radius>0&&far.boundingSphere.distanceToPoint(eye)<radius;
   if(!inspect&&far.count===records.length)return;
   for(let i=0;i<count;i++){
     const q=(fruitCentres?fruitCentres[i]:records[i*groupSize])[0].elements;
     const d2=(q[12]-eye.x)**2+(q[13]-eye.y)**2+(q[14]-eye.z)**2;
     let next=inspect&&d2<(nearby[i]?1.21:1)*radius*radius?1:0;
     if(next&&d2<(nearby[i]===2?1.24:1)*macro*macro)next=2;
     if(next===nearby[i])continue;
     const from=bins[nearby[i]],to=bins[next];
     from.mesh.count-=groupSize;
     const last=from.mesh.count/groupSize;
     if(slots[i]!==last)place(from,slots[i],from.ids[last]);
     place(to,to.mesh.count/groupSize,i);
     to.mesh.count+=groupSize;nearby[i]=next;
   }
   for(const bin of bins){
     const mesh=bin.mesh;
     mesh.visible=mesh.count>0;
     if(bin.first===Infinity)continue;
     changed(mesh.instanceMatrix,bin.first,bin.end);
     changed(mesh.instanceColor,bin.first,bin.end);
     bin.first=Infinity;bin.end=0;
   }
 });
}
function branchMaterial(){
 const m=new T.MeshStandardMaterial({map:tiles.bark,normalMap:tiles['bark-n'],normalScale:new T.Vector2(.94,.94),color:new T.Color(.85,1.08,1.37),roughness:.903,vertexColors:true,side:T.DoubleSide});
 m.name='灰褐树皮';return m;
}
function emit(batch,root,height){
 if(!batch.p.length)return;
 const g=new T.BufferGeometry();
 for(let [name,values,size] of [['position',batch.p,3],['uv',batch.uv,2],['color',batch.c,3]])g.setAttribute(name,new T.Float32BufferAttribute(values,size));
 g.setIndex(batch.i);g.computeVertexNormals();add(g,branchMaterial(),root,height,'twig');
}
// Keep every physical leaf, texture sample and attachment. Once the fold
// projects to a fraction of a pixel, span multiple longitudinal rows with a
// single interval. The midrib remains and the same wind shader runs at all LODs.
const crowns=[];
function spanBlade(g,rows){
 const reduced=new T.BufferGeometry(),idx=[];
 for(const [name,attr] of Object.entries(g.attributes))reduced.setAttribute(name,attr);
 for(let j=0;j<rows.length-1;j++)for(let d=0;d<2;d++){
   const a=3*rows[j]+d,b=3*rows[j+1]+d;
   idx.push(a,a+1,b+1,a,b+1,b);
 }
 reduced.setIndex(idx);
 return reduced;
}
export function updateBlades(camera,height){
 const scale=height*camera.projectionMatrix.elements[5]*.5;
 for(const update of partLODs)update(camera,scale);
 for(const crown of crowns){
   const {meshes,bounds,length,levels}=crown;
   const pixels=camera.isOrthographicCamera?scale*length:
      scale*length/Math.max(.05,bounds.distanceToPoint(camera.position));
   let k=crown.level;
   if(k===2&&pixels>2.75)k=1;
   if(k===1&&pixels>6.25)k=0;
   if(k===0&&pixels<5.25)k=1;
   if(k===1&&pixels<2.25)k=2;
   if(k!==crown.level){
     crown.level=k;
     for(const mesh of meshes)mesh.geometry=levels[k];
   }
 }
}
function canopy(species,records,root,h){
 if(!records.length)return;
 const m=new T.MeshStandardMaterial({map:tiles['sapling-leaves'],normalMap:tiles['sapling-leaves-n'],
   normalScale:new T.Vector2(.624,.624),vertexColors:true,roughness:species==='osmanthus'?.468:.501,
   side:T.DoubleSide,color:new T.Color(6.8,6.12,7.42)});
 m.name=({osmanthus:'木犀 · 对生叶',persimmon:'柿树 · 互生叶',tieguanyin:'铁观音 · 茶梢',camellia:'山茶 · 叶簇'})[species];
 if(species==='calyx')m.name='柿蒂 · 反卷宿萼';
 const g=lamina(species),mesh=add(g,m,root,h,species==='calyx'?'calyx':'blade',records);
 const n=g.attributes.position.count/3-1;
 const levels=[g,spanBlade(g,[0,Math.round(n/3),Math.round(2*n/3),n]),spanBlade(g,[0,Math.round(n/2),n])];
 mesh.computeBoundingSphere();
 let length=0;
 for(const [mat] of records)length=Math.max(length,mat.getMaxScaleOnAxis());
 const bounds=mesh.boundingSphere.clone();bounds.radius+=.78;
 // The entire hedge still selects a single LOD from its original sphere.
 // Only the rigid attachment points are partitioned. Enlarge each cell for
 // wind displacement so the shadow camera never drops a moving leaf.
 let meshes=[mesh];
 if(species==='tieguanyin'){
   meshes=staticInstances(records,g,m,2);
   scene.remove(mesh);
   for(const cell of meshes){
     cell.name=mesh.name;
     cell.castShadow=mesh.castShadow;
     cell.receiveShadow=mesh.receiveShadow;
     cell.customDepthMaterial=mesh.customDepthMaterial;
     cell.computeBoundingSphere();
     cell.boundingSphere.radius+=.78;
     scene.add(cell);
   }
   mesh.dispose();
 }
 crowns.push({meshes,levels,level:0,bounds,length});
 return meshes[0];
}


function grow(species,x,y,z,H){
 const tall=species==='persimmon',gui=species==='osmanthus',shrub=!tall&&!gui;
 const root=V(x,y-.116,z),R=shrub?.054:gui?.273:.193;
 const w=shrub?H*.41:gui?H*.364:H*.429;
 const bark=batch(),leaves=[],fruitlets=[],sepals=[],flowers=[];
 const trunk=shade(tall?0x898685:gui?0xc0bbac:0x968672,1.22);
 const branches=shade(gui?0xbab295:0x918672,1.36);
 const twig=shade(gui?0x978762:0x8f805c,1.158);
 const elbow=root.clone().add(V(.045*H,.224*H,-.044*H));
 const bole=shoot(bark,root,elbow,R*1.35,.652*R,trunk,7,.09,shrub?7:14);
 if(!shrub)for(let k=0;k<7;k++){
    const A=k*.886;
    shoot(bark,bole[1],root.clone().add(polar(A,R*between(2,4.69),.074)),R*.473,R*.076,trunk,4,.019,7);
 }
 function leafyTwig(a,b,mag,layer){
  const d=b.clone().sub(a).normalize();
  const side=d.clone().cross(up).normalize();
  const rot=Math.atan2(d.z,d.x),N=shrub?5:gui?7:8;
  const hue=choose(palettes[species]);
  const flex=between(-.12,.05);
  const pts=shoot(bark,a,b,shrub?.0034:.0052,.0019,twig,2,.016,3);
  const ripe=tall&&random()<.143;
  for(let j=0;j<N;j++){
     const f=.147+.851*(j/(N-1));
     const p=f>.5?pts[1].clone().lerp(pts[2],2*f-1):pts[0].clone().lerp(pts[1],2*f);
     const phase=gui?rot+j*pi*.471+between(-.271,.21):rot+j*2.475+between(-.4,.4);
     const opposite=gui?2:1;
     let aging=tall&&random()<.05;
     for(let l=0;l<opposite;l++){
        const A=phase+l*pi;
        const L=(tall?.146:gui?.149:.113)*between(.68,1.28)*(j===N-1?.77:1)*mag;
        const dir=polar(A,.91,between(tall?-1.27:-.58,tall?.49:.75)+flex).addScaledVector(d,.314+.35*f);
        const n=up.clone().addScaledVector(side,between(-.965,.815));
        const color=shade(aging?choose([0xa8581c,0xcc8a22,0xbd5d25]):(j===N-1&&random()<.42?choose([0x7b9237,0x78a043,0x789433]):hue),
          (layer*.64+.53)*between(.74,1.32));
        const width=L*(gui?.329:tall?.587:.402)*between(.8,1.22);
        leaves.push([basis(p,dir,n,width,L,L),color]);
     }
     if(ripe&&j===5){
        let end=p.clone().add(V(.006,-.058,0));
        shoot(bark,p,end,.0039,.00286,twig,1,0,3);
        fruit(fruitlets,sepals,end,1.084);
     }
     if(gui&&j%3===1&&random()<.273){
        for(let m=0;m<4;m++){
         const A=m*pi*.5+.053+rot+1.07*j,offset=polar(A,.013,between(.004,.021));
         const fl=p.clone().add(offset),r=.00455+.00064*Math.sin(7.32*p.y+3.8*A);
         const normal=up.clone().applyAxisAngle(offset.clone().normalize(),A*1.86);
         flowers.push([basis(fl,offset,normal,r,offset.length(),r),shade(0xffda89,between(.74,1.19))]);
        }
     }
  }
 }
 // Uneven scaffold limbs. Fruit-bearing wood grows further out and sags below the crown.
 const major=shrub?5:gui?10:8;
 for(let k=0;k<major;k++){
  const phase=2.39996*k+(gui?.721:.059)+between(-.27,.27);
  const f=(k+.35)/major;
  const r=w*(.806-.47*f)*between(.76,1.05);
  const b=elbow.clone().add(polar(phase,r,H*(.131+.498*f)));
  const startAt=k<2?between(2,5):k>major-3?7:between(4,7);
  const limb=shoot(bark,bole[Math.floor(startAt)],b,R*between(.223,.419),R*.12,trunk,7,between(-.235,.235),shrub?5:9);
  for(let j=0;j<(shrub?3:gui?5:4);j++){
    let theta=phase+(j-1.5)*.88+between(-.35,.35);
    const end=b.clone().add(polar(theta,w*between(.188,.41),between(gui?-.076:.036,.193)*H));
    const fork=shoot(bark,limb[3+Math.floor(random()*4)],end,R*.138,R*.042,branches,4,.069,shrub?4:6);
    for(let n=0;n<(shrub?3:5);n++){
       const B=theta+(n-2)*.956+between(-.53,.31);
       let target=end.clone().add(polar(B,between(.141,.291)*w,between(tall?-.086:-.037,.117)*H));
       const f2=shoot(bark,fork[n%2===0?3:4],target,R*.059,R*.021,branches,3,between(-.074,.134),4);
       for(let q=0;q<(shrub?4:tall?5:7);q++){
         const angle=q*2.39+phase;
         const leafTip=target.clone().add(polar(angle,between(.15,.49)*(shrub?.57:1),between(tall?-.38:-.242,.43)*(shrub?.57:1)));
         const start=f2[q%3+1];
         leafyTwig(start,leafTip,between(.82,1.11),T.MathUtils.clamp((target.y-y)/H,.16,1.0));
       }
    }
  }
 }
 specimen(species,x,y,z,H,gui?flowers:tall?fruitlets:leaves,leaves);
 emit(bark,y,H);
 const blades=canopy(species,leaves,y,H);
 if(fruitlets.length){
   const m=new T.MeshStandardMaterial({roughness:.57,color:0xf5f4ea});
   m.name='柿实';
   const fruit=add(fruitShape(24,16),m,y,H,'persimmon',fruitlets);
   fruit.computeBoundingSphere();fruit.boundingSphere.radius+=.78;
   const calyx=canopy('calyx',sepals,y,H);
   calyx.boundingSphere.radius+=.78;
   // Use the fruit centre for both parts; no individual sepal can
   // change tier while the others are still touching the previous surface.
   const fruitClose=closeBatch(fruit,fruitShape(60,36),'柿实 · 果肩与花柱痕');
   const calyxClose=closeBatch(calyx,calyxBlade(true),'柿蒂 · 四裂反卷宿萼');
   partitionParts(fruitlets,1,[fruit,fruitClose],fruitlets);
   partitionParts(sepals,4,[calyx,calyxClose],fruitlets);
 }
 flowerSprays(flowers,y,H);
 return blades;
}

// A short, clipped row beside the field path. The shoots follow the rounded
// pruning surface. The uppermost two soft leaves, the folded bud and older
// interior foliage have different proportions and colours.
function teaHedge(){
 const stems=batch(),blades=[],root=-8.65,stools=[];
 const old=shade(0xbcab89,1.24),young=shade(0x98a35d,1.23);
 for(let k=0;k<13;k++){
   const x=-17.83+.533*k+between(-.043,.05),z=34.61+between(-.064,.057);
   const y=root+between(-.035,.026);
   const trunk=V(x,y-.036,z);
   const v=shoot(stems,trunk,trunk.clone().add(V(.03,.254,-.018)),.044,.026,old,4,.035,7);
   stools.push(v);
   const height=between(.967,1.045)+.057*Math.sin(k*.86);
   for(let j=0;j<7;j++){
     const a=2.39996*j+1.215*k,d=j<5?.29:.151;
     const bush=V(x+d*.87*Math.cos(a),y+height*.56,z+d*Math.sin(a)*1.18);
     const limb=shoot(stems,v[j%2+3],bush,.018,.0076,old,4,.023,5);
     for(let b=0;b<3;b++){
       const t=a+2.26*b+between(-.35,.41);
       const end=bush.clone().add(polar(t,.136,between(.105,.231)));
       const twig=shoot(stems,limb[b%2+3],end,.0077,.0041,old,3,.036,4);
       for(let u=0;u<4;u++){
         const phi=t+u*2.4;
         const p=end.clone().add(polar(phi,between(.092,.159),0));
         const edge=Math.abs(p.z-z)*1.55;
         const tender=random()<.31;
         p.y=y+height-.228*edge*edge+between(-.087,tender?.096:.01);
         const shoots=shoot(stems,twig[(u%2)+2],p,.0038,.0012,young,3,.013,3);
         const color=choose([0x355429,0x344d24,0x4a6d29,0x496022,0x365a29,0x3c6a2e,0x4b722c]);
         const angle=random()*tau;
         for(let h=0;h<8;h++){
           const v=(h+1)/8*2.999,i=v|0;
           const base=shoots[i].clone().lerp(shoots[i+1],v-i);
           const A=angle+h*2.647+between(-.24,.28);
           let soft=h>=6&&tender;
           const L=between(.076,.122)*(soft?.73:1.03)*(h===7?.75:1);
           const dir=polar(A,.9,soft?between(.47,1.1):between(-.55,.462)).addScaledVector(p.clone().sub(bush),.6);
           const normal=up.clone().add(polar(A+1.57,between(-.68,.71),0));
           const dye=soft?choose([0xa3b646,0x919838,0x8aaa38,0xad9147,0x849e3a]):color;
           blades.push([basis(base,dir,normal,L*between(.34,.471),L,L),shade(dye,(.515+h*.086)*between(.81,1.19))]);
         }
         if(tender){
           const bud=p.clone().sub(end);bud.y+=.25;
           blades.push([basis(p,bud,polar(t,1,.0),.0084,.043,.0072),shade(choose([0xa07754,0xbb9949,0x829238]),.97)]);
         }
       }
     }
   }
 }
 // Grow the old cut stumps and shaded, lower lateral shoots last. They
 // share the existing bark/leaf batches, but not the canopy random stream.
 recordPlant('tea',stools.length);
 const damage=vegetationDamage(scene);
 for(const [p] of stools)damage.addLow('shrub',p.x,p.y,p.z,1.12,.53);
 for(const stool of stools){
   const foot=stool[0],phase=between(0,tau);
   for(let j=0;j<4;j++){
     const a=phase+j*pi*.5+between(-.25,.25);
     const bend=foot.clone().add(polar(a,.049,.026));
     const toe=foot.clone().add(polar(a+.37,.129,-.041));
     tube(stems,[stool[2],bend,toe],[.016,.024,.0035],old,5);
   }
   const n=3+Math.floor(random()*4);
   for(let j=0;j<n;j++){
     const a=phase+2.4*j;
     const p=foot.clone().add(polar(a,between(.14,.24),between(.36,.47)));
     const tip=p.clone().add(polar(a+.39,between(.058,.177),between(.05,.171)));
     const axis=shoot(stems,stool[2+j%3],p,.011,.004,old,4,.021,5);
     const fan=shoot(stems,p,tip,.004,.0019,young,4,.057,4);
     for(let b=0;b<2;b++){
       const ray=a+(b?1:-1)*between(.62,1.25);
       const apex=p.clone().add(polar(ray,.147,between(.016,.18)));
       const side=shoot(stems,axis[3],apex,.0042,.0014,young,4,.022,4);
       for(let u=0;u<6;u++){
         const along=side[u%4+1],r=ray+u*2.38;
         const l=between(.073,.128);
         const col=shade(choose([0x233e20,0x465f29,0x425827,0x536b31]),between(.66,1.09));
         blades.push([basis(along,polar(r,1,between(-.73,.33)),up,.41*l,l,l),col]);
       }
     }
     for(let k=0;k<6;k++){
       const l=between(.087,.128),t=4*(k+1)/6,b=Math.min(3,Math.floor(t));
       const joint=fan[b].clone().lerp(fan[b+1],t-b);
       blades.push([basis(joint,polar(a+2.4*k,1,between(-.22,.72)),up,.39*l,l,l),
         shade(choose([0x34521a,0x648237,0x54712f]),.77+.033*k)]);
     }
   }
 }
 emit(stems,root,1.07);
 canopy('tieguanyin',blades,root,1.07);
}

export function villagePlants(ground){
 if(!tiles.bark)return;
 seed=3198132;
 // East and north correspond to scene axes, not measured compass coordinates.
 function planted(species,x,y,z,h){
   const start=scene.children.length;
   grow(species,x,y,z,h);
   const meshes=scene.children.slice(start);
   vegetationDamage(scene).add({x,y,z,h,pose:fallMeshes(meshes,V(x,y,z))});
 }
 planted('osmanthus',14.236,4.061,-5.092,6.975);
 planted('persimmon',3.764,4.379,-13.062,5.681);
 planted('camellia',-15.842,.0,7.147,1.874);
 planted('camellia',15.664,ground(15.664,6.9),6.901,2.311);
 planted('camellia',16.495,ground(16.495,8.11),8.11,1.736);
 teaHedge();
}

