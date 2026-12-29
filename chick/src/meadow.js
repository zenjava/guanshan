import * as T from 'three';
import {TAU,vec,randStream,group,fabric as f,oval,mesh,tube,box,cyl,batch,shade,mat} from './art';
import {clamp} from './physics';

function grassRibbon(parent,rng){
 const n=8000,v=[],col=[],norm=[],l=new T.Color(),p=new T.Color(),tones=['#96bc2b','#b6db51','#aaca3b','#91b226','#d8e95b'];
 for(let i=0;i<n;i++){
  const x=rng()*21-10.5,z=rng()*10.22-6.32;
  const grassY=Math.max(0,Math.abs(z+.6)-2)/2.6;
  const h=.015+rng()*.03+grassY*.063,w=.005+rng()*.016;
  const t=rng()*TAU,dx=Math.cos(t)*w,dz=Math.sin(t)*w;
  const y=z< -3.4?Math.max(0,(-z-3.4)/3)**2*(.115*Math.cos(x*1.46)+.24):0;
  l.set(tones[Math.floor(rng()*tones.length)]);p.copy(l).multiplyScalar(.74);
  v.push(x+dx,y-.006,z+dz,x-dx,y-.006,z-dz,x+Math.sin(t)*h*.51,y+h,z-h*.23);
  col.push(p.r,p.g,p.b,p.r,p.g,p.b,l.r,l.g,l.b);
  norm.push(0,1,0,0,1,0,.19,.98,0);
 }
 const geom=new T.BufferGeometry();
 for(const [k,a] of [['position',v],['normal',norm],['color',col]])geom.setAttribute(k,new T.Float32BufferAttribute(a,3));
 const grass=mesh(parent,geom,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}),0,0,0,false);
 grass.material.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;')};
 grass.receiveShadow=true;
}
export function meadow(scene){
 const rng=randStream(1521),world=group(scene),gardens=group(world);
 const upper=new T.PlaneGeometry(36,11.4,108,36);upper.rotateX(-Math.PI/2);upper.translate(0,0,-1.02);
 const pos=upper.attributes.position,colors=[],light=new T.Color();
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),mound=Math.max(0,(-z-3.4)/3);
  const y=mound*mound*(.115*Math.cos(x*1.46)+.24)-Math.pow(Math.max(0,(z-3.74)/.95),3)*.34;
  pos.setY(i,y);
  const t=.903+.042*Math.sin(x*1.55+z*.57)+.028*Math.sin(z*3.61-x)+.035*Math.cos(x*.61+z*1.74);
  const v=Math.pow(Math.max(0,(z-1.56)/3.12),1.75);
  light.setRGB((1-.49*v)*t,(1-.14*v)*t,(1+.15*v)*t);colors.push(light.r,light.g,light.b);
 }
 upper.setAttribute('color',new T.Float32BufferAttribute(colors,3));upper.computeVertexNormals();
 const lawn=mesh(world,upper,f.green);
 lawn.castShadow=false;
 box(gardens,'#659b34',0,-.628,-1.03,35.94,.695,11.42,.226,3);
 box(gardens,'#538a33',0,-.924,-1.04,24.88,.313,11.35,.131,2);
 box(gardens,'#b7773b',0,-1.71,-1.09,24.77,1.35,11.17,.114,3);
 // A contrast seam runs around the front lip of the plush playground.
 for(let i=-31;i<=31;i++){
  const x=i*.356;
  box(gardens,'#f8efb5',x,-.07,4.283,.223,.031,.041,.014,1).rotation.x=.57;
  box(gardens,'#ead58f',x+.15,-1.28,4.512,.187,.036,.024,.01,1).rotation.z=.08;
 }
 grassRibbon(world,rng);
 const stems=['#80b121','#81bc30','#62a529','#afce22','#9bc532'];
 function tuft(x,z,k=1,y=0,n=5) {
  for(let i=0;i<n;i++){
   const theta=i/n*TAU+.4*rng(),h=(.079+rng()*.1)*k,w=(.044+rng()*.028)*k;
   const leaf=oval(gardens,stems[Math.floor(rng()*stems.length)],x+Math.cos(theta)*h*.45,y+h*.67,z+Math.sin(theta)*h*.45,w,h,w*.61,8);
   leaf.rotation.order='YXZ';leaf.rotation.y=-theta;
   leaf.rotation.z=-.25-rng()*.94;
  }
 }
 function bloom(x,z,k=1,pink=false,y=0){
  const h=(.273+.20*rng())*k,lean=(rng()-.5)*.22*k;
  tube(gardens,'#669932',[[x,y,z],[x+lean*.8,y+h*.64,z],[x+lean,y+h,z]],.022*k,6,5);
  const head=group(gardens,x+lean,y+h,z);
  head.rotation.set(-.73+rng()*.43,rng()*1.21-.6,rng()*3.1);
  const n=pink?5:7;
  for(let j=0;j<n;j++){
   const a=j*TAU/n;
   oval(head,pink?'#ff8c89':'#fffbe3',Math.cos(a)*.101*k,Math.sin(a)*.101*k,0,.086*k,.06*k,.053*k,9).rotation.z=a;
  }
  oval(head,pink?'#ffd343':'#ffab11',0,0,.043*k,.078*k,.078*k,.061*k,11);
  tuft(x,z,.86*k,y,4);
 }
 function toad(x,z,k){
  oval(gardens,'#fff1ca',x,.147*k,z,.114*k,.192*k,.101*k,14);
  const cap=group(gardens,x,.295*k,z);
  cap.rotation.z=.14;
  oval(cap,'#e54a27',0,0,0,.246*k,.145*k,.26*k,16);
  oval(cap,'#ffd7a6',0,-.059*k,0,.231*k,.084*k,.25*k,15);
  for(let j=0;j<6;j++){
   const a=j*TAU/6;oval(cap,'#fff4c9',Math.cos(a)*.176*k,.093*k,Math.sin(a)*.176*k,.041*k,.024*k,.041*k,8);
  }
 }
 for(const [x,z,k,p] of [[-6.83,.61,1.24,0],[-6.42,.88,.81,1],[-5.38,.19,.72,0],[-3.64,.47,.67,1],[-3.37,.19,.94,0],[.77,-1.85,.54,0],[5.84,.89,.86,0],[6.23,.71,1.11,1],[6.56,.37,1.28,0],[-5.99,3.46,1.58,0],[-5.07,3.71,1.16,1],[-4.71,3.86,.96,0],[5.51,3.52,1.78,0],[4.48,3.64,1.25,1],[4.96,3.87,.99,0]])bloom(x,z,k,p);
 for(const [x,z,k] of [[6.79,-1,1.49],[6.43,-.79,.89],[-6.21,3.83,1.33],[6.23,3.15,1.07]])toad(x,z,k);
 for(let i=0;i<40;i++){
  const x=-9.6+i*.51+.06*rng(),z=-4.09-rng()*1.32;
  tuft(x,z,.76+rng()*.95,.07);
  if(i%2)bloom(x,z+.08,.59+rng()*.69,i%7===1,.083);
 }
 for(let i=0;i<39;i++){
  const s=i%2?1:-1;
  tuft(s*(3.41+rng()*4.2),3.32+rng()*.68,1.1+rng()*1.69);
 }
 for(const x of [-5.16,-5.02,-4.38,-4.16,-6.5,6.21])tuft(x,x>-6&&x<0?-.88:.17,.88+rng()*.46);
 for(const s of [-1,1]){
  for(let j=0;j<7;j++){
   const x=s*(7.14+rng()*2.17),z=-1.3-rng()*3;
   const h=.33+.375*rng();
   oval(gardens,stems[j%5],x,.17,z,h*1.19,h,h,13);
   tuft(x,z+.57,h*3);
  }
 }
 for(let j=0;j<35;j++){
  const x=rng()*14-7,z=rng()*5-2.48;
  const size=.02+rng()*.035;
  oval(gardens,j%3?'#ffefb1':'#ffb99b',x,.014,z,size,.012,size*.64,7).rotation.y=rng()*3;
 }
 batch(gardens);
 return world;
}

