// Usage: node tools/scene-summary.cjs ref1,opt1 ref2,opt2 ref3,opt3
const fs=require('node:fs'),assert=require('node:assert/strict');
const dest='checks/sculta/';
const pairs=process.argv.slice(2).map(row=>row.split(','));
const read=name=>JSON.parse(fs.readFileSync(dest+name+'/performance.json','utf8'));
const median=arr=>{
 const a=[...arr].sort((a,b)=>a-b);
 return (a[Math.floor((a.length-1)/2)]+a[a.length>>1])*.5;
};
const round=x=>Math.round(x*100)/100;
const old=pairs.map(p=>read(p[0])),current=pairs.map(p=>read(p[1]));
for(const d of [...old,...current]){
 assert.deepEqual(d.errors,[]);assert.deepEqual(d.viewport,old[0].viewport);
 assert.equal(d.width,old[0].width);assert.equal(d.height,old[0].height);
 assert.equal(d.gpu,old[0].gpu);assert(d.scenes.run.motion.travel>1);
 assert.deepEqual(Object.keys(d.scenes),Object.keys(old[0].scenes));
 for(const k of Object.keys(d.scenes)){
   assert.equal(d.scenes[k].frames,old[0].scenes[k].frames);
   assert.equal(d.scenes[k].mode,old[0].scenes[k].mode);
 }
}
function aggregate(runs){
 const start={};
 for(const name of ['readyMs','firstRafMs','glAt','glInitMs','domMs','afterContextMs']){
    const values=runs.map(r=>r[name]);
    start[name]={values,median:median(values)};
 }
 const scenes={};
 for(const route of Object.keys(runs[0].scenes)){
   const all=runs.map(r=>r.scenes[route]),get=key=>median(all.map(s=>s[key]));
   const result={fps:get('fps'),ms:get('ms'),median:get('median'),p95:get('p95')};
   // Draw counts are a diagnostic after timing. Shadows are updated
   // intermittently, so report both the minimum and maximum, never a mean.
   for(const key of ['calls','tris']){
     const values=all.flatMap(x=>x.counts.map(c=>c[key]));
     result[key]=[Math.min(...values),Math.max(...values)];
   }
   if(route==='orbit')result.turn={median:median(all.map(x=>x.turnMs.median)),p95:median(all.map(x=>x.turnMs.p95))};
   scenes[route]=result;
 }
 return {start,scenes};
}
const before=aggregate(old),after=aggregate(current),delta={};
for(const route of Object.keys(before.scenes)){
 const a=before.scenes[route],b=after.scenes[route];
 delta[route]={fpsWas:a.fps,fps:b.fps,gainPercent:round(100*(b.fps/a.fps-1)),oldP95:a.p95,p95:b.p95,
   minTrianglesWas:a.tris[0],minTriangles:b.tris[0]};
}
console.table(delta);
console.log(before.start,after.start,'orbit input',before.scenes.orbit.turn,after.scenes.orbit.turn);
fs.writeFileSync(dest+'comparison.json',JSON.stringify({pairs,width:old[0].width,height:old[0].height,gpu:old[0].gpu,
   framesPerTrial:old[0].scenes.orbit.frames,before,after,delta},null,2)+'\n');
