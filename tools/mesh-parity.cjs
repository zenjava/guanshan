// Differential check for the typed geometry builder. Only the model module
// changes. Compare all draw attributes, instance positions and support spans.
const fs=require('fs'),assert=require('node:assert/strict'),path=require('path'),zlib=require('zlib');
const esbuild=require('esbuild'),{createHash}=require('node:crypto');
const [before='checks/sculta/model-before-buffer.js',after='src/world/graphics/model.js']=process.argv.slice(2);
async function measure(source){
 const bundle=await esbuild.build({stdin:{contents:`
   export {scene,flush,startLandscape,rnd} from './src/world/graphics/model.js';
   export {garden} from './src/world/terrain/application/land.js';
   export {tiles} from './src/world/graphics/surfaces.js';
 `,resolveDir:process.cwd()},bundle:true,platform:'node',write:false,plugins:[{name:'shape',setup(b){
    b.onLoad({filter:/\/model\.js$/},()=>({contents:fs.readFileSync(source,'utf8'),resolveDir:path.dirname(path.resolve(source)),loader:'js'}));
 }}]});
 const out={exports:{}};new Function('module','require',bundle.outputFiles[0].text)(out,require);
 const {scene,flush,startLandscape,rnd,garden,tiles}=out.exports;
 for(const name of ['relief','understory','canopy','sapling','plantLevels']){
   const b=zlib.gunzipSync(fs.readFileSync('assets/'+name+'.gz'));
   tiles[name]=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
 }
 const T=require('three');
 for(const name of fs.readdirSync('assets'))if(name.endsWith('.webp'))tiles[name.slice(0,-5)]=new T.Texture();
 global.gc?.();
 const t=performance.now();startLandscape();garden();flush();
 const ms=performance.now()-t;
 let objects=0,triangles=0,bytes=0;
 const hashes=[];
 scene.traverse(m=>{
   if(!m.isMesh)return;
   const g=m.geometry,h=createHash('sha256');
   const arr=[g.index,...Object.values(g.attributes),m.instanceMatrix,m.instanceColor];
   for(const a of arr)if(a){h.update(a.array);bytes+=a.array.byteLength}
   h.update(JSON.stringify([g.groups,m.userData.roofs,m.material.name,m.position.toArray(),m.scale.toArray(),m.rotation.toArray()]));
   triangles+=(g.index||g.attributes.position).count/3;
   hashes.push(h.digest('hex'));objects++;
 });
 const hash=createHash('sha256').update(hashes.join('')).digest('hex');
 console.log(source,JSON.stringify({objects,triangles,bytes,hash,ms:ms.toFixed(1)}));
 return {hashes,next:rnd()};
}
(async()=>{
 const a=await measure(before),b=await measure(after);
 assert.equal(a.hashes.length,b.hashes.length);
 for(let i=0;i<a.hashes.length;i++)assert.equal(a.hashes[i],b.hashes[i],'mismatch in mesh '+i);
 assert.equal(a.next,b.next);console.log('All mesh digests and the next seed match');
})().catch(e=>{console.error(e);process.exitCode=1});
