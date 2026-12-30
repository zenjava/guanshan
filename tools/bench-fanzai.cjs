// Compare the old procedural build and the offline CAD pack. Each trial
// creates fresh module state before the clock starts, including the old RNG.
// No WebGL upload or browser-side paint of the three inscriptions is timed.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),esbuild=require('esbuild');
const assert=require('node:assert/strict');
const [baseline,times='13',output='checks/sculta/house.json']=process.argv.slice(2);
if(!baseline||+times<3||+times%2!==1)throw Error('Pass the old source folder and an odd trial count >=3.');
function prepare(dir,file,method){
 const base=fs.existsSync(path.resolve(dir,'src/world/village/rendering',file+'.js'))?'./src/world/village/rendering/':'./';
 const model=base==='./'?'./model.js':'./src/world/graphics/model.js';
 const code=esbuild.buildSync({
   stdin:{resolveDir:path.resolve(dir),contents:
    'export {'+method+' as mount} from "'+base+file+'.js";export {scene,rnd} from "'+model+'";'+
      (file==='fanzai'?'export {prepareFanzai} from "'+base+'fanzai-pack.js";':'')},
   external:['three','cannon-es'],bundle:true,platform:'node',write:false}).outputFiles[0].text;
 const setup=new Function('module','require',code);
 return ()=>{const mod={exports:{}};setup(mod,require);return mod.exports};
}
const before=prepare(baseline,'house','buildHouse'),after=prepare('.','fanzai','mountFanzai');
const blob=fs.readFileSync('assets/fanzai.gz'),encoded=blob.toString('base64');
function run(loader,decode){
 const {scene,rnd,mount,prepareFanzai}=loader();
 global.gc?.();
 const start=performance.now();
 const packed=decode&&Buffer.from(encoded,'base64');
 const read=performance.now();
 const raw=decode&&zlib.gunzipSync(packed);
 const data=raw&&(raw.byteOffset===0&&raw.buffer.byteLength===raw.length?raw.buffer:raw.buffer.slice(raw.byteOffset,raw.length+raw.byteOffset));
 if(decode)prepareFanzai(data);
 const unpacked=performance.now();
 mount(data);
 const end=performance.now(),next=rnd()*4294967296;
 const stats={base64:read-start,inflate:unpacked-read,attach:end-unpacked,total:end-start,meshes:scene.children.length,
  triangles:scene.children.reduce((s,m)=>s+m.geometry.index.count/3,0),next};
 assert(stats.triangles>200000);scene.clear();return stats;
}
const test={trials:+times,bytes:blob.length,node:process.version,legacy:[],sculta:[]};
for(let j=0;j<+times+2;j++){
 const a=j%2?run(after,true):run(before,false),b=j%2?run(before,false):run(after,true);
 assert.equal(a.next,b.next,'Random state leaked past the building');
 if(j>1){test.legacy.push(j%2?b:a);test.sculta.push(j%2?a:b)}
}
const median=arr=>Object.fromEntries(Object.keys(arr[0]).map(k=>[k,arr.map(o=>o[k]).sort((x,y)=>x-y)[arr.length>>1]]));
const old=median(test.legacy),current=median(test.sculta);
test.summary={old,current,attachRatio:old.attach/current.attach,includingDecode:old.total/current.total};
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,JSON.stringify(test,null,2)+'\n');console.log(test.summary);
