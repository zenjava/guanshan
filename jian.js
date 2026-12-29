import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const tau=2*Math.PI;
// A double-edged jian, y=0 at the foot contact. Ridge, edge bevels, fuller,
// inset fittings and grip are real surfaces so that highlights roll around the blade.
export function forge(){
 const root=new T.Group(), batches=new Map(),ribbons=[];
 root.name='青锋 · 御剑';
 const steel=new T.MeshStandardMaterial({color:0xc4d6d8,metalness:.78,roughness:.26,envMapIntensity:1.8,side:T.DoubleSide});
 const edge=new T.MeshStandardMaterial({color:0xf4f8f6,metalness:.87,roughness:.17,envMapIntensity:2.27,side:T.DoubleSide});
 const dark=new T.MeshStandardMaterial({color:0x334950,metalness:.78,roughness:.33,envMapIntensity:1.35,side:T.DoubleSide});
 const brass=new T.MeshStandardMaterial({color:0xe5b35e,metalness:.75,roughness:.29,envMapIntensity:1.45,side:T.DoubleSide});
 const grip=new T.MeshStandardMaterial({color:0x35190e,metalness:.05,roughness:.94});
 const jade=new T.MeshPhysicalMaterial({color:0x18574a,roughness:.32,clearcoat:.42});
 const silk=new T.MeshStandardMaterial({color:0x942917,roughness:.69,side:T.DoubleSide});
 const lit=new T.MeshStandardMaterial({color:0x98fff0,emissive:0x4eecc8,emissiveIntensity:1.8,side:T.DoubleSide,roughness:.34});
 function add(mat,g,x=0,y=0,z=0){
   if(!batches.has(mat))batches.set(mat,[]);
   g.translate(x,y,z);
   const b=g.index?g.toNonIndexed():g;
   b.deleteAttribute('uv');
   if(!b.attributes.normal)b.computeVertexNormals();
   batches.get(mat).push(b);
 }
 const sections=[[-.785,.161,.042],[-.623,.157,.04],[.162,.147,.038],[.876,.129,.033],[1.39,.093,.026],[1.623,.057,.019],[1.842,.0004,.001]];
 const facets=[[0,1],[.24,.79],[.32,.9],[.82,.4],[1,.026]];
 const surface=(i,j,s,t)=>{
  const [z,r,h]=sections[i],[u,k]=facets[j];
  return V(s*u*r,-.04+t*k*h,z);
 };
 function panel(m,a,b,c,d){
  const g=new T.BufferGeometry().setFromPoints([a,b,c,a,c,d]);
  g.computeVertexNormals();add(m,g);
 }
 for(const s of [-1,1])for(const t of [-1,1]){
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<4;j++){
   const A=surface(i,j,s,t),B=surface(i,j+1,s,t);
   const C=surface(i+1,j+1,s,t),D=surface(i+1,j,s,t);
   const m=[steel,dark,steel,edge][j];
   if(s*t>0)panel(m,A,D,C,B);else panel(m,A,B,C,D);
  }
 }
 function wire(mat,points,r=.004,closed=false){
  const path=new T.CatmullRomCurve3(points,closed);
  add(mat,new T.TubeGeometry(path,Math.max(6,points.length*3),r,6,closed));
 }
 function drum(mat,z,r,R,l){
   add(mat,new T.CylinderGeometry(R,r,l,24).rotateX(Math.PI/2),0,-.038,z);
 }
 for(const side of [-1,1]){
   const points=sections.slice(0,-1).map(([z,r,h])=>V(side*.298*r,-.04+.89*h+.0015,z));
   wire(lit,points,.0034);
   const outer=[[-.94,0],[-.889,.115],[-.824,.265],[-.697,.36],[-.735,.244],[-.787,.12],[-.737,0]];
   const path=new T.Shape();path.moveTo(0,outer[0][0]);
   for(const [z,x] of outer)path.lineTo(x*side,z);
   path.closePath();
   add(brass,new T.ExtrudeGeometry(path,{depth:.047,bevelEnabled:true,bevelSize:.011,bevelThickness:.013,bevelSegments:3}).rotateX(Math.PI/2),0,-.016,0);
   wire(dark,outer.slice(0,4).map(([z,x])=>V(x*side,.004,z)),.0076);
   const scroll=[];
   for(let i=0;i<=32;i++){
    const a=i*.245,r=.047*(1-i*.023);
    scroll.push(V(side*(.108+r*Math.cos(a)),.007,-.845+r*Math.sin(a)));
   }
   wire(jade,scroll,.0062);
   for(let j=0;j<3;j++){
    const z=-.66+j*.079;
    wire(brass,[V(0,.005,z),V(.03*side,.001,z+.024),V(.082*side,-.01,z+.037),V(.116*side,-.018,z+.095)],.0031);
   }
 }
 drum(jade,-.81,.077,.072,.11);
 drum(brass,-.954,.058,.073,.047);
 drum(grip,-1.21,.049,.049,.49);
 for(let i=0;i<19;i++){
   const g=new T.TorusGeometry(.05,.0065,6,18);
   g.rotateY((i%2?1:-1)*.179);
   add(i%6===0?brass:jade,g,0,-.038,-.987-i*.025);
 }
 drum(brass,-1.46,.073,.052,.069);drum(jade,-1.514,.066,.072,.055);
 drum(brass,-1.56,.05,.073,.039);
 add(brass,new T.TorusGeometry(.034,.007,7,21).rotateX(Math.PI/2),0,-.04,-1.612);
 add(jade,new T.SphereGeometry(.044,20,12).scale(1,.41,1.25),0,.031,-.839);
 add(lit,new T.SphereGeometry(.018,14,9).scale(1,.61,1.21),0,.052,-.829);
 for(const [mat,gs] of batches){
   const merged=mergeGeometries(gs);
   const m=new T.Mesh(merged,mat);m.receiveShadow=true;m.castShadow=mat!==lit;root.add(m);
   gs.forEach(g=>g.dispose());
 }
 const fringe=17,n=16,points=new Float32Array(fringe*(n+1)*2*3),ix=[],tones=[];
 for(let i=0;i<fringe;i++){
  const c=new T.Color([0x961707,0xbb2f11,0x741006,0xd35823,0x9b1d17][i%5]);
  for(let j=0;j<=n;j++){
   for(let f=0;f<2;f++)tones.push(c.r,c.g,c.b);
   const k=(i*(n+1)+j)*2;
   if(j)ix.push(k-2,k-1,k,k,k-1,k+1);
  }
 }
 const geom=new T.BufferGeometry();
 const attr=new T.BufferAttribute(points,3).setUsage(T.DynamicDrawUsage);
 geom.setAttribute('position',attr);
 geom.setAttribute('color',new T.Float32BufferAttribute(tones,3));geom.setIndex(ix);
 silk.vertexColors=true;silk.color.setHex(0xffffff);
 const braid=new T.Mesh(geom,silk);braid.frustumCulled=false;root.add(braid);
 // The tassel hangs freely while hovering. As the rider accelerates it is
 // carried aft, with the same cross-wind that moves the canopy.
 root.userData.flutter=(time,speed,cross)=>{
   const lift=Math.min(.97,speed/10);
   for(let i=0;i<fringe;i++){
     const a=tau*i/fringe,len=.56+.094*Math.sin(i*32.66);
     let x=0,y=-.037,z=-1.646;
     for(let j=0;j<=n;j++){
       const f=j/n;
       if(j){
        const wave=time*5.61-f*4.4;
        const dx=.026*cross+.081*Math.sin(wave)+f*.073*Math.sin(wave*1.7+i*1.32);
        const dy=-1.2+1.121*lift+Math.sin(wave+1.2)*.153+Math.cos(a)*f*.066;
        const dz=-.182-lift+.15*Math.cos(wave*1.5);
        const d=len/n/Math.hypot(dx,dy,dz);
        x+=dx*d;y+=dy*d;z+=dz*d;
       }
       const h=.008*(1-.77*f*f*f),theta=a+f*3.3+Math.cos(time+2*f);
       for(let side=0;side<2;side++){
        const k=(i*(n+1)+j)*2+side,off=(side-.5)*h+.012+f*.021;
        attr.setXYZ(k,x+Math.cos(theta)*off,y+Math.sin(theta)*off*lift,z+Math.sin(theta)*off*(1-lift));
       }
     }
   }
   attr.needsUpdate=true;geom.computeVertexNormals();
   lit.emissiveIntensity=1.13+lift*1.46+.23*Math.sin(2.5*time);
 };
 root.userData.flutter(0,0,0);
 return root;
}
