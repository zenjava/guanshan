// Run the old and new samplers over the exact same generated terrain. An optional
// source folder (a checkout of the old revision) enables a differential check.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const other=process.argv[2],groundFile='src/world/terrain/application/map-ground.js';
const entry=other && !fs.existsSync(path.resolve(other,groundFile))
  ? path.resolve(other,'map-ground.js') : path.resolve(other || '.',groundFile);
const code=require('esbuild').buildSync({stdin:{resolveDir:process.cwd(),contents:`
export {scene,flush,startLandscape} from './src/world/graphics/model.js';
export {garden,ground} from './src/world/terrain/application/land.js';
export {tiles} from './src/world/graphics/surfaces.js';
export {mapGround} from './src/world/terrain/application/map-ground.js';
export {mapGround as original} from ${JSON.stringify(entry)};
`},bundle:true,platform:'node',write:false}).outputFiles[0].text;
const m={exports:{}};new Function('module','require',code)(m,require);
const {tiles,scene,ground,garden,flush,mapGround,original,startLandscape}=m.exports;
for(const k of ['relief','canopy','sapling','understory']){
 const b=zlib.gunzipSync(fs.readFileSync('assets/'+k+'.gz'));
 tiles[k]=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
}
tiles.soil=new (require('three').Texture)();
startLandscape();garden();flush();
const ridge=scene.getObjectByName('真实高程 · 观山村山脊与林地');
if(!ridge?.geometry.index)throw Error('Missing elevation mesh');
console.log('Elevation triangles',ridge.geometry.index.count/3);
const before=performance.now(),old=original(scene,ground),middle=performance.now(),now=mapGround(scene,ground);
console.log('Ground index startup',Math.round(middle-before),Math.round(performance.now()-middle));
let seed=147081;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const coords=[];
for(const r of [40,148,210,418,3600])for(let i=0;i<18000;i++)coords.push([(rand()*2-1)*r,(rand()*2-1)*r]);
for(let i=-15;i<=15;i++)for(let j=-15;j<=15;j++)for(const dx of [-.000001,0,.000001])coords.push([i*32+dx,j*32-dx]);
for(const g of scene.children){
 if(!/^(road|grass|valley-earth)$/.test(g.material?.name)||g.isInstancedMesh)continue;
 const p=g.geometry.attributes.position;
 for(let i=0;i<p.count;i+=13)coords.push([p.getX(i),p.getZ(i)]);
}
let wrong=0;
for(const [x,z] of coords){
 const a=old.ground(x,z),b=now.ground(x,z);
 if(!Number.isFinite(a)||a!==b){if(wrong++<3)console.error('Mismatch at',x,z,a,b)}
}
console.log(coords.length,'ground samples, discrepancies:',wrong);
if(wrong)process.exitCode=1;
for(const [x,z] of [[0,0],[95,73],[195,-111],[428,-215],[1800,550]]){
 const route=Array.from({length:12000},(_,i)=>[x+i*.0005,z+Math.sin(i*.01)]);
 function run(s){
   let sum=0;const t=performance.now();
   for(const p of route)sum+=s.ground(p[0],p[1]);
   if(!Number.isFinite(sum))throw Error('Non-finite result');
   return performance.now()-t;
 }
 const med=s=>Array.from({length:5},()=>run(s)).sort((a,b)=>a-b)[2];
 const a=med(old),b=med(now);
 console.log(x,z,a.toFixed(2),b.toFixed(2),(a/b).toFixed(2)+'x')
}
