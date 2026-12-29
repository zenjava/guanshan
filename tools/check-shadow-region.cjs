// Read back the active atlas with and without the scissor in the same animation
// tick. Inspect packed depth bytes, not a scaled or colour-graded screenshot.
const lab=require('./viewer-lab.cjs'),assert=require('node:assert/strict'),fs=require('node:fs');
lab('shadows',async(page,dir)=>{
 const data=await page.evaluate(async()=>{
   const {sun,renderer,drawShadows,render}=lab;
   const raf=()=>new Promise(requestAnimationFrame);
   const observations=[];
   const canvas=document.querySelector('canvas');
   const key=(code,held)=>canvas.dispatchEvent(new KeyboardEvent(held?'keydown':'keyup',{code,key:code==='Space'?' ':code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
   for(let i=0;i<8;i++)await raf();
   let region;
   const set=renderer.setRenderTarget;
   renderer.setRenderTarget=function(m,...args){if(m===sun.shadow.map&&m?.scissorTest)region=m.scissor.clone();return set.call(this,m,...args)};
   const read=(x,y,w,h)=>{
     const a=new Uint8Array(w*h*4);
     renderer.readRenderTargetPixels(sun.shadow.map,x,y,w,h,a);return a;
   };
   for(const route of ['person','roof']){
     if(route==='roof'){
       location.hash='roof';
       for(let i=0;i<8;i++)await raf();
     }
     key('KeyD',true);key('Space',true);
     let count=0;
     for(let i=0;i<96&&count<6;i++){
       region=null;await raf();
       if(!region||i<3||i%4)continue;
       const {x,y,z:w,w:h}=region;
       const before=read(x,y,w,h);
       renderer.shadowMap.needsUpdate=true;
       render();
       const full=read(x,y,w,h);
       let mismatch=0,lit=0;
       for(let k=0;k<full.length;k+=4){
         if(full[k]!==255)lit++;
         if(before[k]!==full[k]||before[k+1]!==full[k+1]||before[k+2]!==full[k+2]||before[k+3]!==full[k+3])mismatch++;
       }
       observations.push({route,i,x,y,w,h,lit,mismatch});
       if(sun.shadow.map.scissorTest)throw Error('Leaked scissor state');
       count++;
     }
     key('KeyD',false);key('Space',false);
   }
   renderer.setRenderTarget=set;
   return {stats:drawShadows.stats,observations};
 });
 fs.writeFileSync(dir+'/report.json',JSON.stringify(data,null,2));
 console.table(data.observations);console.log(data.stats);
 for(const name of ['person','roof'])assert(data.observations.filter(o=>o.route===name).length>=3,name);
 for(const {mismatch,lit} of data.observations){assert(lit>1000,'empty depth map');assert.equal(mismatch,0)}
}).catch(e=>{console.error(e);process.exitCode=1});
