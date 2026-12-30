import { createStage } from './skill-stage.js';
import * as T from 'three';
import { createSkyEffects } from '../src/features/sky/rendering/sky-combat-effects.js';
import { getSkySkill, spellPulses } from '../src/features/skills/storage/sky-skills.js';
import { spellCue } from '../src/features/skills/application/timeline.js';

// The studio owns the stage and camera only. Every visible stroke of the
// dragon, the fan of palms and the contact bursts comes from the game.
const skill = getSkySkill('xianglong'), beats = spellPulses(skill);
const end=spellCue(skill).duration, $=s=>document.querySelector(s);
const C=$('canvas'), g=C.getContext('2d',{alpha:false}), slider=$('#seek');
const size=document.body.dataset.studio?1600:Math.min(1600,Math.max(864,Math.round(innerWidth*devicePixelRatio/16)*16));
const height=size*9/16, scale=size/1600;
C.width=size; C.height=height; slider.max=end;
const renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});
renderer.setSize(size,height,false);
const scene=new T.Scene(), camera=new T.PerspectiveCamera(32,16/9,.06,100);
const V=(x,y,z)=>new T.Vector3(x,y,z);
const fx=createSkyEffects(scene,camera);
const from=V(-3.85,0,0),to=V(3.85,0,0),contact=to.clone().setY(.11);
const clamp=x=>Math.max(0,Math.min(1,x));
const {sparks,veil}=createStage(scene);

