const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const {buildSync}=require('esbuild');
const fixture={exports:{}};
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:`
 export {species} from './src/world/ocean/domain/ecosystem.js'
 export {decodeMarine,marineBatch} from './src/features/ocean/rendering/marine-pack.js'
`},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;
new Function('module','exports','require',code)(fixture,fixture.exports,require);
const {species,decodeMarine,marineBatch}=fixture.exports;
global.Image=class {async decode(){}};
(async()=>{
 const bytes=Uint8Array.from(gunzipSync(readFileSync('assets/marine.pack')));
 const book=await decodeMarine(bytes);
 assert.equal(Object.keys(book).length,29);
 assert.equal(new Set(Object.values(book).map(item=>item.id)).size,29);
 for(const s of species){
   const item=book[s.name];
   assert.equal(item.L,s.size,s.name);
   assert.equal(item.levels.length,3);
   let triangles=0;
   for(let level=0;level<3;level++){
     const mesh=marineBatch(item,s,level,{value:0});
     const g=mesh.geometry;
     assert.ok(g.index.count/3>triangles,s.name);
     triangles=g.index.count/3;
     assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
     for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
     assert.equal(g.attributes.motion.count,s.count);
     g.computeBoundingBox();
     if(s.name==='蓝鲸')assert.ok(g.boundingBox.max.x-g.boundingBox.min.x>26);
   }
 }
 console.log('29 marine species, 87 meshes passed');
})().catch(e=>{console.error(e);process.exitCode=1});
