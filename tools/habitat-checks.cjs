// Served only by the local browser-extension fixture. The checks enter
// through public scene links, then read the game's existing inspect report.
module.exports=function habitatChecks(){
  const params=new URLSearchParams(location.search);
  if(!params.has('habitat'))return;
  const frame=document.querySelector('iframe'),w=frame.contentWindow;
  const panel=document.createElement('div'), output=document.createElement('pre');
  panel.style.cssText='display:flex;flex-wrap:wrap;gap:4px;padding:4px 8px;align-items:center';
  output.id='habitat-report';
  output.style.cssText='font:13px system-ui;white-space:pre-wrap;margin:2px 8px';
  document.querySelector('nav').hidden=true;
  document.body.prepend(panel);
  frame.after(output);
  let busy=false,stop=false;
  const snap=()=>w.villageStatus();
  const pause=()=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('画面尚未就绪')),18000);
    w.requestAnimationFrame(()=>{clearTimeout(timer);resolve()});
    w.wakeFrames(1);
  });
  const frameStatus=()=>{
    const s=snap(),g=s.wildlife, t=g.targets.filter(a=>a.huntable), {center,radius,area,food}=g.range;
    const types=new Map(),outside=[],bad=[];
    for (const a of t){
      types.set(a.name,(types.get(a.name)||0)+1);
      if(!a.point.every(Number.isFinite))bad.push(a.id);
      if(Math.hypot(a.point[0]-center.x,a.point[2]-center.z)>radius+.000001)outside.push(a.id);
    }
    const gl=w.document.querySelector('canvas').getContext('webgl2');
    if(outside.length||bad.length||w.sceneErrors.length||gl.isContextLost()||gl.getError()) {
      throw Error(JSON.stringify({outside,bad,errors:w.sceneErrors}));
    }
    return {s,g,t,types,food,area,radius};
  };
  function detail(){
    const {s,g,t,types,food,area,radius}=frameStatus();
    const pos=s.character;
    const times=[...t].sort((a,b)=>Math.hypot(a.point[0]-pos.x,a.point[2]-pos.z)-Math.hypot(b.point[0]-pos.x,b.point[2]-pos.z));
    output.textContent=[
      w.location.hash+'  '+area.toFixed(2)+' ㎡ · '+radius.toFixed(3)+' m · '+t.length+' 只 / '+types.size+' 种 · '+s.gear.kind+' · 玩家得分 '+g.score+' · 肉 '+g.meat+' · 倒地 '+g.drops.length+' · '+(s.time||0).toFixed(1)+' s',
      [...types].map(([name,n])=>name+n).join(' '),
      '自然捕食 '+food.kills+' '+food.events.map(e=>e.hunter+'→'+e.prey).join(' · '),
      food.hunters.map(h=>h.id.split('-').slice(1).join('-')+' '+h.state+' '+h.hunger+(h.prey?'→'+h.prey:'')).join(' / '),
      '鳄鱼游动 '+t.filter(a=>a.species==='croc').map(a=>a.swim.toFixed(2))+' · 近处 '+times.slice(0,5).map(a=>a.name).join(' ')+' · 越界与渲染错误 0',
      '三角形 '+[...types.keys()].map(name=>name+t.find(a=>name===a.name).triangles).join(' '),
      '玩家点位 '+JSON.stringify(pos)+' · 最近交互 '+JSON.stringify(s.gear.last),
    ].join('\n');
  }
  function button(name,action,always=false){
    const b=document.createElement('button');b.textContent=name;panel.appendChild(b);
    b.onclick=async()=>{
      if(always){stop=true;return}
      if(busy)return;
      busy=true;stop=false;
      try{await action()}catch(e){output.textContent='核对失败 '+e.message}
      finally{busy=false}
    };
  }
  async function route(id){
    if(id==='camp')w.location.hash='hunt';
    else w.location.hash='hunt-'+id;
    for(let i=0;i<4;i++)await pause();
  }
  const keys=['elephant','giraffe','rhino','zebra','gazelle','lion','leopard','croc','deer','fox','ibex','badger','ringneck','quail','camp'];
  // A click in the outer document blurs the input frame and cancels
  // projectiles. Wake the test from the real in-game attack event instead.
  frame.addEventListener('load',()=>w.addEventListener('guanshan-attack',()=>w.wakeFrames(24)));
  for(const id of ['snow-needles','snow-pines','snow-forest','snow-pines-fall','snow-needles-storm','plant-peach','plant-osmanthus','plant-persimmon','plant-grass-medium-02','plant-shrub-02','plant-fern-02','plant-sakura','plant-canola','plant-bamboo','sakura-flower','high-fall','second-fall','third-fall','fourth-fall','plunge','falls','brook','inlet','pond']){
    button(id,async()=>{
      w.location.hash=id;
      for(let i=0;i<6;i++)await pause();
      output.textContent=w.location.hash+' · '+(w.sceneErrors?.join(' / ')||'无异常');
    });
  }
  button('动物核对',detail);
  button('逐站核对',async()=>{
    const lines=[];
    const order=keys.slice();
    if(w.location.hash==='#hunt-'+order[0])order.push(order.shift());
    for(const key of order) {
      if(stop)break;
      await route(key);
      const {s,t}=frameStatus(),pos=s.character;
      if(!s.gear.aiming||!s.wildlife.nearCamp)throw Error(key+' 落点或瞄准异常');
      const a=t.find(a=>a.species===(key==='camp'?'pig':key));
      if(!a?.visible&&!t.some(b=>a?.species===b.species&&b.visible))throw Error(key+' 没有目标');
      const d=Math.hypot(a.point[0]-pos.x,a.point[2]-pos.z);
      lines.push(key+' '+d.toFixed(1)+'m');
      output.textContent=lines.length+' / '+keys.length+' · '+lines.join('  ');
    }
    if(!stop)output.textContent+=' · 逐站通过';
  });
  button('观察食物链',async()=>{
    for(let i=0;i<215&&!stop;i++){await pause();if(i%12===0){detail();output.textContent+='\n正在观察 '+i}}
    detail();
  });
  button('停止观察',null,true);
  for(const key of keys)button(key,async()=>{await route(key);detail()});
  button('核对展位',async()=>{
    const rows=[...w.document.querySelectorAll('#plant-index [data-plant]')];
    if(!rows.length)throw Error('需先进入植物展');
    for(const [i,row] of rows.entries()){
      if(stop)break;
      row.click();
      for(const action of ['wide','walk','close']) {
        const lens=w.document.querySelector('#plant-gallery [data-view="'+action+'"]');
        if(!lens||lens.hidden)throw Error(row.dataset.plant+' 缺少取景 '+action);
        lens.click();
        for(let n=0;n<8;n++)await pause();
        if(lens.getAttribute('aria-pressed')!=='true')throw Error(row.dataset.plant+' 取景未生效 '+action);
        frameStatus();
        if(!snap().eye||Object.values(snap().eye).some(n=>!Number.isFinite(n)))throw Error('相机无效');
      }
      output.textContent=(i+1)+' / '+rows.length+' · '+row.dataset.plant+' · '+w.location.hash;
    }
    if(!stop)output.textContent+=' · 全部展位通过';
  });
}
