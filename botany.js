import * as T from 'three';
import {protectRideView} from './rides-view.js';
import {skinShader} from './leaf-skin.js';
import {scene,V,pi,tau} from './model.js';
import {tiles} from './surfaces.js';
import {air,gustGLSL,wetnessGLSL} from './weather.js';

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
 const isTwig=type==='twig', blade=type==='blade', fruit=(type==='fruit'||type==='persimmon');
 const motion=`
   vec3 originalTree=transformed;
   #ifdef USE_INSTANCING
     vec3 treeOrigin=instanceMatrix[3].xyz;
     originalTree=(instanceMatrix*vec4(transformed,1.)).xyz;
     vec3 drive=treeOrigin;
   #else
     vec3 drive=originalTree;
   #endif
   float depth=clamp((drive.y-groundY)/plantH,0.,1.18);
   float rise=pow(depth,1.42);
   float stemWeight=(.0076*plantH+.026)*rise;
   float tipFlex=${blade?'smoothstep(.0,1.,position.y)':fruit?'.13':'.0'};
   float flexSize=clamp(plantH*.28,.26,1.);
   vec3 sway=flutter(drive,stemWeight,tipFlex*.016*flexSize);
   ${blade?'sway.y+=.005*tipFlex*flexSize*uWind*sin(3.94*uWindClock+dot(drive,vec3(3.5,1.41,2.86)));':''}
   #ifdef USE_INSTANCING
     mat3 matTree=mat3(instanceMatrix);
     vec3 lengths2=vec3(dot(matTree[0],matTree[0]),dot(matTree[1],matTree[1]),dot(matTree[2],matTree[2]));
     transformed+=transpose(matTree)*sway/max(lengths2,vec3(.0000001));
   #else
     transformed+=sway;
   #endif
 `;
 shader.vertexShader=gustGLSL+'\nuniform float groundY,plantH;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+motion);
 if(blade||type==='persimmon')skinShader(shader,blade);
 if(isTwig&&shader.fragmentShader.includes('#include <roughnessmap_fragment>')){
   shader.vertexShader='varying vec3 vWoody;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWoody=position;');
   shader.fragmentShader=wetnessGLSL+'varying vec3 vWoody;uniform float groundY,uWet;\n'+shader.fragmentShader
     .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
       float film=surfaceWater(vWoody,uWet);
       float base=1.-smoothstep(.04,.84,vWoody.y-groundY);
       diffuseColor.rgb*=mix(vec3(1.),vec3(.56,.68,.51),base)*(1.-.28*film);
       roughnessFactor=max(.46,roughnessFactor-.38*film);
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
      wind(shader,root,h,kind==='persimmon'&&material===depth?'fruit':kind);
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
     positions.push(width*(1+.034*Math.sin(j*3.82+k*2.36)),t,.112*Math.sin(t*pi)-.14*t*t-.105*edge*w+ripple+.063*width*Math.sin(t*4.7));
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
const fruitModel=new T.SphereGeometry(1,22,15);
{
 const p=fruitModel.attributes.position;
 for(let j=0;j<p.count;j++){
  const x=p.getX(j),y=p.getY(j),z=p.getZ(j);
  const bulge=(1-.032*Math.cos(4*Math.atan2(x,z))*(1-y*y))*(1+.105*y);
  p.setXYZ(j,x*bulge,y*.86-.166*Math.exp(-16*(1-y))+.071*Math.exp(-17*(1+y)),z*bulge);
 }
 fruitModel.computeVertexNormals();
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
function fruit(records,p,scale){
 const color=choose([0xff8f16,0xce5618,0xed6830,0xf25820,0xe94919,0xed4e28,0xcf4a24]);
 const r=scale*between(.031,.043);
 let q=p.clone().add(V(0,-r*.831,0));
 records.push([new T.Matrix4().makeRotationX(between(-.29,.28)).scale(V(r,r,r)).setPosition(q),shade(color,between(.79,1.18))]);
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
 for(const crown of crowns){
   const {m,bounds,length,levels}=crown;
   const pixels=camera.isOrthographicCamera?scale*length:
      scale*length/Math.max(.05,bounds.distanceToPoint(camera.position));
   let k=crown.level;
   if(k===2&&pixels>2.75)k=1;
   if(k===1&&pixels>6.25)k=0;
   if(k===0&&pixels<5.25)k=1;
   if(k===1&&pixels<2.25)k=2;
   if(k!==crown.level){crown.level=k;m.geometry=levels[k]}
 }
}
function canopy(species,records,root,h){
 if(!records.length)return;
 const m=new T.MeshStandardMaterial({map:tiles['sapling-leaves'],normalMap:tiles['sapling-leaves-n'],
   normalScale:new T.Vector2(.624,.624),vertexColors:true,roughness:species==='osmanthus'?.468:.501,
   side:T.DoubleSide,color:new T.Color(6.8,6.12,7.42)});
 m.name=({osmanthus:'木犀 · 对生叶',persimmon:'柿树 · 互生叶',tieguanyin:'铁观音 · 茶梢',camellia:'山茶 · 叶簇'})[species];
 const g=lamina(species),mesh=add(g,m,root,h,'blade',records);
 const n=g.attributes.position.count/3-1;
 const levels=[g,spanBlade(g,[0,Math.round(n/3),Math.round(2*n/3),n]),spanBlade(g,[0,Math.round(n/2),n])];
 mesh.computeBoundingSphere();
 let length=0;
 for(const [mat] of records)length=Math.max(length,mat.getMaxScaleOnAxis());
 const bounds=mesh.boundingSphere.clone();bounds.radius+=.78;
 crowns.push({m:mesh,levels,level:0,bounds,length});
 return mesh;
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
        fruit(fruitlets,end,1.084);
        for(let u=0;u<4;u++)sepals.push([basis(end,polar(u*pi/2,.7,-.17),up,.03,.039,.024),shade(0x71673b,.93)]);
     }
     if(gui&&j%3===1&&random()<.273){
        for(let m=0;m<4;m++){
         const A=m*1.57+.053,fl=p.clone().add(polar(A,.013,between(.004,.021)));
         flowers.push([new T.Matrix4().makeScale(.0058,.0059,.0066).setPosition(fl),shade(0xf3cf70,between(.74,1.19))]);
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
 emit(bark,y,H);
 const blades=canopy(species,leaves,y,H);
 const m=new T.MeshStandardMaterial({roughness:.57,color:0xf5f4ea});m.name='柿实';
 add(fruitModel,m,y,H,'persimmon',fruitlets);
 if(sepals.length)canopy('persimmon',sepals,y,H);
 const bloom=new T.MeshStandardMaterial({roughness:.83,color:0xfffbf0});bloom.name='叶腋桂花';
 add(new T.IcosahedronGeometry(1,0),bloom,y,H,'fruit',flowers,false);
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
 grow('osmanthus',14.236,4.061,-5.092,6.975);
 grow('persimmon',3.764,4.379,-13.062,5.681);
 grow('camellia',-15.842,.0,7.147,1.874);
 grow('camellia',15.664,ground(15.664,6.9),6.901,2.311);
 grow('camellia',16.495,ground(16.495,8.11),8.11,1.736);
 teaHedge();
}

