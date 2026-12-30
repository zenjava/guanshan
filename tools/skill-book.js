// This is a camera and training stage. All the artwork and motion comes
// from the same emitters the hero and NPCs use in the main scene.
import * as T from 'three';
import { createSkyEffects } from '../src/features/sky/rendering/sky-combat-effects.js';
import { createSwordArts } from '../src/features/skills/rendering/immortal-sword.js';
import { PALM_ARTS, SKY_SKILLS, BREEZE_PALM, spellPulses } from '../src/features/skills/storage/sky-skills.js';
import { spellCue } from '../src/features/skills/application/timeline.js';
import { zonesFor } from '../src/features/sky/application/sky-combat.js';
import { createStage } from './skill-stage.js';

const $=s=>document.querySelector(s),C=$('canvas'),seek=$('#seek'),out=$('output');
const studio=document.body.dataset.studio && location.origin==='http://127.0.0.1:54588';
const width=studio?1280:Math.min(1680,Math.max(864,Math.round(innerWidth*devicePixelRatio/16)*16));
const renderer=new T.WebGLRenderer({canvas:C,antialias:true,powerPreference:'low-power',logarithmicDepthBuffer:true});
renderer.setSize(width,width*9/16,false);
const gl=renderer.getContext(),errors=[];
renderer.debug.onShaderError=(gl,program,vs,fs)=>{
  errors.push(gl.getProgramInfoLog(program)+' '+gl.getShaderInfoLog(vs)+' '+gl.getShaderInfoLog(fs));
  out.textContent='着色器编译失败 '+errors.at(-1);
};
const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,16/9,.04,155);
const {sparks}=createStage(scene),fx=createSkyEffects(scene,camera),swords=createSwordArts({scene,camera});
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const from=V(),to=V(),forward=V(1),contact=V();
const swordSkills=[
  {name:'横斩',delay:.21,end:.74,description:'刃光脱剑而出，沿剑锋的弧线破开气浪。'},
  {name:'七剑',delay:.58,end:1.15,description:'七剑以星位展开，主剑先至，其余六剑分三对收拢。'},
  {name:'天剑',delay:.96,end:1.98,description:'八剑定阵，巨剑坠下，地面的裂隙从落点向八方展开。'},
].map((s,i)=>({...s,blade:i+1,id:'sword-'+(i+1)}));
const groups=[
  ['掌法',[PALM_ARTS[1],PALM_ARTS[0],BREEZE_PALM]],['仙剑',swordSkills],['天书',SKY_SKILLS]
];
const entries=groups.flatMap(([tag,list])=>list.map(s=>({...s,tag})));
const menu=$('#choose');
for(const [tag,list] of groups){
  const group=document.createElement('optgroup');group.label=tag;menu.append(group);
  for(const s of list)group.append(new Option(s.name,s.id));
}
// Poster time, distance to the focal plane, horizontal angle, elevation,
// focus height, lateral centre relative to the target and throw length.
const shots={
  xianglong:[.4,14,.11,.22,1.81,-4.68,7.7],
  rulai:[.43,13.5,-1.32,.12,2.9,-1.35,5.1],
  palm:[.147,7.6,.82,.21,1.27,-1.65,5.5],
  'sword-1':[.169,8.7,-.29,.48,1.12,-1.98,4.1],
  'sword-2':[.398,10.7,1.19,.16,2.45,-5.21,7.8],
  'sword-3':[.869,21,.38,.24,4.81,0,6.1],
  ziya:[.402,14.6,.48,.34,3.49,0,6.2],
  yang:[.162,9,.78,.15,1.6,-3.7,6.2],
  nezha:[.278,11,1.29,.34,1.2,-3.59,6.7],
  lei:[.332,17,.36,.2,3.57,0,6.2],
  yun:[.67,7,.1,.29,1.45,0,0],
  taiyi:[.36,15,.02,.48,1.44,0,6.2],
  jing:[.468,14,.23,.238,2.79,0,6.2],
  wenzhong:[.454,13.5,.67,.57,1.43,0,6.3],
  gongming:[.193,15.4,.25,.5,1.96,0,6.5],
  qiong:[.172,10,.31,.45,1.55,-4.29,6.6],
  bi:[.226,11.7,.27,.63,1.32,0,6.2],
  longji:[.559,13.5,.21,.44,1.58,0,6.5],
  tuxing:[.27,11,.27,.32,1.14,-3.1,6.4],
  huang:[.161,10,.2,.31,1.14,-3.42,6.4],
  deng:[.268,13,.34,.36,1.65,-2.81,6.15],
};
const clamp=(n,lo=0,hi=1)=>Math.max(lo,Math.min(hi,n));
let k=0,art=null,hostile=false,marks=[],cues=[],end=1,age=0,last=-1,beat=0,still=.4;
let playing=false,cycle=false,poster=true,speed=.25,ticket=0,ts=0;
let yaw=0,tilt=0,zoom=1,turn=0,drag=null;
function frame(t){
  age=clamp(t,0,end);
  const [,dist,angle,rise,y,base,gap]=shots[art.id];
  const summoned=hostile&&['yun','longji'].includes(art.id);
  const falling=art.id==='ziya'||art.id==='jing';
  const height=hostile&&!falling?Math.min(y,2.2):y;
  const drop=art.id==='ziya'?Math.min(1,age/(hostile?.27:art.delay)):0;
  const focus=height+(art.id==='ziya'?1.16-2.43*drop**4:0);
  const spin=angle+yaw+(age-still)*.092,elev=clamp(rise+tilt+(hostile?.21:0),.015,1.46);
  const distance=(hostile?(summoned?27:Math.max(dist,17.9)):dist)*zoom;
  const centre=hostile?(summoned?from.x:base*.44):base;
  camera.position.set(centre+distance*Math.sin(spin)*Math.cos(elev),focus+distance*Math.sin(elev),distance*Math.cos(spin)*Math.cos(elev));
  camera.lookAt(centre,focus,0);camera.updateMatrixWorld();
  sparks.rotation.y=.052*age;
  if(age<last||last<0){
    fx.clear();swords.clear();last=0;beat=0;
    if(art.blade)swords.cast(art.blade,from,forward,to);
    else if(hostile){
      if(art.id==='lei')for(const zone of marks)fx.spell(art.id,from,zone.origin,.27,[],[zone]);
      else fx.spell(art.id,from,to,.27,[],marks);
    }else{
      const arcs=art.id==='lei'?[V(1.62,0,1.5),V(2.81,0,-1.29)]:[];
      fx.spell(art.id,from,to,art.delay,arcs);
    }
  }
  const dt=age-last,ward=art.shield&&!hostile;
  while(beat<cues.length&&age+1e-7>=cues[beat].delay){
    if(!art.blade&&!ward&&!hostile){
      fx.substep(cues[beat].delay-last);
      fx.burst(contact,art.color,art.id==='xianglong'?1.36:.81);
    }
    beat++;
  }
  const warning=hostile&&age<.27?{from,zones:marks,color:new T.Color(art.color),progress:age/.27,melee:false}:null;
  if(art.blade)swords.update(dt);
  fx.update(dt,warning,ward?to:null,ward?4-age:0);last=age;
  renderer.render(scene,camera);
  $('#time').textContent=age.toFixed(3)+' / '+end.toFixed(3)+' s';
  $('#cue').textContent=ward?'金斗护身　'+(4-age).toFixed(2)+' 秒':(beat?'第 '+beat+' 击　·　共 '+cues.length+' 击':(hostile?'对手蓄势':'蓄势'));
  seek.value=age;
}
function run(on){
  cancelAnimationFrame(ticket);playing=on;
  $('#play').textContent=playing?'暂停':poster?'演示':'播放';
  if(!on)return;
  ts=performance.now()-age*1000/speed;
  ticket=requestAnimationFrame(step);
}
function step(now){
  if(document.hidden){run(false);return}
  const t=(now-ts)*speed*.001;
  if(t>=end){
    if(cycle){
      if(k+1<entries.length){select(k+1,true);return}
      setCycle(false);
    }
    poster=true;run(false);frame(still);return;
  }
  frame(t);ticket=requestAnimationFrame(step);
}
function replay(){last=-1;poster=false;frame(0);run(true)}
function select(index,start=false,attack=false){
  run(false);yaw=tilt=turn=0;zoom=1;
  k=(index+entries.length)%entries.length;art=entries[k];
  hostile=attack&&art.tag==='天书';menu.value=art.id;
  const [at,,,,,,gap]=shots[art.id];
  from.set(-(hostile&&!gap?4:gap),0,0);to.set(0,0,0);contact.set(0,.13,0);
  marks=hostile?zonesFor(art.id,from,to,2.7):null;
  cues=hostile?[{delay:.27}]:art.blade?[{delay:art.delay}]:spellPulses(art);
  end=hostile?.93:(art.end??art.duration??spellCue(art).duration);
  still=hostile?.285:at;last=-1;poster=true;
  $('h2').textContent=art.name;
  $('#sub').textContent=art.tag+'　·　'+(art.master||(art.blade?'仙剑诀':'擂台掌法'));
  $('#stage').textContent=hostile?'对手施放':'单招演练';
  $('#count').textContent=String(k+1).padStart(2,'0')+' / '+entries.length;
  $('#about').textContent=hostile?'红色区域与天宫擂台的攻击判定同步。':art.description;
  $('#enemy').hidden=art.tag!=='天书';$('#enemy').textContent=hostile?'看玩家招式':'看对手招式';
  seek.max=end;$('#ticks').replaceChildren();
  for(const pulse of cues){
    const tick=document.createElement('i');tick.style.left=pulse.delay/end*100+'%';$('#ticks').append(tick);
  }
  if(start)replay();
  else{frame(still);run(false)}
}
function setCycle(yes){cycle=yes;$('#cycle').setAttribute('aria-pressed',yes)}
$('#prev').onclick=()=>{setCycle(false);select(k-1,true)};
$('#next').onclick=()=>{setCycle(false);select(k+1,true)};
$('#play').onclick=()=>playing?run(false):poster||age>=end?replay():run(true);
$('#again').onclick=replay;
$('#enemy').onclick=()=>{setCycle(false);select(k,true,!hostile)};
$('#cycle').onclick=()=>{setCycle(!cycle);if(cycle)select(0,true)};
menu.onchange=()=>{setCycle(false);select(menu.selectedIndex,true)};
seek.oninput=()=>{run(false);poster=false;frame(Number(seek.value));run(false)};
$('#camera').onclick=()=>{turn=(turn+1)%4;yaw=[0,1.17,2.94,-.68][turn];tilt=[0,.16,.09,.86][turn];frame(age)};
$('#centre').onclick=()=>{turn=yaw=tilt=0;zoom=1;frame(age)};
for(const b of document.querySelectorAll('[data-speed]')){
  b.onclick=()=>{
    speed=Number(b.dataset.speed);for(const node of document.querySelectorAll('[data-speed]'))node.setAttribute('aria-pressed',node===b);
    if(poster)replay();else if(playing)run(true);
  };
}
C.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,tilt];C.setPointerCapture(e.pointerId)};
C.onlostpointercapture=()=>{drag=null};
C.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]+(e.clientX-drag[0])*4/C.clientWidth;
  tilt=clamp(drag[3]+(e.clientY-drag[1])*2/C.clientHeight,-1.6,1.5);
  if(!playing)frame(age);
};
C.onwheel=e=>{e.preventDefault();zoom=clamp(zoom*Math.exp(.001*e.deltaY),.35,2.5);if(!playing)frame(age)};
window.addEventListener('keydown',e=>{
  if(e.target.matches('button,input,select'))return;
  if(e.code==='Space'&&!e.repeat){e.preventDefault();$('#play').click()}
  if(e.code==='ArrowRight')$('#next').click();
  if(e.code==='ArrowLeft')$('#prev').click();
});
document.fonts.load('42px Ink').then(()=>select(Math.max(0,entries.findIndex(s=>s.id===location.hash.slice(1)))));

