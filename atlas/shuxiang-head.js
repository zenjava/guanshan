// A turned, painted clay head. The forms are modelled in the lion's
// own sagittal plane: lid, pupil, upper gum, open throat and lower jaw
// continue on the side hidden in the front elevation.
import {PI,TAU,span,stroke,cos,sin,move,metal as g,sides} from './gold-craft.js';
const blue=0x2546ac,deep=0x172b78,sky=0x4872dd,foam=0xddefff,enamel=0x167052,
  moss=0x1f896b,red=0xb62e22,tongue=0xe7472d,ink=0x2e171b,ivory=0xffedc8;
export function lionHead(k,detail){
  const n=detail?28:12;
  const mass=(x,y,z,w,h,d,c,rot=0,seg=n)=>k.oval(x,y,z,w,h,d,c,rot,seg);
  const bend=(ps,ws,c,s=19,b=9)=>stroke(k,ps,ws,c,detail?b:5,detail?s:7);
  const dots=(path,r=1)=>{
    for(const [x,y,z] of path){
      mass(x,y,z,r,r,r,sky,0,detail?13:6);
      mass(x*1.062,y+.077,z+.231,r*.639,r*.637,r*.637,foam,0,detail?13:6);
    }
  };
  mass(0,.163,-1.42,6.77,7.14,6.74,blue);
  mass(0,2.24,1.26,6.42,5.11,5.68,blue);
  mass(0,.46,5.69,5.01,2.44,5.07,blue,[.097,0,0]);
  // Dark red recess, curled tongue and lower lip.
  mass(0,-3.76,2.24,4.91,4.13,3.23,0x631f1e,[-.34,0,0]);
  mass(0,-7.23,4.26,4.47,1.687,5.49,deep,[.021,0,0]);
  mass(0,-6.67,5.49,3.98,.949,4.21,red);
  // The tongue bends back towards the throat. A shallow central sulcus
  // follows the same arch, leaving both rows of teeth visible in profile.
  const tongueAt=(u,t)=>{
    const a=TAU*u,arch=PI*.831*t,b=sin(arch);
    const w=(2.64-.78*t)*cos(a),h=(1.07-.57*t)*sin(a);
    const groove=.214*Math.exp(-3.91*w*w)*Math.max(0,sin(a))*b;
    return [w,-6.61+(3.08+h-groove)*b,4.73+(2.31+h)*cos(arch)];
  };
  k.sheet(detail?28:12,detail?24:9,tongueAt,tongue,true);
  mass(0,-5.014,2.795,1.57,.94,.873,tongue);
  for(const s of sides){
    const p=(x,y,z)=>[s*x,y,z];
    const cheek=(a,w,c,n=24,m=8)=>bend(a.map(q=>p(...q)),w,c,n,m);
    mass(...p(4.66,1.09,3.62),2.13,2.33,2.72,blue,[.41,.181*s,0]);
    mass(...p(3.21,1.72,6.65),2.58,1.97,2.76,sky,[.21,.13*s,0]);
    // Inlaid circular eye with a broad white rim, half covered by its brow.
    for(const [x,y,z,u,v,w,c] of [[4.61,3.99,3.089,2.151,2.073,2.14,g.hem],
        [4.86,3.96,3.37,1.985,1.909,1.981,ink],[5.16,3.91,3.68,1.793,1.723,1.746,0xfff4e0],
        [6.41,3.79,4.699,.923,.918,.34,0x372b2c],[6.58,3.79,4.82,.611,.62,.206,0x181619],
        [6.878,4.072,4.849,.133,.13,.086,foam]])mass(...p(x,y,z),u,v,w,c,[0,.884*s,0],detail?20:9);
    cheek([[6.94,4.69,2.86],[7.016,3.84,2.55],[6.59,2.91,2.91],[6.13,2.193,3.832],[5.15,2.276,4.973],[4.44,2.923,5.64]],
      [.19,.206,.232,.179,.131,.014],g.hem);
    mass(...p(5.63,5.94,-1.38),1.52,2.225,2.05,blue,[.07,.26*s,-.69*s]);
    mass(...p(6.416,6.14,-1.07),.964,1.54,1.524,g.hem,[.07,.26*s,-.69*s]);
    mass(...p(6.96,6.283,-.68),.685,.946,1.179,red,[.07,.26*s,-.69*s]);
    cheek([[1.32,5.22,6.21],[3.71,5.97,5.19],[5.57,5.76,3.8],[6.68,5.84,1.27],[6.64,6.59,-.22]],[.438,.941,1.073,1.01,.183],enamel);
    // Cobalt upper lip with a fine pale double contour. Broad gilt
    // crescent and coral gum surround the arch of the mouth.
    const lip=[[5.28,-.37,3.67],[5.41,-.28,5.43],[4.31,-.44,7.97],[2.63,-.15,9.54],[1.66,-.231,10.24],[0,-.22,10.63]];
    cheek(lip,[.47,.78,.76,.631,.686,.73],deep,32,12);
    cheek(lip.map(([x,y,z])=>[x+.12,y-.38,z+.603]),.14,ivory);
    const arch=[[5.72,.69,4.493],[6.36,-.351,1.33],[6.17,-2.94,.539],[5.78,-5.12,1.44],[4.48,-6.78,5.054],[3.25,-7.03,7.213]];
    cheek(arch,[1.21,1.84,1.89,1.44,1.35,.72],blue,32,14);
    cheek(arch.map(([x,y,z])=>[x+.61,y,z+1.11]),[.21,.893,1.077,.788,.366,.098],g.hem);
    cheek([[0,-1.022,9.66],[3.86,-1.079,8.27],[5.69,-1.064,4.46],[5.89,-2.13,2.87],[5.29,-4.44,3.37],[4.17,-6.08,5.49],[2.81,-6.151,8.38],[0,-6.106,9.08]],
      [.37,.41,.461,.586,.511,.423,.582,.5],red,37,10);
    cheek([[4.31,-.84,7.79],[4.46,-1.74,8.21],[4.31,-2.71,8.43]],[.794,.537,.041],ivory,12,12);
    for(let j=0;j<4;j++){
      const x=.517+j*1.049;
      mass(...p(x,-1.361,9.771-.116*x*x),.563,.627+.064*sin(j),.547,ivory,[.12,0,.15*s],detail?16:7);
      mass(...p(x*.844,-5.683,9.04-.151*x*x),.493,.502,.513,ivory,.17,detail?14:7);
    }
    dots([[6.79,1.28,1.52],[6.68,1.46,4.027],[7.518,-.61,.64],[7.763,-2.48,.105],[7.187,-4.613,.993],[6.451,-5.96,2.16],[5.481,-7.34,4.486],[4.177,-7.63,6.866],[3.33,-7.53,8.064]].map(q=>p(...q)),.886);
    if(detail){
      for(let j=0;j<8;j++){
        const h=j*.369;
        cheek([[2.14,5.34+h*.32,6.4],[4.63,5.159+h*.428,5.221],[6.07,5.28+h*.48,3.871],[7.34,5.61+h*.452,2.618],[7.14,6.246+h*.41,1.19]],
          [.021,.112,.143,.124,.017],j%2?moss:enamel,21,6);
      }
      for(let j=0;j<3;j++){
        const pts=[[5.672,.22,6.94],[6.073,.61,5.101],[6.76,.26,2.714],[6.951,-.25-j*.18,.94]];
        cheek(pts.map(([x,y,z])=>[x,y+.19*j,z]),[.046,.114,.086,.015],g.raised,18,6);
      }
      for(let j=0;j<8;j++){
        const a=.42*j;
        cheek([[a,-7.77,7.08],[a,-8.87,6.82],[a+.32,-9.44,6.54],[a+.784,-9.33,5.83]],
          [.436,.667,.513,.018],j%2?moss:enamel,14);
      }
    }
  }
  mass(0,2.17,8.08,3.54,2.119,2.26,blue);
  for(const s of sides){
    mass(2.04*s,2.037,8.909,1.79,1.516,1.99,blue,[.13,.22*s,.27*s]);
    mass(2.151*s,1.879,10.347,1.131,.68,.558,red,[0,.351*s,.386*s]);
    mass(2.069*s,2.058,10.53,.829,.401,.45,ink,[.14,.451*s,.429*s]);
    bend([[.12*s,1.37,10.06],[1.86*s,1.19,10.493],[3.113*s,1.751,10.021],[3.38*s,2.53,9.85]],[.157,.296,.24,.028],ivory,18);
  }
}

