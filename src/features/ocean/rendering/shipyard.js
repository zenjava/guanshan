import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Geometry is in metres, bow along +Z. Shared templates never own the
// live transforms used for pitching, deck parking or an individual sortie.
const {PI,sin,cos,abs}=Math;
const C=0x87919a,L=0xb4bcc0,D=0x505961,H=0x343d46,W=0xe1e1d7,G=0x192e37,Y=0xcaaa65;
let parent;
const mats=new Map();
function coating(c){
 const mat=new T.MeshStandardMaterial({color:c,side:T.DoubleSide,metalness:c===G?.24:.13,roughness:c===G?.21:.77});
 if(c===G){mat.color.set(0x244559);mat.emissive.set(0x0b1b22);return mat}
 mat.onBeforeCompile=shader=>{
 shader.vertexShader="varying vec3 shipP;\n"+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nshipP=position;');
 shader.fragmentShader=`varying vec3 shipP;
 float grain(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
 float patina(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);}
 `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec3 q=shipP;
 vec2 uv=abs(normalize(cross(dFdx(q),dFdy(q))).y)>.78?q.xz:vec2(q.x+q.z,q.y);
 float mottled=patina(uv*.29)*.12+patina(uv*1.9)*.085+patina(uv*15.)*.108;
 vec2 panels=uv/vec2(5.7,2.45);panels.x+=step(.5,fract(panels.y*.5))*.5;
 vec2 seams=smoothstep(vec2(.475),vec2(.5),abs(fract(panels)-.5));
 float drip=patina(uv*vec2(5.,.31));
 diffuseColor.rgb*=.755+mottled+.09*grain(floor(panels))+.092*drip-.075*max(seams.x,seams.y);
 diffuseColor.rgb*=mix(.53,1.,smoothstep(.05,3.1,q.y+drip*.36));
 if(abs(q.y-19.76)<.017){
    float tyre=abs(q.x+.166*q.z+1.2);
    diffuseColor.rgb*=1.-.39*(1.-smoothstep(.38,1.5,abs(tyre-2.8)))*(1.-smoothstep(-90.,-42.,q.z))*patina(q.xz*vec2(8.,.4));
    vec2 fastener=mod(q.xz+1.5,3.)-1.5;
    diffuseColor.rgb*=.69+.31*smoothstep(.06,.13,length(fastener));
 }
 `);
 };
 return mat;
}
function m(g,c,x=0,y=0,z=0,rx=0,ry=0,rz=0){
 if(!mats.has(c))mats.set(c,coating(c));
 let o=new T.Mesh(g,mats.get(c));parent.add(o);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=o.receiveShadow=true;return o
}
const box=(c,x,y,z,w,h,l,rx,ry,rz)=>m(new T.BoxGeometry(w,h,l),c,x,y,z,rx,ry,rz);
const pipe=(c,x,y,z,r,h,upper=r)=>m(new T.CylinderGeometry(upper,r,h,16),c,x,y,z);
function bulb(c,x,y,z,w,h,l){let o=m(new T.SphereGeometry(1,18,12),c,x,y,z);o.scale.set(w,h,l);return o}
function rod(c,a,b,r){let p=new T.Vector3(...a),q=new T.Vector3(...b),o=pipe(c,...p.clone().lerp(q,.5).toArray(),r,p.distanceTo(q));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());return o}
function plate(c,outline,y,h){
 let path=new T.Shape(outline.map(([x,z])=>new T.Vector2(x,-z)));
 return m(new T.ExtrudeGeometry(path,{depth:h,bevelEnabled:false}),c,0,y,0,-PI/2)
}
// Longitudinal stations. Each section has a keel, bilge, chine and flared sheer.
function loft(rows,c,cap=true){
 let v=rows.flat(2),ix=[],n=rows[0].length;
 for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){let a=j*n+i,b=j*n+(i+1)%n;ix.push(a-n,b-n,b,a-n,b,a)}
 if(cap)for(let i=1;i<n-1;i++){let k=(rows.length-1)*n;ix.push(0,i+1,i,k,k+i,k+i+1)}
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);if(n===8||n===11)g=g.toNonIndexed();g.computeVertexNormals();return m(g,c)
}
function hull(stations,top,beam,c=C){
 const rows=stations.map(([z,w,h=top])=>{const k=w*beam;
 return [[-k,h,z],[-k*.96,h*.73,z],[-k*.89,h*.16,z],[-k*.85,.03,z],[-k*.7,-h*.31,z],[0,-h*.47,z],[k*.7,-h*.31,z],[k*.85,.03,z],[k*.89,h*.16,z],[k*.96,h*.73,z],[k,h,z]]});
 loft(rows,c);
 for(let side of [-1,1])for(let i=1;i<rows.length;i++){
   let a=rows[i-1],b=rows[i];for(let [v,color,r] of [[0,L,.1],[2,D,.066],[3,H,Math.min(.34,top*.052)]]){
    let j=side<0?v:10-v;rod(color,a[j],b[j],r)}
 }
}
function taper(x,z,y,w,l,h,shrink,c=C){
 let ring=(w,l,y)=>[[-.38,-.5],[.38,-.5],[.5,-.39],[.5,.38],[.36,.5],[-.36,.5],[-.5,.38],[-.5,-.39]].map(([a,b])=>[x+a*w,y,z+b*l]);
 loft([ring(w,l,y),ring(w*shrink,l*shrink,y+h)],c)
}
function rail(x,z,y,l,h=.95){
 for(let j=0;j<=l;j+=1.8)box(L,x,y+h*.5,z+j,.052,h,.052);
 for(let j of [.45,1])box(L,x,y+j*h,z+l/2,.05,.05,l)
}
function bridge(x,y,z,w,l){
 taper(x,z,y,w,l,2.8,1.05,L);taper(x,z,y+2.8,w*1.056,l*1.056,1.86,1.045,G);
 taper(x,z,y+4.66,w*1.15,l*1.15,.48,1,W);
 for(let i=-.36;i<=.37;i+=.07)for(const s of [-1,1]){
   box(C,x+s*w*.541,y+3.7,z+i*l,.28,1.93,.17,0,0,-s*.14);
   box(C,x+i*w,y+3.7,z+s*l*.54,.16,1.93,.31,s*.16);
 }
}
function mast(x,y,z,h){
 taper(x,z,y,4.3,5,h*.65,.35,C);
 pipe(D,x,y+h*.76,z,.28,h*.56,.1);
 for(let i=0;i<4;i++){
   let r=y+h*(.26+i*.16),w=6-i*.92;
   box(D,x,r,z,2*w,.24,1.26);
   for(const s of [-1,1]){
    rod(C,[x,r-2,z],[x+s*w,r,z],.095);pipe(H,x+s*w,r+1.5,z,.052,3.2);
    box(L,x+s*w*.79,r+.55,z,.71,1.1,.76)
   }
 }
 box(H,x,y+h*.86,z,6,.7,.42);pipe(D,x,y+h+2,z,.055,5);
}
function stripe(x,z,x1,z1,w,y,c=W){box(c,(x+x1)/2,y,(z+z1)/2,w,.035,Math.hypot(x-x1,z-z1),0,Math.atan2(x1-x,z1-z))}
function digits(text,x,y,z,h,side=false){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const a=canvas.getContext('2d');
 a.font='bold 208px Arial';a.textAlign='center';a.fillStyle='#eeeadd';a.fillText(text,256,203);
 const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
 const o=new T.Mesh(new T.PlaneGeometry(h*2,h),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}));
 o.position.set(x,y,z);if(!side)o.rotation.x=-PI/2;else o.rotation.y=PI/2;parent.add(o)
}
function plane(x,z,y,kind=0,heading=-.26){
 let old=parent;parent=new T.Group();old.add(parent);parent.position.set(x,y,z);
 let c=kind?0x8b979e:0xb6bec4;
 loft([[-8,1],[-3,1.37],[3,1.03],[6,.74],[9.6,.03]].map(([z,r])=>Array.from({length:14},(_,j)=>[cos(j*PI/7)*r,1.6+sin(j*PI/7)*r*.79,z])),c);
 for(let s of [-1,1]){
  plate(c,[[0,4],[s*6.83,-2.46],[s*6.6,-4.3],[s*2,-4.1],[0,-6]],1.45,.24);
  plate(c,[[0,-4],[s*4.34,-7.12],[s*4.31,-8.39],[0,-8.3]],1.56,.19);
  const tail=plate(c,[[s*1.08,-4.3],[s*4.15,-7.56],[s*4.15,-8.42],[s*1.08,-7.8]],-.12,.24);
  tail.rotation.z=0;tail.rotation.order='YXZ';tail.rotation.x=-PI/2;tail.rotateY(-s*1.18);tail.position.set(s*1.15,.41,0);
  const engine=pipe(H,s*.76,1.32,-6,.63,4,.71);engine.rotation.x=PI/2;
  box(D,s*1.3,.57,-2,.2,1.15,.2);bulb(0x1a2225,s*1.3,.36,-2,.19,.36,.36);
 }
 bulb(G,0,2.34,3.8,.66,.51,1.99);box(D,0,.7,4.4,.18,1.32,.18);
 if(kind===3)for(const side of [-1,1])bulb(D,side*6.7,1.55,-3,.24,.28,1.82);
 if(kind===2){box(L,0,2.5,-1,23,.4,3.6);pipe(D,0,3,-1,.42,2);bulb(D,0,4.12,-1,3.6,.48,3.6)}
 parent.rotation.y=heading;parent=old
}
function deckFittings(){
 for(let side of [-1,1]){
  for(let j=0;j<7;j++){
   const z=-137+j*23,x=side*(side===1?33.78:z<-99?30:34.9);
   box(C,x,18.03,z,1.86,.3,21.6);rail(x+side*.81,z-10.8,18.21,21.6,.8);
   for(let k=-9;k<=9;k+=3){rod(D,[x,18,z+k],[x-side*2,15.4,z+k],.11);box(Y,x,19.03,z+k,.22,.22,.31)}
  }
  for(let k=0;k<18;k++){
   let z=-43+k*2.1;box(H,25+side*6.97,27,z,.42,1.07,.89);
   box(C,25+side*7,27.66,z,.65,.19,1.37)
  }
  for(let k=0;k<4;k++){
   let z=-34+k*6;box(C,25+side*7.05,23.5,z,.31,2.56,1.33);
   for(let h=0;h<6;h++)box(H,25+side*7.23,23+h*.25,z,.052,.11,1.1)
  }
  rail(25+side*6.31,-22,39.6,15,1.1);
  for(let z of [-23,-19,-9,-6]){
   pipe(D,25+side*6,41.2,z,.14,3.1);
   pipe(H,25+side*6,44,z,.03,4);bulb(W,25+side*6,42.8,z,.34,.37,.34)
  }
  for(let i=0;i<9;i++)box(D,25+side*3.9,41.71,-34+i,3.2,.14,.66);
  for(let z of [-43,-27,-10])rod(D,[25+side*7,33,z],[25+side*9,37,z],.064);
 }
 for(let z of [-40,-33,-29]){
    box(L,25,41.74,z,6.7,.15,.31);
    for(let x of [22.5,27.5])pipe(H,x,42,z,.78,.54);
 }
 for(let i=0;i<14;i++)box(0x252c2f,25,41.68,-34.6+i*.68,5,.07,.31);
}
function carrier(){
 deckFittings();
 hull([[-152,.73],[-134,.95],[-97,1],[-48,1],[25,1],[69,.96],[108,.81],[132,.57],[152,.22],[158,.012]],15.6,24.5);
 const deck=[[-30,-157],[30,-157],[34,-148],[34,66],[29,95],[22,153],[16,158],[-17,158],[-22,154],[-24,93],[-42,46],[-42,20],[-36,7],[-35,-83],[-30,-98]];
 plate(D,deck,17.6,1.9);plate(0x454c50,deck,19.5,.26);
 for(const s of [-1,1]){
   for(let i=0;i<10;i++){
     let z=-135+i*24,w=23.3-Math.max(0,Math.abs(z)-96)*.088;
     box(D,s*w,12,z,1.6,9,22);
     box(C,s*(w+3.2),15.8,z,8.1,3.6,22.8);
     box(L,s*(w+5.2),14.1,z,6.8,.5,22.9);
     for(let j=-3;j<=3;j++)box(H,s*(w+1.1),10.8,z+j*2.67,1,1.15,1.78);
     for(let j of [-8,0,8])rod(C,[s*(w-.2),6.6,z+j],[s*(w+6.3),14.3,z+j],.52);
     for(let j=0;j<7;j++)box(0x474e53,s*(w+7.32),15.24+j*.34,z,.16,.17,17);
   }
   for(let z of [-123,-79,-31,17,64]){
     const x=s*33.55;box(C,x,15.4,z,4,1.5,18);rail(x+s*2,z-9,16.2,18);
     for(let j=0;j<8;j++)bulb(L,x+s*1.2,16.7,z-7+j*2,.72,.72,.8)
   }
   for(let z of [-129,91]){box(C,s*29,16.3,z,9,2.4,8);pipe(C,s*31,17.1,z,3,3);bulb(W,s*31,19,z,1.6,1.95,1.6)}
 }
 for(let i=0;i<deck.length;i++){let [x,z]=deck[i],[a,b]=deck[(i+1)%deck.length];stripe(x*.982,z*.995,a*.982,b*.995,.31,19.8)}
 const line=(x,z,a,b,w,c)=>stripe(x,z,a,b,w,19.84,c);
 for(let x of [-14,8]){
   line(x,23,x,142,1.27,H);line(x,23,x,142,.26,Y);
   for(let u of [-5.7,5.7])line(x+u,26,x+u,140,.18,W);
   box(H,x,19.82,24,11,.03,4.6)
 }
 for(let off of [-12.8,12.8])line(7+off,-152,-26+off,47,.43);
 for(let i=0;i<29;i++)line(7-i*1.16,-150+i*7,6.25-i*1.16,-145+i*7,.55,Y);
 for(let i=0;i<4;i++)line(-13,-117+i*11,14,-112+i*11,.23,H);
 line(-9,-44,-30,65,1.12,H);line(-9,-44,-30,65,.26,Y);
 for(let x of [17,29,-29])for(let z=-143;z<54;z+=17){
   for(let d of [-4,4])line(x+d,z,x+d,z+13,.11,L);line(x-4,z,x+4,z,.11,L)
 }
 digits('18',-1,19.94,148,11);
 for(let i=0;i<4;i++)plane(-23,-135+i*18,19.85,i%2);
 for(let i=0;i<3;i++)plane(24,-131+i*18,19.85,i%2);
 // Five separately selectable aircraft occupy the remaining parking stands.
 taper(25,-24,19.8,14,42,9,.91);taper(25,-24,28.8,14.8,39,1,.98,L);
 bridge(25,29,-23,15,34);bridge(25,34.45,-14,14,17);
 taper(25,-30,34.1,11,14,7,.85);box(H,25,41.3,-30,8,.7,10);
 mast(25,39,-14,19);
 for(const z of [-41,-24,-6]){
   pipe(C,31,36,z,1.45,5);bulb(W,31,38.6,z,1.43,1.47,1.43);
 }
 for(let i=0;i<3;i++){box(D,31.95,24+i*1.22,-29,.32,.53,12);rail(32.54,-42,26.6+i*2,35)}
 digits('18',32.45,24,-12,5,true)
}

function escort(k,hostile){
 const supply=k===4,sweep=k===5,small=k===2;
 hull([[-80,.78],[-63,.98],[-30,1],[11,1],[45,.89],[66,.57],[83,.015]],8.8,10.6);
 plate(0x535d62,[[-8,-80],[8,-80],[10,-65],[10,31],[8,50],[4.5,68],[0,83],[-4.5,68],[-8,50],[-10,31],[-10,-65]],8.8,.15);
 for(let s of [-1,1]){
   rail(s*10.1,-64,9,94);rail(s*8.6,-79,9,15);
   for(let z=-73;z<53;z+=3.7)box(H,s*(abs(z)>56?8.8:10.12),6.8,z,.25,.61,1.42);
   for(let z=-42;z<25;z+=12){box(H,s*8.56,11.1,z,.24,1.5,6);box(L,s*8.66,12.35,z,.65,.25,7)}
 }
 taper(0,16,9,18.9,31,9,.81);bridge(0,18,20,15,15);
 taper(0,9,19,11,14,small?4:8,.72);
 mast(0,small?22:26,9,small?18:15);
 if(small){let disk=bulb(D,0,36,9,4,2.4,.66);disk.rotation.y=.72}
 for(const side of [-1,1]){
   for(const z of [13,25]){
     box(D,side*8.67,14.4,z,.25,4.2,4.24,0,0,side*.19);
     box(C,side*8.79,14.4,z,.25,3.9,3.91,0,0,side*.19);
   }
   for(let j=0;j<2;j++){rail(side*7.25,-51,17.2+j*.11,18,.88);rail(side*7.73,14,22.82,12,1)}
   for(let j=-30;j<8;j+=2.65){box(D,side*8,10,j,.6,.72,1.35);box(L,side*8,10.45,j,.68,.17,1.71)}
   for(let j=-18;j<=-2;j+=1.2)box(H,side*7.13,14.6,j,1.2,2.52,.67);
   rod(D,[side*7.4,18.2,9],[side*9,27,8],.062);
   for(let j=0;j<5;j++)rod(L,[side*(9.8-j*.93),9,38+j*6],[side*(9.8-j*.93),10,38+j*6],.04);
   rod(L,[side*9.8,10,38],[side*6.08,10,62],.053);
   rod(L,[side*6.08,10,62],[0,10,82],.054);
 }
 for(let z of [-6,-19]){
  taper(0,z,9,15,11,10,.76);taper(0,z,19,10.3,8.7,1.6,.95,H);
  for(let x of [-2.46,2.46])pipe(0x262e33,x,20.7,z,1.87,.7)
 }
 taper(0,-42,9,17.4,21,8.2,.86);box(D,0,12.5,-52.6,11,6.5,.3);
 for(let j=0;j<9;j++)box(C,0,10+j*.6,-52.78,11,.08,.1);
 for(let s of [-1,1]){
   for(let z of [-41,-15,0]){
      pipe(L,s*6,18,z,1.15,2.3);bulb(W,s*6,19.4,z,1.42,1.5,1.42)
   }
   box(C,s*7.8,15,-33,.85,1.2,8)
 }
 if(!supply&&!sweep){
  taper(0,57,9,6.6,7.1,3.4,.61,L);
  rod(D,[0,11.4,59],[0,13.1,69],.24);
  for(let i=0;i<8;i++)for(let j=0;j<7;j++)box(D,(i-3.5)*1.16,9.22,34+j*1.6,1,.35,1.34);
 }else if(supply){
   for(let i=0;i<3;i++)for(let s of [-1,1]){box(0x845342,s*2.6,11,35+i*9,4.95,4,8.4);box(Y,s*6,18,34+i*9,.5,18,.75)}
 }else{
  for(let s of [-1,1])rod(Y,[s*4,9,-72],[s*4,16,-64],.39);
 }
 let ring=m(new T.RingGeometry(6.1,6.35,64),W,0,9.04,-66,-PI/2);
 for(let s of [-1,1])box(W,s*2,9.038,-66,.48,.03,6);box(W,0,9.04,-66,4,.03,.5);
 if(supply){
   for(let z of [34,43,52]){
    box(D,0,26,z,13,.91,.7);
    for(let x of [-6,6]){rod(Y,[0,19,z],[x,26,z],.19);rod(D,[x,25,z],[x*2.4,21,z],.12);rod(C,[x,18,z],[x*2.4,21,z],.34)}
   }
 }
 if(sweep){
   for(let x of [-5,5]){rod(Y,[x,9,-65],[x,20,-79],.51);rod(Y,[x,9,-76],[x,20,-79],.51);rod(H,[x,19,-79],[x,10,-81],.13)}
   box(Y,0,20,-79,11,1.1,1.1);
   for(let i=0;i<4;i++){let reel=pipe(0x8e6041,-4+i*2.4,11,-64,2.1,2.12);reel.rotation.z=PI/2}
 }
 if(hostile){
   pipe(D,0,21,-44,.14,23);
   box(0xffffff,4,30,-44,8,5.33,.08);bulb(0xbd1536,4,30,-44,1.6,1.6,.064);
 }else if(k===1)digits('106',9.59,5,42,4.2,true);
 parent.scale.setScalar(k===5?.42:k===2?.83:k===4?1.2:1.08)
}
function sub(){
 let rows=[];for(let i=0;i<=96;i++){
  const a=i/96,r=5.85*Math.pow(Math.max(.0001,1-(a*2-1)**6),.48)*(a<.29?.15+.85*Math.sin(a/.29*1.57):1);
  rows.push(Array.from({length:52},(_,j)=>[r*cos(j*PI/26),r*sin(j*PI/26)-2.3,a*118-59]));
 }
 loft(rows,0x222931);
 taper(0,15,3,3.6,13,7.25,.87,0x262b33);
 for(let z=12;z<=19;z+=1.35)pipe(D,0,11,z,.115,z%2+2);
 for(let s of [-1,1]){
  box(H,s*4,7.5,14,6,.48,2.2);
  box(H,0,-1,-48,18,.58,6.5,0,0,s*.78);
  for(let i=-25;i<28;i+=2.5)box(0x11151a,s*4.8,.99,i,.36,.28,1.85);
 }
 for(let j=0;j<12;j++)pipe(H,0,3.5,-20+j*2,1,.1);
}
function yacht(){
 const cream=0xf1ebdd;
 hull([[-10,.84],[-8,.98],[-3,1],[2,1],[6,.85],[9,.44],[10,.01]],1.85,2.76,cream);
 plate(0xb08153,[[-2.35,-10],[2.35,-10],[2.6,-4],[2.5,3],[1.85,6],[0,9.9],[-1.85,6],[-2.5,3],[-2.6,-4]],1.85,.09);
 taper(0,0,1.92,4.6,10,1.08,.94,cream);
 taper(0,-.65,3,4.42,9.7,1.37,.79,G);taper(0,-.8,4.36,4.76,10.3,.24,.97,cream);
 taper(0,-.69,4.6,3.27,5.5,.65,.84,G);
 for(let s of [-1,1]){
  rail(s*2.53,-9,1.96,12,.68);rod(L,[s*2.53,2.64,3],[0,2.64,9.7],.037);
  rod(cream,[s*2.16,3,-4.3],[s*1.8,4.34,-2.9],.15);
  box(cream,s*1.73,2.2,-7,1,.61,3);
  for(let j=0;j<6;j++)bulb(G,s*2.62,1.24,-5+j*1.58,.13,.18,.53);
  rod(cream,[s*1.8,4.48,-3],[s*1.64,6.32,-1],.094);
 }
 box(cream,0,6.32,-1.3,3.94,.15,5);pipe(L,0,6.65,-1,.136,.7);bulb(W,0,7,-1,.47,.45,.47);
 box(cream,0,2.19,6,2.46,.44,2.6);box(0xbe8c62,0,2.18,-7,1.08,.59,1.66);
 for(let s of [-1,1]){
  for(let i=0;i<6;i++){
    const z=-4.6+i*1.6;
    rod(cream,[s*2.21,3,z],[s*1.78,4.35,z*.81-.12],.045);
    rod(L,[s*1.63,4.6,z*.54],[s*1.35,5.26,z*.48],.031)
  }
  for(let j=0;j<5;j++)rod(L,[s*(2.5-j*.49),1.94,3+j*1.3],[s*(2.5-j*.49),2.64,3+j*1.3],.023);
  box(cream,s*.83,5.27,-1.63,.59,.76,.52);box(0x9e6e42,s*.83,5.7,-1.66,.65,.32,.35);
  rod(L,[s*1.47,6.39,-2.2],[s*1.6,7.7,-2.75],.024);
  for(let i=0;i<4;i++){box(cream,s*1.87,2.5,-5.93-i*.68,.31,.34,.66);box(0xa6b9ba,s*1.57,2.59,-6.27-i*.68,.3,.4,.55,0,0,.2)}
 }
 for(let j=-11;j<=11;j++)box(0x674427,j*.204,1.942,-7.38,.011,.01,5.21);
 for(let j=-3;j<=3;j++)box(0x674427,j*.204,1.945,7.7,.011,.01,1.62);
 box(cream,0,2.52,4.77,2.74,.44,.66,.36);box(0xb5c6ce,0,2.46,6,2.48,.14,1.57);
 for(let i=0;i<4;i++)box(cream,0,.6+i*.36,-11.3+i*.4,4.6,.32,.52);
}
function merge(node){
 const sets=new Map();node.updateMatrixWorld();
 node.traverse(o=>{
  if(!o.isMesh||o.material.map)return;
  const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.deleteAttribute('uv');g.applyMatrix4(o.matrixWorld);
  if(!sets.has(o.material))sets.set(o.material,[]);sets.get(o.material).push(g)
 });
 const merged=new T.Group();for(const [mat,gs] of sets){const mesh=new T.Mesh(mergeGeometries(gs),mat);mesh.castShadow=mesh.receiveShadow=true;merged.add(mesh);gs.forEach(g=>g.dispose())}
 node.traverse(o=>{if(o.isMesh&&o.material.map){const clone=o.clone();clone.applyMatrix4(o.parent.matrixWorld);merged.add(clone)}});
 return merged
}

// Build only on first approach. Sister ships share buffers and textures.
const cache=new Map();
function instance(key,build){
 if(!cache.has(key)){
  parent=new T.Group();
  try{build();cache.set(key,merge(parent))}
  finally{parent=null}
 }
 return cache.get(key).clone();
}
export function vessel(index,hostile=false){
 return instance('ship-'+index+(hostile&&index!==3?'-enemy':''),()=>{
   if(index===0)carrier();
   else if(index===3)sub();
   else if(index===6)yacht();
   else escort(index,hostile);
 });
}
export function jetModel(device){
 const variant=[0,0,1,3,2][device];
 return instance('jet-'+variant,()=>plane(0,0,0,variant,0));
}
