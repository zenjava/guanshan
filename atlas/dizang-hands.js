import {Color,CatmullRomCurve3} from 'three';
import {metal as g,PI,cos,sin,profile,L,smooth as G,S} from './gold-craft.js';
import {V,tint} from './mesh.js';
import {sculpture} from './art-data.js';
import {grip} from './dizang-staff.js';
import {cast} from './gold-fabric.js';
import {sleeves} from './dizang-sleeves.js';

// Softly rounded finger pads follow a tendon path, with two compressed
// creases and an inset nail on the dorsal side. A closed tip remains round
// even when the hand is seen from directly below the plinth.
function digit(k,detail,points,r,nailAxis,thumb=false){
  const curve=new CatmullRomCurve3(points.map(p=>V(...p)));
  const steps=detail?33:11;
  curve.arcLengthDivisions=steps*3;
  const length=curve.getLength();
  const end=Math.min(.21,r*.963/length);
  const rings=[];
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    const center=curve.getPointAt(t),tangent=curve.getTangentAt(t);
    const up=V(...nailAxis);
    up.addScaledVector(tangent,-tangent.dot(up)).normalize();
    const outward=V().crossVectors(tangent,up);
    const crease=G(t,.415,.029)+.91*G(t,.724,.027);
    const pad=.17*G(t,.376,.085)+.119*G(t,.706,.071);
    const cap=Math.sqrt(Math.max(.00068,1-(Math.max(0,t-1+end)/end)**2));
    const radius=r*cap*(1.132-.308*t+pad*.71-.039*crease);
    rings.push({center,up,outward,radius,crease});
  }
  let tone;
  cast(k,detail?18:8,steps,(a,t,j,i)=>{
    const {center,up,outward,radius,crease}=rings[i];
    const corner=((t-(1-1.25*end))/(.73*end))**4+(sin(a)/.641)**4;
    const nail=detail&&cos(a)>.1?1-S(corner,.61,1.33):0;
    const rim=detail&&cos(a)>.1?G(corner,1.28,.81):0;
    const s=sin(a),c=cos(a);
    // The shaft presses the pads flat. Keep round distal fingertips and
    // a shallow, broad dorsal plane across each bent knuckle (H051).
    const press=thumb?0:.135*(1-S(t,.729,.915));
    const u=radius*(c*(.954+press*s*s)+.054*nail-.063*rim);
    const v=radius*s*((thumb?1.09:1.012)+press*c*c);
    const tip=center.clone().addScaledVector(up,u).addScaledVector(outward,v);
    tone=tint(nail>.4?0xffdf97:g.skin,1-.37*rim-.117*crease-.104*G(t,.16,.29)+.038*nail);
    return tip.toArray();
  },()=>tone);
}
function gripStaff(k,detail){
  const {x,y,z}=grip;
  const p=(a,b,c)=>[x+a,y+b,z+c];
  const wrist=profile([[0,-2.77,-3.9,-6.26,2.39,2.35],[.25,-1.89,-2.74,-4.32,2.18,2.11],
    [.56,-1.17,-1.18,-2.23,2.02,2.19],[.79,-1.13,.05,-1.28,1.87,2.51],
    [1,-1.31,.43,-.16,1.27,2.13]]);
  cast(k,detail?30:13,detail?23:9,(a,t)=>{
    const [,cx,cy,cz,w,h]=wrist(t);
    return p(cx+w*sin(a),cy+h*cos(a),cz-.37*cos(a));
  },g.skin,true);
  k.oval(...p(-1.44,-.11,-.3),1.53,3.21,1.74,g.skin,[.095,-.041,.037],detail?26:9);
  for(let i=0;i<4;i++){
    const level=2.119-i*1.362,r=.784-.037*i;
    digit(k,detail,[
      p(-1.68,level-.273,-.75),p(-2.21+.09*i,level-.107,.58),
      p(-1.49,level+.081,1.33),p(.09-.075*i,level+.274+.042*i,.803+r),
      p(1.41-.06*i,level+.182-.085*i,1.263),p(1.799-.058*i,level-.114-.052*i,.728),
      p(1.581-.045*i,level-.336,-.147+.043*i)],r,[1,.28,.69]);
  }
  digit(k,detail,[p(.08,-1.21,-1.78),p(1.25,-.21,-1.61),p(1.433,1.52,-.916),
    p(1.639,2.664,-.648),p(2.066,3.17,-.317),p(2.658,3.486,.012)],.826,[0,.66,1],true);
}