export function mane(k,detail){
  k.oval(-3.71,40.92,12.13,8.72,10.96,5.725,enamel,[.06,.29,-.211],detail?33:13);
  for(let j=0;j<(detail?17:8);j++){
    const a=(j/(detail?16:7)-.5)*4.21-.63;
    const x=-3.21+8.12*sin(a),z=11.075+5.72*cos(a),h=48.52+.91*cos(j*1.472);
    const fall=14.85+1.96*sin(j*2.04)+2.1*cos(a);
    const path=(t,b=0,r=0)=>{
      const q=a-.49*sin(t*PI*.925)+.103*sin(4*PI*t+j*.69)+b;
      return [-3.57+(7.997+r-1.644*t**5)*sin(q),h-t*fall,
        11.94+(5.03+r+.669*sin(t*PI))*cos(q)];
    };
    stroke(k,span(19,t=>path(t)),[.576,1.227,1.723,1.459,1.184,.17],j%3?enamel:moss,detail?11:6,detail?26:12);
    if(detail)for(const b of [-.059,.036,.101]){
      stroke(k,span(20,t=>path(t,b,1.36*sin(PI*t)**.68)),[.013,.144,.219,.117,.024],j%2?moss:0x15634d,6,26);
    }
  }
  if(detail)for(let i=0;i<35;i++){
    const a=-2.541+(i%9)*.409+.13*(i%2),l=i/9|0;
    const cx=-3.46+8.36*sin(a),cy=49.77-2.328*l-.48*sin(i*1.57),cz=11.88+6.131*cos(a);
    const path=span(19,t=>{
      const b=TAU*t*1.041+i*.83,r=1.31*(1-.807*t);
      return [cx+r*cos(b)*cos(a)+t*1.466*sin(a),cy+r*sin(b),cz-r*cos(b)*sin(a)+t*1.466*cos(a)];
    });
    stroke(k,path,[.591,.517,.487,.184],i%3?moss:enamel,8,22);
  }
}
