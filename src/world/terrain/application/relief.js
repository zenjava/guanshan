// Projected from WGS84 at the estimated site centre. PixelIsPoint for GLO-30,
// PixelIsArea for WorldCover. Local offsets are in metres. No vertical exaggeration.
import {replaceNearHome} from '../../village/rendering/heritage-neighbors.js';
import {heritageOccupied} from '../../village/rendering/heritage-ground.js';
import {roadOccupied} from '../rendering/village-roads.js';
import {schoolOccupied} from '../../village/rendering/schoolyard.js';
import {courtOccupied} from '../../../features/basketball/rendering/court.js';
import {tiles} from '../../graphics/surfaces.js';
import {eastX,eastZ,northX,northZ,site} from '../../village/domain/site.js';
import {elevationGrid,stride} from '../domain/elevation-grid.js';
export {datum} from '../domain/elevation-grid.js';
const cc=1024;
const cX=(site.longitude-117)*12000-15360,cY=(27-site.latitude)*12000-22528;
let grid,cover;
function ensure(){
 if(grid)return true;
 if(!tiles.relief)return false;
 grid=elevationGrid(tiles.relief);
 cover=new Uint8Array(tiles.relief,stride*stride*2,cc*cc);
 return true;
}
const pin=(x,max)=>Math.min(max,Math.max(0,x));
export function reliefHeight(x,z){return ensure()?grid(x,z):0}
export const coverUV=(x,z)=>[(cX+(eastX*x+eastZ*z)*(12000/100895))/cc,(cY-(northX*x+northZ*z)*(12000/110773))/cc];
export function landType(x,z){
 if(!ensure())return 10;
 const [a,b]=coverUV(x,z);
 return cover[(pin(b*cc,cc-1)|0)*cc+(pin(a*cc,cc-1)|0)];
}
export function coverPixels(){return ensure()?cover:null}
// Buildings, woodland, collision and bamboo consume the same outlines.
// Keep their coordinates read-only; roof winding uses a private copy.
let footprints;
export function footprintRings(){
 if(!ensure())return [];
 if(footprints)return footprints;
 const raw=new Uint8Array(tiles.relief,stride*stride*2+cc*cc);
 footprints=JSON.parse(new TextDecoder().decode(raw)).map(poly=>poly.map(([e,n])=>[(e*eastX+n*northX)/10,(e*eastZ+n*northZ)/10]))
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
 return footprints;
}