// H054: a pale, spherical jewel just above the waist. Its apparent
// diameter is a little over half of the shaved head's temple width.
const mani={x:-.12,y:56.98,z:14.91,r:2.981};
const p=(u,v,w)=>[mani.x+u,mani.y+v,mani.z+w];
// The detailed hand is sculpted as one volume. Contact shade and the
// outline of the thumbnail are local to the hand, independent of lighting.
function castPalm(k){
  const {palmVertices,palmTriangles}=sculpture;
  const decode=s=>s instanceof Uint8Array?s:Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const xyz=new Int16Array(decode(palmVertices).buffer);
  const indices=decode(palmTriangles);
  k.indexed((put,tri)=>{
    let base=0;
    for(let i=0;i<xyz.length;i+=3){
      const x=xyz[i]*.0005,y=xyz[i+1]*.0005,z=xyz[i+2]*.0005;
      const nail=x<2.84&&z>3.84&&y>-.996;
      const a=(x-1.443)*.964-(z-4.16)*.267,b=y+.378;
      const r=nail?(Math.abs(a/.744)**2.7+Math.abs(b/.401)**2.7)**(1/2.7):9;
      const shadow=1-.179*G(Math.hypot(x,y,z),mani.r,.18)-.316*G(r,1,.13);
      const id=put(p(x,y,z),tint(r<.966?0xffdf9a:g.skin,shadow));
      if(i===0)base=id;
    }
    let mark=0,index=base;
    const next=()=>{
      let v=0,shift=0,b;
      do{b=indices[mark++];v|=(b&127)<<shift;shift+=7}while(b&128);
      index+=(v>>>1)^-(v&1);
      return index;
    };
    while(mark<indices.length)tri(next(),next(),next());
  });
}
function hold(k,detail){
  if(detail)return castPalm(k);
  // Stretch the loose skin from the wrist over the thenar eminence. The
  // cradle follows the underside of the sphere instead of cutting into it.
  const palm=profile([[0,-1.98,-3.29,.1,.11,1.01],[.15,-.12,-3.47,.14,.572,2.24],
    [.31,1.68,-3.21,.08,.982,2.48],[.49,3.23,-2.69,-.12,1.413,3.04],
    [.67,5.051,-2.19,-.63,1.82,2.94],[.84,6.83,-1.69,-1.56,2.11,2.42],
    [1,9.41,-1.93,-3.06,2.33,2.18]]);
  cast(k,detail?40:14,detail?36:12,(a,t)=>{
    const [,x,y,z,h,d]=palm(t);
    const w=z+d*sin(a),s=x*x+w*w;
    let b=y+h*cos(a)+.095*cos(4*a+1.61*t)*G(t,.39,.23);
    if(s<mani.r*mani.r)b=Math.min(b,-Math.sqrt(mani.r*mani.r-s)+.023);
    return p(x,b,w);
  },(a,v)=>tint(g.skin,.967-.24*G(v,.292,.174)*S(cos(a),.47,1)),true);
  // Four fingers curve up on the far side of the bowl. At the lowest
  // point the two central pads meet the sphere tangentially.
  for(let i=0;i<4;i++){
    const len=[4.814,5.535,5.217,4.456][i];
    const z=1.884-1.263*i,r=.678-i*.042;
    const cradle=(x,w,floor)=>{
      const radius=mani.r+r-.019;
      return p(x,Math.min(floor,-Math.sqrt(Math.max(0,radius*radius-x*x-w*w))),w);
    };
    digit(k,detail,[
      p(2.7,-2.87-.09*i,z-.02),cradle(1.35,z,-3.18),cradle(.016,z+.04,-3.19),
      cradle(-1.57,z+.01,-3.22),cradle(-len*.667,z-.074,-3.04+i*.104),
      p(-len*.864,-2.49+.204*i,z-.094),
      p(-len,-1.97+.228*i,z-.258-.027*i)],r,[.04,-.62,1]);
  }
  // Thumb arrives from the side and just touches the forward hemisphere.
  // It leaves the top and the entire left part of the bead unobstructed.
  digit(k,detail,[p(5.63,-1.79,.19),p(4.59,-1.1,1.364),p(3.567,-.754,2.195),
    p(2.461,-.481,2.957),p(1.519,-.489,3.361),p(.513,-.477,3.596)],.813,[0,.26,1],true);
}
function jewel(k,detail){
  const n=detail?72:18,m=detail?42:12;
  const white=new Color(0xf8f8f1),shadow=new Color(0x98b2b9),c=new Color();
  cast(k,n,m,(a,t)=>{
    const phi=L(-PI/2+.012,PI/2-.012,t),r=mani.r*cos(phi);
    return p(r*sin(a),mani.r*sin(phi),r*cos(a));
  },(a,t)=>{
    const contact=.56*G(t,.04,.182)+.335*G(t,.467,.084)*(G(a,.481,.465)+G(a,6.275,.256));
    return c.copy(shadow).lerp(white,S(t,.061,.796)).multiplyScalar(1.068-contact);
  },false,[p(0,-mani.r,0),p(0,mani.r,0)]);
}
export function gestures(k,detail){
  sleeves(k,detail);
  k.part('地藏 · 持杖右手',()=>gripStaff(k,detail));
  k.part('地藏 · 托珠左手',()=>hold(k,detail));
  k.part('地藏 · 摩尼宝珠',()=>jewel(k,detail));
}
