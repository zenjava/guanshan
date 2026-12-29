// Projected from WGS84 at the estimated site centre. PixelIsPoint for GLO-30,
// PixelIsArea for WorldCover. Local offsets are in metres. No vertical exaggeration.
import {replaceNearHome} from './heritage-neighbors.js';
import {heritageOccupied} from './heritage-ground.js';
import {roadOccupied} from './village-roads.js';
import {schoolOccupied} from './schoolyard.js';
import {courtOccupied} from './court.js';
import {tiles} from './surfaces.js';
import {eastX,eastZ,northX,northZ,site} from './site.js';
export const datum=417;
const stride=304,cc=1024;
const hX=(site.longitude-118)*3600-1024,hY=(26-site.latitude)*3600-3072-115;
const cX=(site.longitude-117)*12000-15360,cY=(27-site.latitude)*12000-22528;
let grid,cover;
function ensure(){
 if(grid)return true;
 if(!tiles.relief)return false;
 grid=new Uint16Array(tiles.relief,0,stride*stride);
 cover=new Uint8Array(tiles.relief,stride*stride*2,cc*cc);
 return true;
}
const pin=(x,max)=>Math.min(max,Math.max(0,x));
function cubic(a,b,c,d,t){
 const q=(c-a)*.5,r=(d-b)*.5,l=c-b;
 return b+t*(q+t*(3*l-2*q-r+t*(q+r-2*l)));
}
const line=(i,t)=>cubic(grid[i-1],grid[i],grid[i+1],grid[i+2],t);
export function reliefHeight(x,z){
 if(!ensure())return 0;
 const u=pin(hX+(eastX*x+eastZ*z)*(3600/100895),stride-2.001);
 const v=pin(hY-(northX*x+northZ*z)*(3600/110773),stride-2.001);
 const a=Math.max(1,u|0),b=Math.max(1,v|0),i=b*stride+a,t=Math.max(0,u-a);
 return cubic(line(i-stride,t),line(i,t),line(i+stride,t),line(i+stride*2,t),Math.max(0,v-b))*.1-datum;
}
export const coverUV=(x,z)=>[(cX+(eastX*x+eastZ*z)*(12000/100895))/cc,(cY-(northX*x+northZ*z)*(12000/110773))/cc];
export function landType(x,z){
 if(!ensure())return 10;
 const [a,b]=coverUV(x,z);
 return cover[(pin(b*cc,cc-1)|0)*cc+(pin(a*cc,cc-1)|0)];
}
export function coverPixels(){return ensure()?cover:null}
export function footprintRings(){
 if(!ensure())return [];
 const raw=new Uint8Array(tiles.relief,stride*stride*2+cc*cc);
 return JSON.parse(new TextDecoder().decode(raw)).map(poly=>poly.map(([e,n])=>[(e*eastX+n*northX)/10,(e*eastZ+n*northZ)/10]))
   .filter(r=>{
     if(replaceNearHome(r))return true;
     const inside=(x,z)=>courtOccupied(x,z,2.5)||schoolOccupied(x,z,2.5)||heritageOccupied(x,z,2.28);
     let x=0,z=0;
     for(let j=0;j<r.length;j++){
       const [a,b]=r[j],[c,d]=r[(j+1)%r.length];
       if(inside(a,b)||inside(.5*(a+c),.5*(b+d)))return false;
       x+=a/r.length;z+=b/r.length;
     }
     return !inside(x,z)&&!roadOccupied(x,z,1);
   });
}
