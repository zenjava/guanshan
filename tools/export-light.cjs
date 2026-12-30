// Geometry and coarse diffuse reflectances for the offline light transport pass.
const fs=require('node:fs');
const src=require('esbuild').buildSync({
 stdin:{contents:"export {mountFanzai} from './src/world/village/rendering/fanzai.js';export {garden} from './src/world/terrain/application/land.js';export {scene,flush} from './src/world/graphics/model.js';",resolveDir:process.cwd()},
 bundle:true,write:false,platform:'node',
}).outputFiles[0].text;
const moduleOut={exports:{}};
new Function('module','require',src)(moduleOut,require);
const {mountFanzai,garden,scene,flush}=moduleOut.exports;
const raw=require('zlib').gunzipSync(fs.readFileSync('assets/fanzai.gz'));
mountFanzai(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));garden();flush();scene.updateMatrixWorld();
const reflectances={
 fanBond:[.38,.106,.055],fanPillar:[.46,.44,.42],fanTile:[.33,.32,.29],fanClay:[.55,.48,.44],
 brick:[.39,.12,.058],smoked:[.26,.08,.036],timber:[.41,.26,.127],
 plaster:[.52,.45,.4],grain:[.607,.578,.536],pillar:[.49,.474,.442],
 slab:[.54,.49,.46],pave:[.51,.49,.45],slateTile:[.185,.177,.146],
 rock:[.18,.166,.136],stone:[.22,.216,.18],step:[.45,.437,.383],road:[.56,.54,.5],field:[.086,.157,.051],
};
const stream=fs.openSync('checks/light-tris.bin','w');
const stats={};
let count=0;
for(const m of scene.children){
 const tag=m.material?.name;
 if(!m.isMesh||!tag||['leaf','ivy','bark','weed'].includes(tag))continue;
 const g=m.geometry,p=g.attributes.position.array,c=g.attributes.color?.array,idx=g.index?.array;
 if(!idx||!c)continue;
 const rgb=reflectances[tag]||[.68,.68,.68];
 let values=[];
 for(let j=0;j<idx.length;j+=3){
  let a=idx[j]*3,b=idx[j+1]*3,d=idx[j+2]*3;
  if(Math.abs(p[a])>26||Math.abs(p[a+2])>28)continue;
  const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2];
  const X=p[d]-p[a],Y=p[d+1]-p[a+1],Z=p[d+2]-p[a+2];
  const area=Math.hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X);
  if(area<.00165)continue;
  for(let u of [a,b,d])values.push(p[u],p[u+1],p[u+2]);
  for(let k=0;k<3;k++)values.push(Math.min(.82,c[a+k]*rgb[k]));
  count++;
  stats[tag]=(stats[tag]||0)+1;
 }
 fs.writeSync(stream,Buffer.from(new Float32Array(values).buffer));
}
fs.closeSync(stream);console.log('lighting triangles',count,stats)
