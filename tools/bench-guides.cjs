// Compare acquiring one visible guide per stop at the entrance of each house.
// No rendering here. Real frame times remain in the separate scene-speed test.
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright-core');
const label=process.argv[2]||'current';
if(!/^[a-z0-9-]+$/.test(label))throw Error('label');
const dir='checks/sculta/guide-bench';fs.mkdirSync(dir,{recursive:true});
const code=require('esbuild').buildSync({stdin:{resolveDir:process.cwd(),contents:`
import * as T from 'three';
import {tiles} from './src/world/graphics/surfaces.js';
import {createVisitor} from './src/features/player/rendering/walker-visitor.js';
import {hostModels} from './src/features/tour/rendering/heritage-host-model.js';
import {sites} from './src/features/tour/application/tour-places.js';
import {stories} from './src/features/tour/domain/heritage-host-stories.js';
window.run=async()=>{
 const player=createVisitor({}).mesh;
 const answers=[];
 const scene=new T.Scene();
 const hosts=sites.map((site,index)=>({site,index,story:stories[site.id],node:scene,
     height:.941+.029*Math.cos(index*1.61),baseYaw:0,position:new T.Vector3()}));
 tiles['guide-faces']=new T.Texture();
 tiles['guide-linen']=new T.Texture();
 for(let i=0;i<5;i++){
   const at=performance.now();
   const people=hostModels(player);
   const init=performance.now()-at,times=[];
   for(let j=0;j<3;j++)for(const host of hosts){
     const start=performance.now();
     const a=people.acquire(host);
     const dt=performance.now()-start;
     if(!a.hair||!a.model.parent)throw Error('incomplete');
     times.push(dt);
     people.release(host);
   }
   answers.push({init,times});people.dispose();
   await new Promise(requestAnimationFrame);
 }
 return answers;
}`},bundle:true,write:false,minify:true,target:'es2020'}).outputFiles[0].text;
fs.writeFileSync(dir+'/'+label+'.js',code);
(async()=>{
 const br=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
 const page=await br.newPage({offline:true});
 const median=a=>a.slice().sort((a,b)=>a-b)[Math.floor(a.length/2)];
 for(const id of [process.argv[3],label].filter(Boolean)){
   await page.setContent('<body></body>');
   await page.addScriptTag({content:fs.readFileSync(dir+'/'+id+'.js','utf8')});
   const data=await page.evaluate(()=>window.run());
   const first=data.map(r=>r.times.slice(0,23).reduce((a,b)=>a+b,0));
   const warm=data.map(r=>r.times.slice(23).reduce((a,b)=>a+b,0)/2);
   const p95=data.map(r=>[...r.times.slice(23)].sort((a,b)=>a-b)[43]);
   const summary={init:median(data.map(d=>d.init)),entry:median(data.map(d=>d.times[0])),
     tour:median(first),revisit:median(warm),p95:median(p95)};
   console.log(id,summary);
   fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify({data,summary},null,2));
 }
 }finally{await br.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
