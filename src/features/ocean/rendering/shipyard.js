import {flightDeck} from '../../../world/ocean/domain/berths.js';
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
 float aa=smoothstep(.008,.32,length(fwidth(uv)));mottled=mix(mottled,.157,aa);
 vec2 panels=uv/vec2(5.7,2.45);panels.x+=step(.5,fract(panels.y*.5))*.5;
 vec2 seams=smoothstep(vec2(.475),vec2(.5),abs(fract(panels)-.5));
 float drip=patina(uv*vec2(5.,.31));
 diffuseColor.rgb*=.755+mottled+.09*grain(floor(panels))+.092*drip-.075*max(seams.x,seams.y)*(1.-aa);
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
 for(const row of rows){
 const nose=Math.max(0,row[0][2]/stations.at(-1)[0]-.55)/.45;
 for(const v of row)v[2]-=nose*nose*(top-v[1])*.46;
 }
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
function stripe(x,z,x1,z1,w,y,c=W){box(c,(x+x1)/2,y,(z+z1)/2,w,.008,Math.hypot(x-x1,z-z1),0,Math.atan2(x1-x,z1-z))}
function digits(text,x,y,z,h,side=false){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=256;const a=canvas.getContext('2d');
 a.font='bold 208px Arial';a.textAlign='center';a.fillStyle='#eeeadd';a.lineWidth=9;a.strokeStyle='#363d44';a.strokeText?.(text,256,203);a.fillText(text,256,203);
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
  for(let j=0;j<6;j++){
   const z=-110+j*23,x=side*(side===1?39.78:z<-110?20:34.9)-5.3;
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
 const orig=parent;const island=new T.Group();orig.add(island);parent=island;deckFittings();parent=orig;
 hull([[-152,.73],[-134,.95],[-97,1],[-48,1],[25,1],[69,.96],[108,.81],[132,.57],[152,.22],[158,.012]],15.6,24.5);
 const deck=flightDeck;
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
 const line=(x,z,a,b,w,c)=>stripe(x,z,a,b,w,19.793,c);
 for(let x of [-8,7]){
   stripe(x,23,x,142,1.27,19.777,H);line(x,23,x,142,.26,Y);
   for(let u of [-5.7,5.7])line(x+u,26,x+u,140,.18,W);
   box(H,x,19.775,24,11,.013,4.6)
 }
 for(let sign of [-1,1]){
   const dx=sign*11;
   line(8+dx,-155,-27+dx,69,.38,W);
   line(8+dx*1.045,-155,-27+dx*1.045,69,.27,0xb04c3c);
   for(let j=0;j<43;j++)line(8+dx*.91-.8*j,-155+j*5.12,7.6+dx*.91-.8*j,-152.4+j*5.12,.28,W);
 }
 for(let i=0;i<32;i++)line(7.6-i*1.09,-152+i*7,6.82-i*1.09,-147+i*7,.51,Y);
 for(let i=0;i<4;i++)line(-13,-117+i*11,15,-112.9+i*11,.155,H);
 line(-9,-44,-26,64,1.12,H);line(-9,-44,-26,64,.26,Y);
 for(const z of [-81,25]){
   box(0x535b5d,31.64,19.763,z,15.52,.01,20.1);
   for(const a of [-1,1]){line(24,z+a*10,39.2,z+a*10,.24,Y);line(31.6+a*7.6,z-10,31.6+a*7.6,z+10,.24,Y)}
   for(let j=0;j<11;j++)line(24.4+j*1.36,z-9.6,25+j*1.36,z-9.1,.14,Y)
 }
 for(let x of [17,-26])for(let z=-143;z<54;z+=17){
   for(let d of [-4,4])line(x+d,z,x+d,z+13,.11,L);line(x-4,z,x+4,z,.11,L)
 }
 digits('18',-1,19.81,148,11);
 for(let i=0;i<4;i++)plane(-22,-121+i*17,19.85,i%2);
 for(let i=0;i<3;i++)plane(24,-134+i*17,19.85,i%2);
 // Five separately selectable aircraft occupy the remaining parking stands.
 parent=island;taper(25,-24,19.8,14,42,9,.91);taper(25,-24,28.8,14.8,39,1,.98,L);
 bridge(25,29,-23,15,34);bridge(25,34.45,-14,14,17);
 taper(25,-30,34.1,11,14,7,.85);box(H,25,41.3,-30,8,.7,10);
 mast(25,39,-14,19);
 for(const z of [-41,-24,-6]){
   pipe(C,31,36,z,1.45,5);bulb(W,31,38.6,z,1.43,1.47,1.43);
 }
 for(let i=0;i<3;i++){box(D,31.95,24+i*1.22,-29,.32,.53,12);rail(32.54,-42,26.6+i*2,35)}
 digits('18',32.45,24,-12,5,true);parent=orig;island.position.set(5.3,0,-5.4)
}

const A=0xa2acb0,E=0x687581,O=0xc4552c,B=0x212629;
const sides=[-1,1];
function plating(rows,h,width){
 hull(rows,h-.13,width,A);
 const edge=rows.map(([z,b])=>[width*b,z]);
 plate(0x525f65,[...edge,...edge.slice().reverse().map(([x,z])=>[-x,z])],h-.13,.13);
 for(const s of sides){
  for(let i=1;i<edge.length;i++){
   const [a,z]=edge[i-1],[b,t]=edge[i],n=Math.ceil((t-z)/2);
   for(const k of [.48,.91])rod(L,[s*a,h+k,z],[s*b,h+k,t],.033);
   for(let j=0;j<n;j++)pipe(C,s*(a+(b-a)*j/n),h+.445,z+(t-z)*j/n,.038,.91);
   const rake=u=>Math.pow(Math.max(0,u/rows.at(-1)[0]-.55)/.45,2)*(h-.16)*.46;
   rod(0x76352c,[s*a*.85,.04,z-rake(z)],[s*b*.85,.04,t-rake(t)],.165);
   stripe(s*a*.92,z,s*b*.92,t,.09,h+.015,L)
  }
  for(let [b,z] of edge.slice(1,-1))for(let i=0;i<2;i++)pipe(H,s*b*.84,h+.27,z+i*.55,.145,.55);
 }
}
function hullMark(n,x,y,z,h,angle){
 for(const s of sides){digits(n,s*x,y,z,h,true);const d=parent.children.at(-1);d.rotation.order='YXZ';d.rotation.y=s*(PI/2-angle);d.rotation.x=.13}
}
function pad(z,h,r){
 m(new T.RingGeometry(r-.16,r,96),W,0,h+.04,z,-PI/2);
 for(const s of sides){stripe(s*r*.25,z-r*.42,s*r*.25,z+r*.42,.25,h+.04);stripe(s*r*1.12,z-r*1.27,s*r*1.12,z+r*1.27,.13,h+.04)}
 stripe(-r*.25,z,r*.25,z,.24,h+.04);stripe(0,z+r,0,z+r*1.7,.14,h+.04,Y)
}
function garage(z,y,w,h){
 box(B,0,y+h/2,z,w,h,.23);
 for(let i=0;i<15;i++)box(E,0,y+(i+.5)*h/15,z-.15,w*.96,h/17,.08);
 for(const s of sides){box(L,s*w*.5,y+h/2,z-.12,.17,h,.29);box(O,s*(w*.5+.35),y+1.22,z-.17,.23,.8,.19)}
}
function stack(z,y,w,l,h){
 taper(0,z,y,w,l,h,.76,A);taper(0,z,y+h,w*.78,l*.78,1.04,.94,H);
 for(const s of sides){
 for(let j=0;j<9;j++)box(D,s*(.49-j*.01)*w,y+h*(.08+.056*j),z,.19,.19,l*.6,0,0,s*.14);
 for(const a of [-1,1])pipe(B,s*w*.153,y+h+1.08,z+a*l*.138,w*.112,.34)
 }
}
function rig(x,y,z,h){
 pipe(D,x,y+h*.5,z,.17,h,.056);
 for(let i=0;i<3;i++){
  const w=(3.3-i*.93),t=y+h*(.14+i*.3);
  box(E,x,t,z,2*w,.13,.44);
  for(let s of sides){rod(A,[x,t-1,z],[x+s*w,t,z],.052);pipe(D,x+s*w,t+.86,z,.033,1.72)}
 }
}
function launch(s,x,y,z){
 box(H,s*x,y,z,.3,3.3,8);
 bulb(0xc15c30,s*(x+.35),y-.45,z,.86,.72,3.41);bulb(L,s*(x+.35),y+.12,z,.72,.46,1.9);
 for(const a of [-1,1]){rod(C,[s*(x+.5),y-1.8,z+a*2],[s*(x+1.34),y+1.64,z+a*2],.1);box(D,s*(x+1.15),y-.48,z+a*1.75,.18,1.08,.17)}
}
function turret(z,y,r){
 pipe(D,0,y+.24,z,r,.48);taper(0,z,y+.46,r*1.85,r*2.16,r*.94,.61,L);
 rod(H,[0,y+r*.68,z],[0,y+r*1.27,z+4*r],.066*r);rod(A,[0,y+r*.68,z],[0,y+r,z+r*2.19],.127*r)
}
function cells(z,y,n,m){
 for(let i=0;i<n;i++)for(let j=0;j<m;j++){
 let x=(i-(n-1)/2)*1.16,t=z+j*1.32;
 box(D,x,y+.09,t,1.09,.18,1.24);box(C,x,y+.185,t,.96,.025,1.08)
 }}
function globe(x,y,z,r){pipe(C,x,y+.6*r,z,r*.72,r*1.2);bulb(W,x,y+1.69*r,z,r,1.07*r,r)}
function yanan(enemy){
 const h=7.35;
 plating([[-89,.78],[-79,.91],[-58,.98],[-35,1],[3,1],[36,.97],[55,.839],[72,.54],[83,.228],[89,.008]],h,10.55);
 pad(-73,h,6.6);taper(0,-45,h,19.7,26,8.15,.92,A);
 for(let s of sides){
  box(E,s*4.15,h+3.34,-57.42,7.95,6.9,.36);
  for(let i=0;i<12;i++)box(C,s*4.15,h+.54*i+.4,-57.68,7.54,.45,.11);
  rail(s*8.3,-54,15.55,19);launch(s,8.7,10.14,-27);
  globe(s*7,15.53,-40,1.13);box(C,s*8.55,12,-13,1.2,6.4,26);
  for(let j=0;j<9;j++)box(E,s*9.19,12.36+j*.26,-11,.21,.12,14.3);
  for(let j=0;j<3;j++){box(L,s*(5.06-j*.56),26.5+j*2.3,12,.24,.13,6.1-j*.95);box(E,s*4.57,24.12,12,.44,1.47,3.8)}
  box(E,s*8.18,17.82,24,1.36,.32,11.28);
  for(let z of [7,17,27]){rod(E,[s*7.6,18,z],[s*10.3,25,z],.045)}
  for(let z of [-48,-44]){box(E,s*9.57,11.15,z,.36,2.9,1.53);box(A,s*9.78,11.15,z,.18,2.57,1.4)}
  for(let j=0;j<8;j++)box(A,s*8.17,16.28,-50+j*.68,.22,.88,.61);
  rail(s*8.7,-20,15.27,22)
 }
 cells(-38,15.48,6,4);
 stack(-15,h,14,10,11);stack(-3.9,h,14.5,10,11.6);
 taper(0,17,h,20.91,34,10.81,.84,A);
 bridge(0,16.25,23,15,13.2);
 taper(0,12,17.75,13.8,16,8.2,.74,A);
 taper(0,12,25.85,10.45,12.1,9,.39,A);taper(0,12,34.85,4.21,4.73,1.12,.88,D);rig(0,35.87,12,7.4);
 for(let s of sides){
  for(let i=0;i<2;i++){box(D,s*(9.62+i*.1),13,13, .18,4.71-i*.26,5.31-i*.28,0,0,s*.15);if(i)box(A,s*9.85,13,13,.13,4.32,4.87,0,0,s*.15)}
  box(E,s*7.32,13.22,31.2,.26,4.41,4.31,0,-s*.79,s*.12);
  box(A,s*7.43,13.22,31.28,.22,4.14,4.07,0,-s*.79,s*.12);
  rail(s*8.28,17,21.42,11);
  globe(s*5.3,21.42,21,.82);pipe(D,s*7,24.05,25,.049,5);
  for(let i=0;i<6;i++)bulb(L,s*9.2,9.14,-3+i*1.73,.53,.51,.76)
 }
 cells(36,h,8,8);turret(61,h,3.36);box(A,0,15.8,32,5.4,2.52,5.3);turret(32,17,1.4);
 if(!enemy)hullMark('106',8.69,4.85,55,4.4,.117);
 else{pipe(D,0,21,-44,.1,18);box(W,2,28,-44,4,2.67,.08);bulb(0xbd1536,2,28,-44,.82,.82,.064)}
}
function tongliao(){
 const h=6.3;
 plating([[-67,.815],[-51,.98],[-27,1],[9,1],[28,.954],[47,.79],[61,.34],[67,.006]],h,8.11);
 pad(-54,h,5.56);
 taper(0,-34,h,15.4,18.6,7.21,.87,A);garage(-43,h,9,5.94);rig(0,13.45,-32,9.6);
 for(const s of sides){
  globe(s*4.51,13.59,-36,.97);rail(s*6.16,-41,13.46,14);
  launch(s,5.98,8.54,-19);box(C,s*5.77,10.7,-12,2.71,1.56,8);
  turret(-13,11.48,1.42);globe(s*5.92,11.45,-10,.93)
 }
 stack(-14,h,10.52,12,10);
 for(let s of sides)for(let i=0;i<4;i++)box(E,s*2.43,8+i%2*1.02,-4+Math.floor(i/2)*1.68,6.03,.98,1.24,0,0,s*.32);
 taper(0,13,h,15.2,25.41,6.1,.794,A);bridge(0,11.54,17.7,12.47,9.2);
 taper(0,8,12.27,8.22,8.12,8.25,.57);
 for(let s of sides){
  for(let k of sides)rod(A,[s*2.46,20.32,8+k*2.2],[s*.89,28.22,8+k*.9],.19);
  for(let j=0;j<4;j++){rod(D,[s*(2.47-j*.4),20+j*2,6],[s*(2.1-j*.4),22+j*2,10],.071);box(E,0,20+j*2,8,7-j*.55,.19,3.8)}
  globe(s*4.7,16.8,16,.89);rail(s*6.74,13,16.74,9);
  for(let j=0;j<6;j++)bulb(L,s*6.98,7.96,-3+j*1.38,.52,.51,.64)
 }
 pipe(E,0,28.2,8,.61,2.4);
 for(let s of sides){const disk=bulb(D,0,30.27,8+s*.46,3.44,1.57,.34);disk.rotation.z=.33;disk.rotation.x=-.2}
 rig(0,22,6,10);cells(27,h,6,5);turret(46,h,2.51);hullMark('554',6.41,4.32,46.3,3.64,.149)
}
function chagan(){
 const h=12.4;
 plating([[-120,.78],[-105,.908],[-81,.99],[-61,1],[56,1],[85,.916],[103,.642],[114,.3],[120,.009]],h,16.1);
 pad(-100,h,10.73);
 box(A,0,18,-64,28.9,11.2,35.4);
 for(const s of sides){
  for(let j=0;j<3;j++){rail(s*15.22,-80,14.9+3.5*j,32);box(L,s*14.78,14.8+3.5*j,-64,1,.24,32);
  for(let k=0;k<7;k++)box(E,s*14.46,16.74+3.5*j,-78+k*3.21,.14,.76,1.54)}
  for(let k=0;k<7;k++)box(D,s*12.15,25.23+k*.4,-66,.29,.22,6.51);
 }garage(-81.8,h,16,9);
 for(let j=0;j<3;j++){
 const y=24.97+j*2.92;box(A,0,y,-58,24,2.96,23);box(L,0,y+1.52,-58,27,.16,24);
 for(const s of sides){rail(s*13,-69,y+1.58,22);for(let k=0;k<10;k++)box(G,s*12.07,y+.46,-68+k*2.1,.15,.88,1.14)}
 }
 bridge(0,30.99,-51,25.1,10);rig(0,36.16,-51,11);
 for(const s of sides){
 taper(9*s,-73,23.6,7,11,8,.85,A);taper(9*s,-73,31.6,6.05,9.6,1.56,.94,H);
 globe(s*9,36.17,-50,1.6);launch(s,14.24,19.24,-53);
 for(let j=0;j<5;j++)rod(E,[s*(6+j),h+.64, -45],[s*(6+j),h+.64,76],.32)
 }
 for(let z of [-30,2,42,69]){
  box(A,0,h+.36,z,28,.72,13);
  for(let s of sides){
   const x=s*9;
   box(A,x,23,z,2.25,20,3.1);box(E,x,33.1,z,4,.42,4.4);pipe(D,x,35,z,.16,4);
   for(let j=0;j<14;j++)box(L,x,15+j*1.23,z+1.7,.96,.103,.31);
   for(let k of sides){rod(C,[s*14,h+.5,z+k*4],[x,27,z+k],.29);rod(H,[x,32,z],[s*18,20,z+2*k],.11);rod(L,[x,15,z],[s*18,20,z+2*k],.27)}
   for(let j=0;j<10;j++){const point=t=>[x+5*s*t,26-9*sin(PI*t)-6*t,z-2.2];rod(B,point(j/10),point((j+1)/10),.31)}
   box(O,x,29,z+1.9,1.14,.64,.61)
  }
  box(C,0,31.88,z,21,.92,2);box(E,0,27.05,z,20,.59,1.55);
  for(let k=-8;k<8;k+=4){rod(C,[k,27,z],[k+2,32,z],.17);rod(C,[k+2,32,z],[k+4,27,z],.17)}
 }
 for(let z of [-13,23,55,85]){box(C,0,14,z,11,3,11);box(E,0,15.67,z,11.6,.35,11.6)}
 rig(0,h,98,19);hullMark('967',13.62,8.3,88,5.7,.219)
}
function minehunter(){
 const h=3.65;
 plating([[-34,.94],[-23,.99],[-12,1],[9,1],[19,.96],[26,.72],[32,.28],[34,.007]],h,5.34);
 taper(0,5,h,9.63,18,3.5,.9,L);bridge(0,7,8,8.9,7.6);rig(0,12.13,6,11.3);
 stack(-3,7,5.2,5.4,5.22);globe(0,12.12,9,1.01);
 for(let s of sides){
  rail(s*4.1,2,12.25,8,.72);box(A,s*3.57,5.8,-5,2.06,4.3,4.02);
  for(let j=0;j<5;j++)pipe(E,s*4.58,4.24,-16+j*1.57,.25,1.18);
  rod(Y,[s*4,h,-22],[s*4,12,-32],.26);rod(Y,[s*4,h,-31],[s*4,12,-32],.28);
  rod(D,[s*4,12,-32],[s*4,5,-33],.07);bulb(O,s*3,4.81,-26,.76,.76,3.45);
  for(const z of [-20,-23]){let o=pipe(H,s*2.42,5.27,z,1.16,2.14);o.rotation.z=PI/2;
   for(let j of sides){let rim=pipe(Y,s*2.42+j*1.1,5.27,z,1.29,.14);rim.rotation.z=PI/2}}
 }
 box(Y,0,12,-32,8.7,.55,.53);pipe(E,3,6,-16,1,4);rod(O,[3,7.6,-16],[2.7,10,-23],.41);rod(H,[2.7,10,-23],[2.7,7,-23],.056);
 for(const s of sides){
  rail(s*4.61,-2,7.12,13);
  for(let z of [3,5,7,9])bulb(G,s*4.63,6.16,z,.13,.26,.26);
  for(let j=0;j<8;j++)box(D,s*3.8,4.49+j*.24,-7.1,.88,.11,.16);
  rod(L,[s*4.07,12.33,8],[s*4.38,16.85,6],.042)
 }
 turret(22,h,1.52);
}
function sub(){
 let rows=[];for(let i=0;i<=96;i++){
  const a=i/96,r=5.85*Math.pow(Math.max(.0001,1-(a*2-1)**6),.48)*(a<.29?.15+.85*Math.sin(a/.29*1.57):1);
  rows.push(Array.from({length:52},(_,j)=>[r*cos(j*PI/26),r*sin(j*PI/26)-2.3,a*118-59]));
 }
 loft(rows,0x222931);
 box(0x292f34,0,3.51,-2,2.62,.21,54);
 for(let s of sides){for(let j=0;j<14;j++)box(0x505455,s*1.19,3.62,-27+j*3.8,.066,.012,2.36)}
 loft([[3,1.81,8],[4.52,1.58,6.9],[9.93,1.35,6.11],[10.32,1.21,5.58]].map(([y,w,d])=>Array.from({length:40},(_,j)=>[w*cos(j*PI/20)*(1+.33*sin(j*PI/20)),y,15+d*sin(j*PI/20)])),0x272e36);
 for(let j=0;j<6;j++)box(G,(j-2.5)*.33,9.8,21.03,.24,.33,.15);
 for(let j=0;j<5;j++)pipe(0x363b3f,0,3.63,-23+j*5,.89,.061);
 pipe(E,0,12.42,13,.11,5.5);box(B,0,15.23,13,.31,.28,.52);
 for(let z=12;z<=19;z+=1.35)pipe(D,0,11,z,.115,z%2+2);
 for(let s of [-1,1]){
  box(H,s*4,7.5,14,6,.48,2.2);
  box(H,0,-1,-48,18,.58,6.5,0,0,s*.78);
  for(let i=-25;i<28;i+=2.5)box(0x11151a,s*4.8,.99,i,.36,.28,1.85);
 }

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
 const model=instance('ship-'+index+(hostile&&index!==3?'-enemy':''),()=>{
   if(index===0)carrier();
   else if(index===3)sub();
   else if(index===6)yacht();
   else if(index===1)yanan(hostile);else if(index===2)tongliao();else if(index===4)chagan();else minehunter();
 });model.userData.reflectShip=true;return model
}
export function jetModel(device){
 const variant=[0,0,1,3,2][device];
 return instance('jet-'+variant,()=>plane(0,0,0,variant,0));
}