let last=-1, pulse=0, yaw=0, pitch=0, angle=0, speed=1, time=.25, running=false, recording=false, tick=0, start=0, close=false;
let poster=false;
function pose(t){
  if(t<last||last<0){
    fx.clear();fx.spell(skill.id,from,to,skill.delay);last=0;pulse=0;
  }
  // Recreate the training-target burst at each crossing, including when
  // scrubbing straight to the third hit. No independent animation clock.
  while(pulse<beats.length&&t>=beats[pulse].delay){
    fx.substep(beats[pulse].delay-last);
    fx.burst(contact,skill.color,1.36);pulse++;
  }
  fx.update(t-last);last=t;
}
const pivot=V(),axis=V(),lateral=V();
function draw(t){
  const u=clamp((t-1.35)/.52),climb=u*u*(3-2*u);
  const sweep=yaw+.18*(t-1),rise=.194+pitch+.029*Math.sin(2.3*t);
  const dist=13.14-1.26*Math.sin(1.55*t)+1.08*climb;
  const pan=clamp((t-.23)/.48);
  const center=-2.75+3.65*pan*pan*(3-2*pan)+climb;
  camera.up.set(0,1,0);
  camera.position.set(center+Math.sin(sweep)*dist*Math.cos(rise),1.67+dist*Math.sin(rise)+2*climb,Math.cos(sweep)*dist*Math.cos(rise));
  camera.lookAt(center,1.64+2*climb,0);camera.updateMatrixWorld();
  sparks.rotation.y=t*.055;sparks.position.y=.12*Math.sin(t*1.8);
  pose(t);
  if(close){
    const rig=fx.status.dragon;
    if(rig){
      camera.up.fromArray(rig.up);
      pivot.fromArray(rig.head).addScaledVector(camera.up,.102*rig.headScale);
      axis.fromArray(rig.forward);lateral.fromArray(rig.side);
      const radius=rig.headScale*3.85;
      camera.position.copy(pivot).addScaledVector(axis,radius*Math.cos(yaw+.72)*Math.cos(pitch))
        .addScaledVector(lateral,radius*Math.sin(yaw+.72)*Math.cos(pitch))
        .addScaledVector(camera.up,radius*Math.sin(pitch+.061));
      camera.lookAt(pivot);camera.updateMatrixWorld();
      // Inspect the sculpt without foreground palms and impact sprites.
      for(const mesh of scene.children)if(mesh.name.startsWith('法术 · '))mesh.visible=false;
    }
  }
  renderer.render(scene,camera);
  g.setTransform(scale,0,0,scale,0,0);g.drawImage(renderer.domElement,0,0,1600,900);
  const band=g.createLinearGradient(0,685,0,900);band.addColorStop(0,'#03101900');band.addColorStop(1,'#031019e6');
  g.fillStyle=band;g.fillRect(0,685,1600,215);
  g.textAlign='left';g.fillStyle='#fcf1d5';g.font='63px Ink,serif';g.fillText('降龙十八掌',69,99);
  g.fillStyle='#a44530';g.fillRect(400,45,33,60);g.strokeStyle='#f5c89f';g.lineWidth=1;g.strokeRect(402,47,29,56);
  g.font='24px Ink,serif';g.fillStyle='#fff3d5';g.fillText('观',405,72);g.fillText('山',405,96);
  g.fillStyle='#d0c39f';g.font='20px "Songti SC",serif';g.fillText('三 叠 掌 劲    ·    一 叠 六 掌',74,141);
  const track=75, span=1450, pos=track+span*t/end;
  g.fillStyle='#bdd6d554';g.fillRect(track,832,span,2);g.fillStyle='#ffcf84';g.fillRect(track,832,pos-track,2);
  g.fillStyle='#fff0c9';g.beginPath();g.arc(pos,833,5,0,2*Math.PI);g.fill();
  for(const {delay,index} of beats){
    const x=track+span*delay/end, on=t+.00001>=delay;
    g.beginPath();g.moveTo(x,825);g.lineTo(x+8,833);g.lineTo(x,841);g.lineTo(x-8,833);g.closePath();
    g.fillStyle=on?'#ffd489':'#8caaae';g.fill();
    if(on)veil(g,x,833,30+19*Math.exp(-8*(t-delay)),'#ffe08972');
    g.font='30px Ink,serif';g.textAlign='center';g.fillStyle=on?'#fce2ae':'#b5cfcb';
    g.fillText(['一叠','二叠','三叠'][index],x,804);
  }
  g.fillStyle='#faecd1';g.textAlign='left';g.font='23px "Songti SC",serif';g.fillText(close?'龙首特写':speed===1?'原速':'四倍慢放',track,804);
  g.textAlign='right';g.font='21px ui-monospace,monospace';g.fillText(t.toFixed(3)+' s',1525,804);
  slider.value=t;
}
function setRunning(on){
  cancelAnimationFrame(tick);running=on;$('#play').textContent=on?'暂停':poster?'重放':'播放';
  if(!on)return;
  start=performance.now()-time/speed*1000;
  tick=requestAnimationFrame(update);
}
function update(now){
  if(document.hidden){setRunning(false);return}
  time=Math.max(0,(now-start)*.001*speed);
  // Restore a visible key pose if a visitor returns after the two-second
  // performance. Leave the range control free to inspect the true last frame.
  if(time>=end){poster=true;time=close?.39:.4;setRunning(false)}
  draw(time);
  if(running)tick=requestAnimationFrame(update);
}
function replay(){poster=false;time=0;setRunning(true)}
$('#play').onclick=()=>running?setRunning(false):poster||time>=end?replay():setRunning(true);
$('#again').onclick=replay;
$('#close').onclick=()=>{
  close=!close;$('#close').setAttribute('aria-pressed',close);
  setRunning(false);yaw=pitch=angle=0;
  if(close){
    speed=.25;time=.145;poster=false;
    for(const b of document.querySelectorAll('[data-speed]'))b.setAttribute('aria-pressed',Number(b.dataset.speed)===speed);
    draw(time);setRunning(true);
  }else draw(time);
};
$('#camera').onclick=()=>{angle=(angle+1)%4;yaw=(close?[0,.61,-.72,-1.47]:[0,.93,-.76,.28])[angle];pitch=[0,.066,.06,close?.098:.74][angle];if(!running)draw(time)};
slider.oninput=()=>{poster=false;setRunning(false);time=Number(slider.value);draw(time)};
for(const b of document.querySelectorAll('[data-speed]'))b.onclick=()=>{
  speed=Number(b.dataset.speed);for(const o of document.querySelectorAll('[data-speed]'))o.setAttribute('aria-pressed',o===b);
  replay();
};
let drag;
C.onpointerdown=e=>{drag=[e.clientX,e.clientY,yaw,pitch];C.setPointerCapture(e.pointerId)};
C.onpointermove=e=>{
  if(!drag)return;
  yaw=drag[2]+(e.clientX-drag[0])*4/C.clientWidth;
  pitch=Math.max(-.14,Math.min(1.1,drag[3]+(e.clientY-drag[1])*2/C.clientHeight));
  draw(time);
};
C.onlostpointercapture=()=>{drag=null};
window.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat&&e.target.tagName!=='BUTTON'){e.preventDefault();$('#play').click()}
});
const out=$('output');
if(document.body.dataset.studio&&location.origin==='http://127.0.0.1:54587'){
  for(const stamp of [.17,.4,.53,.7,.95,1.13,1.4,1.65]){
    const b=document.createElement('button');b.textContent='帧 '+stamp;
    b.onclick=()=>{setRunning(false);draw(time=stamp);out.textContent=JSON.stringify(fx.status)};
    $('nav').append(b);
  }
  const save=async count=>{
    if(fx.status.droppedQuads||renderer.getContext().getError())throw Error('绘制异常 '+count);
    const jpeg=await new Promise(resolve=>C.toBlob(resolve,'image/jpeg',.96));
    const res=await fetch('/frames/'+String(count).padStart(4,'0'),{method:'POST',body:jpeg,headers:{'X-Studio':document.body.dataset.studio}});
    if(!res.ok)throw Error('写入失败');
  };
  const sheets=document.createElement('button');sheets.textContent='检查整段';$('nav').append(sheets);
  sheets.onclick=async()=>{
    setRunning(false);$('nav').inert=true;
    try{
      await document.fonts.ready;
      let n=405;
      for(const [isClose,rot,tilt,times] of [[true,-.72,.045,[.36]],[true,.0,.04,[.39]],[true,.61,.068,[.43]],[true,.018,.041,[.216,.36,.444,.48,.513,.546,.59,.639,.746,1.32,1.414]],
        [false,0,0,[.18,.31,.4,.51,.64,.75,.935,1.14,1.36,1.55,1.68,1.82]],[false,.48,.18,[.31,.4,.51,.7,.935,1.13,1.36,1.7]]]){
        yaw=rot;pitch=tilt;close=isClose;
        for(const t of times){draw(time=t);await save(n++);await new Promise(resolve=>setTimeout(resolve,45))}
      }
      out.textContent='整段检查完成 '+n;
    }catch(e){out.textContent='检查失败 '+e.message}
    finally{$('nav').inert=false}
  };
  const b=document.createElement('button');b.textContent='录制单招';$('nav').append(b);
  b.onclick=async()=>{
    if(recording)return;
    recording=true;close=false;setRunning(false);$('nav').inert=true;
    try{
      await document.fonts.ready;
      const fps=30;
      let count=0;
      for(const [rate,view,n] of [[1,0,65],[.25,.48,250],[0,0,84]]){
        speed=rate;yaw=view;pitch=rate===1?0:.18;close=rate===0;
        for(let i=0;i<n;i++){
          if(close){
            const v=i/(n-1),pan=v*v*(3-2*v);
            yaw=-.8+1.26*pan;
            pitch=.04+.053*Math.sin(v*Math.PI);
            time=.208+.563*v;
          }else time=Math.min(end,i*rate/fps);
          draw(time);
          await save(count);
          count++;out.textContent='录制中 '+count;
          await new Promise(resolve=>setTimeout(resolve,26));
        }
      }
      out.textContent='录制完成 '+count;
    }catch(e){out.textContent='录制错误 '+e.message}
    finally{recording=false;$('nav').inert=false}
  };
}
document.fonts.load('63px Ink').then(()=>{
  draw(time=.4);
  if(!document.body.dataset.studio&&!matchMedia('(prefers-reduced-motion: reduce)').matches)replay();
  else setRunning(false);
});