// Optional loopback fixture. Exercise identical scene code for both sides
// of a duel, with a short pause between samples to avoid a busy render loop.
if(studio){
  const check=document.createElement('button');
  check.textContent='逐招留影';$('footer').append(check);
  const wait=()=>new Promise(resolve=>setTimeout(resolve,65));
  const sheet=document.createElement('canvas');sheet.width=3*496;sheet.height=3*279;
  const g=sheet.getContext('2d',{alpha:false});
  const alt=sheet.cloneNode();const other=alt.getContext('2d',{alpha:false});
  async function save(canvas,n){
    const data=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94));
    const res=await fetch('/frames/'+String(n).padStart(4,'0'),{method:'POST',body:data,headers:{'X-Studio':document.body.dataset.studio}});
    if(!res.ok)throw new Error('本机暂存失败 '+n);
  }
  function tile(i,title,g){
    const x=i%3*496,y=Math.floor((i%9)/3)*279;
    if(i%9===0){g.fillStyle='#07151c';g.fillRect(0,0,sheet.width,sheet.height)}
    g.drawImage(C,x,y,496,279);g.fillStyle='#06151c9f';g.fillRect(x,y,138,37);
    g.font='22px Ink,serif';g.fillStyle='#ffdc97';g.fillText(title,x+12,y+25);
  }
  check.onclick=async()=>{
    run(false);setCycle(false);$('main').inert=true;
    let pictures=0,times=0,calls=0,tris=0,maxQuads=0;
    const report=[];
    try{
      await document.fonts.ready;
      const actions=entries.map((art,i)=>[i,false]).concat(entries.slice(6).map((art,i)=>[i+6,true]));
      for(let i=0;i<actions.length;i++){
        const [idx,enemy]=actions[i];
        select(idx,false,enemy);
        const title=(enemy?'敌 · ':'')+art.name;
        out.textContent='演练中 '+title+' '+(i+1)+' / '+actions.length;
        const show=()=>{
          if(errors.length||gl.getError()||gl.isContextLost()||fx.status.droppedQuads)throw Error(title+' '+(errors.at(-1)||'绘制异常'));
          calls=Math.max(calls,renderer.info.render.calls);
          tris=Math.max(tris,renderer.info.render.triangles);
          maxQuads=Math.max(maxQuads,fx.status.tint/4,fx.status.glow/4);
          times++;
        };
        show();tile(i,title,g);await save(C,i);pictures++;
        if(i%9===8)await save(sheet,300+Math.floor(i/9));
        const samples=enemy?[.14,.27,.41,.78]:[Math.max(.061,art.delay*.59),...cues.map(p=>p.delay),end-.44];
        if(art.id==='yun'&&!enemy)samples.push(.35,1.5,3.65);
        if(art.id==='rulai')samples.push(.714,1.255);
        for(const t of samples){
          await wait();frame(t);show();
        }
        yaw=1.27;tilt=.26;frame(enemy?.162:Math.min(end-.13,still+.058));show();
        tile(i,title,other);
        if(i%9===8)await save(alt,304+Math.floor(i/9));
        await wait();frame(end+.01);show();
        if(fx.status.events||swords.active)throw Error(title+' 收招后仍有挂起事件');
        report.push(title);
      }
      out.textContent='全部核对通过 '+pictures+' 组，'+times+' 帧。最高绘制调用 '+calls+'，三角面 '+tris+'，单流四边形 '+maxQuads+'。'+report.join(' / ');
    }catch(e){out.textContent='核对中止 '+(art?.name||'')+' '+e.message}
    finally{$('main').inert=false}
  };
}
