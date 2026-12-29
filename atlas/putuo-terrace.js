import {PI,sin,cos,metal as g,sides,span,stroke} from './gold-craft.js';

// Front elevation references, additional to the portrait catalogue:
// https://www.topchinatravel.com/china-attractions/putuo-mountain.htm
// https://www.asiaodysseytravel.com/putuoshan-tours/2-days-putuoshan-tour-from-shanghai.html
// Each raised character is model geometry. Hand-drawn strokes follow
// the order on the entrance wall, read from the viewer's right to left.
const strokes=[
  [[1.3,2.34,5.2,2.12,8.94,1.81],[5.12,.4,5.04,1.5,4.44,3.669],
   [1.51,3.54,1.742,5.072,1.605,9.64],[1.56,3.96,5.21,3.67,8.46,3.51,8.29,9.37,7.07,8.59],
   [3.421,4.43,4.12,5.37],[6.413,4.1,5.61,5.37],[2.77,5.91,6.93,5.591],
   [2.41,7.31,4.79,7.06,7.32,6.832],[4.993,5.772,4.98,9.11]],
  [[1,.92,2.64,2.05],[.49,3.44,1.96,4.32],[.73,7.12,1.72,7.87,2.91,5.02],
   [5.29,.47,4.715,1.705,3.12,3.771],[4.52,2.09,6.08,1.987,9.01,1.57],[4.5,3.52,3.49,7.89,6.1,7.689,9.35,7.471],
   [4.45,3.831,6.4,3.37,8.35,3.12,7.74,8.163,7.16,9.63,6.01,8.71],
   [2.59,5.962,5.36,5.73,9.74,5.24],[5.65,4.03,6.46,5.24],[5.21,6.21,6.13,7.137]],
  [[.52,2.438,2.19,2.1,4.09,1.74,3.34,4.31,2.47,6.4,.38,8.56],
   [.92,3.59,2.62,5.35,4.16,7.38],[4.91,1.32,5.02,2.52,4.8,6.95],
   [5.03,1.46,6.34,1.26,8.54,.99,8.25,6.21],[6.72,2.39,6.57,4.825,5.58,7.26,3.16,9.58],
   [6.88,5.133,6.891,8.61,7.5,9.04,9.28,8.78,9.45,7.38]],
  [[4.35,.66,5.49,1.754],[1.63,2.52,4.981,2.281,8.36,1.97],
   [3.21,2.91,3.89,4.11],[6.621,2.44,5.72,4.14],[.458,4.81,4.6,4.493,9.49,4.16],
   [2.59,5.52,2.774,6.74,2.666,9.64],[2.72,5.91,4.9,5.72,7.57,5.47,7.19,9.466],
   [2.96,7.56,6.96,7.22],[2.79,9.17,7.18,8.904]]
];

export function tablet(k,detail,y,z){
  for(let i=0;i<4;i++){
    const x=(1.5-i)*8.82;
    for(const line of strokes[i]){
      const pts=[];
      for(let j=0;j<line.length;j+=2)pts.push([x+(line[j]-5)*.456,y+(5-line[j+1])*.481,z+.06]);
      const r=detail?[.083,.215,.152,.197,.044]:.186;
      stroke(k,pts,r,g.raised,detail?8:4,detail?13:5);
    }
  }
}
const stone=0xc4baaa,chalk=0xeae0cc,ash=0x948879;
export function gates(k,detail,z){
  for(const x of [-11.73,0,11.73]){
    const r=x?3.876:4.481,h=x?6.059:6.786;
    const pieces=detail?27:11;
    const arc=(t,p=0,d=0)=>[x+(r+p)*cos(t*PI),h+(r+p)*sin(t*PI),z+d];
    k.block(x,h*.5,z,r*2,h,.071,0x251d19);
    k.sheet(pieces,1,(u,v)=>v?arc(u):[x,h,z],0x261e19);
    for(const s of sides){
      k.block(x+s*(r+.326),h/2,z+.51,.696,h,1.29,stone);
      k.block(x+s*(r+.32),h-.19,z+.53,1.24,.621,1.64,chalk);
      k.block(x+s*(r+.32),.51,z+.66,1.33,1.02,1.92,ash);
      k.block(x+s*(r+.022),h/2,z+.387,.186,h,.99,ash);
    }
    // Intrados, voussoirs and the raised keystone have real depth.
    k.sheet(pieces,1,(u,v)=>arc(u,0,v*1.17),ash);
    for(let i=0;i<pieces;i++){
      const key=i===(pieces-1)/2;
      k.sheet(3,1,(u,v)=>arc((i+u)/pieces,v*(key?1.27:.803),1.161+.077*sin(PI*u)+(key?.13:0)),i%3===0?chalk:stone,true);
    }
    for(const w of [.039,.811])
      stroke(k,span(pieces,t=>arc(t,w,1.12)),.111,chalk,6,pieces);
    if(detail)for(let j=-3;j<=3;j++){
      const a=j*r/4;
      k.block(x+a,h*.5,z+.11,.175,h,.211,0x594337);
    }
  }
  for(const s of sides){
    for(let j=0;j<20;j++){
      const h=.357+j*.352,x=s*(38.38-j*1.04);
      k.block(x,h,z-2.869,1.151,2*h,7.12,stone);
      k.block(x,2*h,z-3.11,1.232,.112,7.887,chalk);
      if(j%2===0){
        k.block(x,h*2+1.21,z+1.219,.471,2.81,.5,chalk);
        k.oval(x,h*2+2.79,z+1.24,.34,.415,.34,stone,0,8);
      }
    }
    k.pole([s*39,2.64,z+1.25],[s*17.7,16.692,z+1.25],.177,chalk,7);
  }
}
