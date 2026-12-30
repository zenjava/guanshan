import {Color,MathUtils} from 'three';
import {makeLionBody} from './lion-body.js';
import {makeLionFace} from './lion-face.js';
import {makeLionMane} from './lion-mane.js';
import {lionPose} from './lion-gait.js';
const {sin,cos}=Math;
const {smoothstep:S}=MathUtils;
const C=n=>new Color(n);
const hair=p=>1+.056*cos(p.x*319+p.y*576-p.z*407)+.049*sin(p.z*589+p.x*721-p.y*85);
const link=(a,b,t,l,h)=>[a,b,S(t,l,h)];

export function lion(g){
  const spine=g.joint('spine',null,0,.81),hip=g.joint('hip',spine,-.439,.815);
  const chest=g.joint('chest',spine,.276,.805),neck=g.joint('neck',chest,.53,.925);
  const head=g.joint('head',neck,1.037,1.051);
  const bind=(t,q)=>q[0]<.307?link(hip,chest,q[0],-.492,.301):
    q[0]<.832?link(chest,neck,q[0],.307,.812):link(neck,head,q[0],.833,1.099);
  makeLionBody(g,spine,hip,chest);
  const tail=g.joint('tail',hip,-.847,.926);
  const mid=g.joint('mid',tail,-1.145,.571);
  const tip=g.joint('tip',mid,-1.426,.307);
  const end=g.joint('end',tip,-1.714,.274);
  const bones=[tail,mid,tip,end];
  g.loft([[-.797,.94,0,.064,.064],[-.952,.861,0,.046,.048],[-1.075,.688,.014,.04,.04],
    [-1.244,.477,.024,.033,.033],[-1.435,.321,.052,.029,.029],[-1.569,.268,.095,.028,.028],
    [-1.704,.286,.13,.029,.028],[-1.8,.342,.15,.048,.051],[-1.907,.421,.191,.002,.003]],
    t=>{const u=Math.min(3,t*3.86),i=Math.min(2,Math.floor(u));return link(bones[i],bones[i+1],u-i,0,1)},
    (t,a,b,p)=>C(0xc49359).lerp(C(0x352217),S(t,.717,.862)).multiplyScalar(hair(p)),
    {seg:16,steps:4,hair:t=>t>.8?.036:.008,fuzz:.57});
  for(let j=0;j<42;j++){
    const a=j*2.4,dy=.038*sin(a),dz=.039*cos(a);
    g.feather([[-1.715,.296+dy,.13+dz,.3],[-1.802,.34+dy*1.335,.15+dz*1.3,.97],
      [-1.857,.39+dy*1.09,.16+dz*1.06,.64],[-1.905+.051*dy,.437+dy,.181+dz,.01]],
      [0,sin(a),cos(a)],end,C(0x402416).multiplyScalar(.63+.36*cos(j*6.764)),j,.0094);
  }
  makeLionMane(g,neck,head,bind);
  makeLionFace(g,head);
}
export const lionMotion={pose:lionPose,stride:1.48};
