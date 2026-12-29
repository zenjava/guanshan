// Offline arithmetic over completed Chrome extension recordings. No browser,
// optional drivers, simulator or game modules are loaded by this script.
// node tools/arena-summary.cjs <old> <current> <first timestamp> <last timestamp>
const fs=require('node:fs');
const [base,current,start,end]=process.argv.slice(2);
if(![base,current].every(v=>/^[a-f0-9]{12}$/.test(v))||!(+start<=+end))throw Error('Pass both version tags and the recorded interval.');
const round=v=>v==null?null:+v.toFixed(2);
const sorted=items=>items.slice().sort((a,b)=>a-b);
const median=items=>{
  if(!items.length)return null;
  const a=sorted(items), i=a.length>>1;
  return a.length%2?a[i]:(a[i-1]+a[i])/2;
};
const pct=(a,q)=>a.length?sorted(a)[Math.ceil(q*a.length)-1]:null;
const sum=(items,key)=>items.reduce((n,r)=>n+(r[key]||0),0);
const records=[];
for(const tag of [base,current]){
  const dir='checks/arena/frames-'+tag;
  for(const name of fs.readdirSync(dir)){
    const file=/^(turn|burst|rapid|single)-(\d+)\.json$/.exec(name);
    if(!file||+file[2]<+start||+file[2]>+end)continue;
    const batch=JSON.parse(fs.readFileSync(dir+'/'+name));
    for(const [index,run] of batch.all.entries()){
      const {rows,objects}=run.profile;
      if(batch.version!==tag||run.frames!==180||rows.length!==run.frames||rows.some(r=>r.present!==1)||
        Object.keys(objects).length)throw Error('Incompatible record: '+name);
      records.push({tag,mode:batch.mode,name,index,time:+file[2],run,rows});
    }
  }
}
records.sort((a,b)=>a.time-b.time||a.index-b.index);
const sample=(batch)=>{
  const rows=batch.flatMap(b=>b.rows),ms=rows.map(r=>r.ms);
  const slow=rows.filter(r=>r.ms>1000/30),shots=rows.filter(r=>r.shot);
  const onTurn=rows.filter(r=>r.action==='KeyR').map(r=>r.ms);
  const reads=rows.filter(r=>r.readPixels||r.getBufferSubData)
      .map(r=>(r.readPixelsMs||0)+(r.getBufferSubDataMs||0));
  return {rounds:batch.length,frames:rows.length,
    fpsMedian:round(median(batch.map(b=>b.run.fps))),fpsAggregate:round(1000*rows.length/sum(rows,'ms')),
    p95Median:round(median(batch.map(b=>b.run.p95))),p95:round(pct(ms,.95)),p99:round(pct(ms,.99)),
    max:Math.max(...ms),over33:slow.length,over50:ms.filter(t=>t>50).length,slowFiring:sum(slow,'shot'),
    shots:sum(rows,'shot'),redShots:sum(rows,'red'),shotMedian:round(median(shots.map(r=>r.ms))),
    shotP95:round(pct(shots.map(r=>r.ms),.95)),depthMedian:round(median(reads)),depthP95:round(pct(reads,.95)),
    queued:sum(rows,'pack'),fromQueue:sum(rows,'getBufferSubData'),direct:sum(rows,'readPixels'),
    turns:onTurn.length,turnP95:round(pct(onTurn,.95)),switches:rows.filter(r=>r.action==='KeyV').length,
    triangles:Math.round(sum(rows,'triangles')/rows.length),programs:sum(rows,'linkProgram')};
};
const result={base,current,start,end,
  buffer:[...new Set(records.map(x=>x.run.buffer.join('x')))],
  comparisons:{},sessions:records.map(({tag,name,index,mode,run,rows})=>({
    tag,name,index:index+1,mode,opponents:run.opponents,frames:run.frames,fps:round(run.fps),
    p95:round(run.p95),max:round(run.max),slow:run.profile.summary.slow,shots:sum(rows,'shot'),
    redShots:sum(rows,'red'),travel:round(run.travel),turns:run.profile.summary.turns
  }))};
for(const selection of ['12:burst','12:rapid','12:turn','12:single','12:all','8:rapid','16:rapid']){
  const [n,mode]=selection.split(':');
  const groups=[base,current].map(tag=>records.filter(r=>r.tag===tag&&r.run.opponents===+n&&(mode==='all'||r.mode===mode)));
  if(!groups[0].length||!groups[1].length)continue;
  const [old,now]=groups.map(sample);
  result.comparisons[selection]={old,now,fpsChange:round(100*(now.fpsMedian/old.fpsMedian-1)),
      p95Change:round(100*(now.p95/old.p95-1)),lessTriangles:round(100*(1-now.triangles/old.triangles))};
}
console.log(JSON.stringify(result,null,2));
