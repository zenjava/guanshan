import {origin,box,quad,tint} from '../../graphics/mesh-core.js';
const scale=k=>{let n=Math.sin(k*832.43)*98715.332;return n-Math.floor(n)};
export function buildPlatform(h){
 origin(h.x,h.y,h.z,h.yaw);
 const w=h.right-h.left,d=h.fore-h.rear,z=(h.fore+h.rear)/2;
 box(0,-4.48,z,w,8.96,d,0xada599,'rock');
 box(0,-.115,z,w+.08,.205,d+.08,0xc4bbac,'stone');
 box(0,.015,z,w+.024,.045,d+.024,0x918a7d,'pave');
 // Individually toned staggered slabs along the usable edge of the forecourt.
 for(let row=0;row<7;row++){
  const n=Math.ceil(w/1.32),stride=w/n,v=h.fore-.52*row;
  for(let i=0;i<=n;i++){
   const a=-w/2+Math.max(0,i-.5*(row%2))*stride,b=Math.min(w/2,-w/2+(i+1-.5*(row%2))*stride);
   if(a>=b-.03)continue;
   const k=i*21.28+row*.71+h.x,y=.045+.0018*scale(k);
   quad([a+.005,y,v-.005],[b-.005,y,v-.005],[b-.005,y,v-.515],[a+.005,y,v-.515],
    tint(0xb5aea0,.82+.3*scale(k+.31)),'step',(b-a)*.66,.326,scale(k),scale(k+3));
  }
 }
 origin();
}
