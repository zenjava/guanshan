import cameras from '../../../../sculta/views.json';
import {images,views} from './photos.js';

// The left layer is the unchanged publication. The right layer always looks
// through to the real WebGL canvas. Only the projection changes, never a mesh.
export function photoRegister({camera,openAlbum,returnToOrbit}){
 const $=id=>document.getElementById(id);
 const root=$('registration'),stage=$('registration-plate'),photo=$('registration-image'),
       range=$('registration-range'),credit=$('registration-credit'),
       main=document.querySelector('main'),open=$('register-open');
 const tabs=new Map();
 let key=null,scale=1,dx=0,dy=0,restoreFocus=null;
 function size(){
  if(!key)return;
  const r=$('registration-area').getBoundingClientRect();
  const {size:[width,height],shift}=cameras[key];
  scale=Math.min(r.width/width,r.height/height);
  const w=width*scale,h=height*scale;
  stage.style.width=w+'px';stage.style.height=h+'px';
  dx=r.x+r.width*.5-innerWidth*.5+shift[0]*scale;
  dy=r.y+r.height*.5-innerHeight*.5+shift[1]*scale;
 }
 function project(){
   if(!key)return false;
   const {eye,target,up,fov,size:[,height]}=cameras[key];
   camera.position.fromArray(eye);camera.up.fromArray(up);camera.lookAt(...target);
   camera.fov=360/Math.PI*Math.atan(Math.tan(fov*Math.PI/360)*innerHeight/(height*scale));
   camera.near=.07;camera.updateProjectionMatrix();
   const m=camera.projectionMatrix.elements;
   m[8]-=2*dx/innerWidth;m[9]+=2*dy/innerHeight;
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
   return true;
 }
 function split(value){
  range.value=String(Math.min(100,Math.max(0,value)));
  const n=range.valueAsNumber;
  stage.style.setProperty('--cut',n+'%');
  stage.classList.toggle('all-model',n===0);
  stage.classList.toggle('all-photo',n===100);
  range.setAttribute('aria-valuetext','实拍 '+n.toFixed(0)+'%，模型 '+(100-n).toFixed(0)+'%');
  for(const b of root.querySelectorAll('[data-cut]'))b.setAttribute('aria-pressed',Number(b.dataset.cut)===n);
 }
 function choose(id){
   key=id;
   if(location.hash.startsWith('#sculta') && location.hash!=='#sculta-'+id){
     try{history.replaceState(null,'','#sculta-'+id)}catch{}
   }
   const [,title,[author,url]]=views.find(v=>v[0]===key);
   credit.textContent=author+' ↗';credit.href=url;
   photo.src=images[key];photo.alt=title+' · 实拍';
   for(const [id,b] of tabs)b.setAttribute('aria-pressed',id===key);
   size();project();
 }
 function show(id){
  if(!tabs.has(id))return;
  restoreFocus=document.activeElement;
  root.hidden=false;main.inert=true;document.body.classList.add('aligning');
  for (const [name,tab] of tabs) {
    const thumb=tab.querySelector('img');
    if(!thumb.hasAttribute('src'))thumb.src=images[name];
  }
  split(42);choose(id);range.focus({preventScroll:true});
 }
 function close(){
   if(!key)return;
   key=null;root.hidden=true;main.inert=false;document.body.classList.remove('aligning');
   if(restoreFocus instanceof HTMLElement)restoreFocus.focus({preventScroll:true});
   restoreFocus=null;camera.near=.055;camera.up.set(0,1,0);
 }
 function leave(){
   const id=key;close();
   if(location.hash.startsWith('#sculta'))try{history.replaceState(null,'','#'+id)}catch{}
   openAlbum(views.findIndex(v=>v[0]===id));
   open.focus({preventScroll:true});
 }
 for(const [id,name] of [['8-2','石阶转角'],['3-8','主楼与副楼'],['xin','楼后石墙'],['3-7','四坡瓦顶']]){
   if(!cameras[id]||!images[id])continue;
   const button=document.createElement('button'),thumb=new Image();
   thumb.alt='';thumb.draggable=false;
   button.append(thumb,name);button.type='button';
   button.onclick=()=>choose(id);
   $('registration-views').append(button);tabs.set(id,button);
 }
 function drag(e){const r=stage.getBoundingClientRect();split(100*(e.clientX-r.x)/r.width)}
 stage.onpointerdown=e=>{
  if(e.button!==0||!e.isPrimary)return;
  e.preventDefault();range.focus({preventScroll:true});
  stage.setPointerCapture(e.pointerId);drag(e);
 };
 stage.onpointermove=e=>{if(stage.hasPointerCapture(e.pointerId))drag(e)};
 range.oninput=()=>split(range.valueAsNumber);
 for(const b of root.querySelectorAll('[data-cut]'))b.onclick=()=>split(Number(b.dataset.cut));
 $('registration-exit').onclick=leave;
 $('registration-orbit').onclick=()=>{
   close();
   if(location.hash.startsWith('#sculta'))try{history.replaceState(null,'','#orbit')}catch{}
   returnToOrbit();
 };
 const photos=$('angles');
 function availability(){open.hidden=!tabs.has(views[photos.selectedIndex]?.[0])}
 open.onclick=()=>show(views[photos.selectedIndex][0]);
 new ResizeObserver(size).observe($('registration-area'));
 window.addEventListener('resize',size);
 window.addEventListener('keydown',e=>{
  if(!key||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.key==='Escape'){e.preventDefault();leave()}
  else if(e.target===range&&(e.code==='ArrowLeft'||e.code==='ArrowRight')){
    e.preventDefault();split(range.valueAsNumber+(e.code==='ArrowRight'?2:-2));
  }else if(e.key==='Tab'){
   const buttons=[...root.querySelectorAll('a,button,input')];
   if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus()}
   if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus()}
  }
  e.stopImmediatePropagation();
 },true);
 return {show,close,project,availability,has:id=>tabs.has(id),get id(){return key}};
}
