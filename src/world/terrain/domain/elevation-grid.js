import {eastX,eastZ,northX,northZ,site} from '../../village/domain/site.js';
export const datum=417,stride=304;
const hX=(site.longitude-118)*3600-1024,hY=(26-site.latitude)*3600-3072-115;
const pin=(x,max)=>Math.min(max,Math.max(0,x));
function cubic(a,b,c,d,t){
 const q=(c-a)*.5,r=(d-b)*.5,l=c-b;
 return b+t*(q+t*(3*l-2*q-r+t*(q+r-2*l)));
}
export function elevationGrid(buffer){
 const grid=new Uint16Array(buffer,0,stride*stride);
 const line=(i,t)=>cubic(grid[i-1],grid[i],grid[i+1],grid[i+2],t);
 return function reliefHeight(x,z){
 const u=pin(hX+(eastX*x+eastZ*z)*(3600/100895),stride-2.001);
 const v=pin(hY-(northX*x+northZ*z)*(3600/110773),stride-2.001);
 const a=Math.max(1,u|0),b=Math.max(1,v|0),i=b*stride+a,t=Math.max(0,u-a);
 return cubic(line(i-stride,t),line(i,t),line(i+stride,t),line(i+stride*2,t),Math.max(0,v-b))*.1-datum;
}
}
