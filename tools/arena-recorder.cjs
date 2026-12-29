// Injected by the local Chrome-extension fixture only. The standalone page
// never records input or sends requests. Do not call gl.finish() for timing.
module.exports = function recorder(){
  const proto=WebGL2RenderingContext.prototype;
  let sample, rows=[], width=0, mesh, material, objects={}, notifyDraw, marked;
  function add(name,amount=1){
    if(sample)sample[name]=(sample[name]||0)+amount;
  }
  const viewport=proto.viewport,bind=proto.bindFramebuffer;
  let screen=true;
  proto.bindFramebuffer=function(type,fbo){
    if(type!==this.READ_FRAMEBUFFER)screen=!fbo;
    return bind.call(this,type,fbo);
  };
  proto.viewport=function(x,y,w,h){
    width=w;
    return viewport.call(this,x,y,w,h);
  };
  // Use the actual start and end of the game step. A task that merely
  // checks a GPU fence is not a new game frame.
  for(const api of ['readPixels','getBufferSubData','linkProgram','getProgramParameter','texImage2D','bufferData','fenceSync','clientWaitSync']){
    const base=proto[api];
    proto[api]=function(){
      if(!sample)return base.apply(this,arguments);
      const read=api==='readPixels'&&typeof arguments[6]==='number'?'pack':api;
      const t=performance.now();
      const result=base.apply(this,arguments);
      add(read+'Ms',performance.now()-t);
      add(read);
      return result;
    };
  }
  addEventListener('guanshan-attack',()=>add('shot'));
  addEventListener('guanshan-duel',e=>{if(e.detail.name==='red')add('red')});
  window.arenaRecorder={
    reset(){rows=[];sample=null;objects={}},
    object(m,mat){mesh=m;material=mat},
    ray(model,query,out){
      const start=performance.now();
      model.raycast(query,out);
      add(model.isSkinnedMesh?'skinMs':'propMs',performance.now()-start);
    },
    at(key){
      if(!sample)return;
      const now=performance.now();
      if(!key){marked=now;sample.start=now;return}
      if(key==='cpu'){sample.cpu=now-sample.start;delete sample.start;return}
      sample[key]=now-marked;
      marked=now;
    },
    rendered(){return new Promise(resolve=>{notifyDraw=resolve})},
    begin(frame,action){sample={frame,action,ms:0,cpu:0,draws:0,triangles:0,shadow:0}},
    draw(count){
      // The last, full-width postprocess pass targets the default framebuffer.
      // Resolve after the entire render call has returned.
      if(notifyDraw&&screen&&count===2){
        const resolve=notifyDraw;
        notifyDraw=null;
        queueMicrotask(resolve);
      }
      if(sample){
        if(screen&&count===2)add('present');
        sample.draws++;
        sample.triangles+=count;
        if(width===4096||width===2048)sample.shadow+=count;
        if(mesh&&[31,73,105,158].includes(sample.frame)){
          const bag=objects[sample.frame]??={};
          const label=(width===4096||width===2048?'depth ':'')+
            (mesh.name||material.name||mesh.parent?.name||material.type)+
            ' '+(mesh.isInstancedMesh?'I':mesh.geometry?.isInstancedBufferGeometry?'B':'');
          bag[label]=(bag[label]||0)+count;
        }
      }
    },
    end(ms){
      sample.ms=ms;
      for(const k in sample)if(typeof sample[k]==='number')sample[k]=+sample[k].toFixed(3);
      rows.push(sample);
      sample=null;
    },
    result(){
      if(rows.some(r=>r.present!==1))throw Error('帧计数与最终绘制次数不符');
      const times=rows.map(s=>s.ms);
      const shots=rows.filter(s=>s.shot);
      const total=(k,list=rows)=>list.reduce((n,s)=>n+(s[k]||0),0);
      const slow=rows.filter(s=>s.ms>33.3334),turns=rows.filter(s=>s.action==='KeyR');
      const max=items=>Math.max(0,...items.map(s=>s.ms));
      const peak=rows.reduce((a,s)=>s.ms>a.ms?s:a);
      const round=n=>+n.toFixed(2);
      const sync=total('readPixelsMs')+total('getBufferSubDataMs');
      return {summary:{
        slow:slow.length,slowShots:total('shot',slow),turns:turns.length,
        turnMax:round(max(turns)),peak:peak.frame,shotMax:round(max(shots)),
        read:total('readPixels'),readMs:round(sync),pack:total('pack'),
        programs:total('linkProgram'),avgCpu:round(total('cpu')/rows.length),
        triangles:Math.round(total('triangles')/times.length),
        shadow:Math.round(total('shadow')/times.length),
        polls:total('clientWaitSync'),maxReadMs:round(Math.max(...rows.map(s=>(s.readPixelsMs||0)+(s.getBufferSubDataMs||0))))
      },rows,objects};
    }
  };
};
