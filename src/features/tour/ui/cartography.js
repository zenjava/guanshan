import {marineChart} from './marine-chart.js';
import {globalPoint} from '../../../world/ocean/domain/geography.js';
import * as T from 'three';
import {districts} from '../../../world/atlas/application/sites.js';
import {sites} from '../application/tour-places.js';
import {heritageLot} from '../../../world/village/rendering/heritage-ground.js';
import {eastX,eastZ,northX,northZ} from '../../../world/village/domain/site.js';
import {air} from '../../../world/weather/application/weather.js';
import {lake,isLake,falls} from '../../../world/water/domain/watershed.js';
import {jettyFloor} from '../../../world/water/domain/jetty.js';
import {updateUnderstory} from '../../../world/flora/rendering/understory.js';
import {huntMap} from '../../hunting/ui/hunt-map.js';
import {meadow,inRange,huntMu} from '../../hunting/domain/wildlife-range.js';
const clamp=T.MathUtils.clamp;
const huntingLandmark=[meadow.x,meadow.z,'猎场 · '+huntMu+' 亩'];
const landmarks=[
 ...districts.map(p=>[p.x,p.z,p.name]),
 [lake.x,lake.z,'青潭 · 100 亩'],[falls.x,falls.z,'溪源瀑布'],
 [424,-226,'真人 CS · 演武场'],[-84,16,'原小学线索区'],huntingLandmark,[-30.5,43,'石桥'],[21,19,'上山石阶'],[13,82,'梯田'],[-23,123,'对岸村屋'],[-12,32,'茶垄'],[81,31,'村道路口'],[-175.62,-5.47,'山间球场']
];
export function dropMap({geo,ocean,scene,walker,renderer,render,terrain,mapKey = e => e.code==='KeyJ',onDrop,onOpen,onVisit,onWater,onHunt}){
 const $=q=>document.querySelector(q);
 const layout=$('#jump-map'),surface=$('#jump-surface'),go=$('#jump-go'),pointer=$('#jump-point');
 const ortho=new T.OrthographicCamera(-10,10,10,-10,1,7250);
 ortho.up.set(northX,0,northZ);
 const centre=new T.Vector2(),pin=new T.Vector2(),mapSize=new T.Vector2(),pixels=new T.Vector2();
 const fingers=new Map();
 let extent=100,dirty=false,chosen=false,open=false,dragged=false,first,formerFocus;
 const getScale=()=>extent/Math.min(innerHeight,innerWidth);
 const labels=landmarks.map(row=>{
  const [x,z,label]=row;
  const el=document.createElement('span');
  el.textContent=label;
  $('#jump-labels').append(el);
  return {x,z,el,hunting:row===huntingLandmark};
 });
 let selected=null,outpost=null,huntFramed=false;
 const marks=sites.map(row=>{
   const el=document.createElement('button');
   el.dataset.plot=row.id;
   el.setAttribute('aria-label','选中'+row.title);
   el.title=row.title+' · '+row.confidence;
   el.className='jump-court';
   if(row.confidence==='多图比对')el.classList.add('verified');
   el.onclick=()=>{
     const [x,,z]=row.arrival;
     setPoint(new T.Vector2(x,z),row);
   };
   $('#jump-labels').append(el);
   return {el,row};
 });
 const sea=marineChart({layout,surface,terrain,ocean,geo,screen,getScale,view:(...a)=>view(...a),setPin:(x,z)=>setPoint(new T.Vector2(x,z))});
 const changed=()=>{dirty=true;};
 const view=(x,z,e)=>{
  huntFramed=false;
  const dist=Math.hypot(x,z);
  if(dist>40000){x*=40000/dist;z*=40000/dist}
  centre.set(x,z);extent=clamp(e,17,80000);changed();
 };
 const hunt=huntMap({
   layout,screen,focus:focusHunt,
   view:(x,z,e)=>{view(x,z,e);huntFramed=true},
   collapse(){if(!chosen)resetPoint();overlay()},
   select(h){
     hunt.reveal(h);
     setPoint(new T.Vector2(h.landing.x,h.landing.z),null,h);
   }
 });
 function local(x,y){
  const scale=getScale(),e=(x-innerWidth*.5)*scale,n=(innerHeight*.5-y)*scale;
  return new T.Vector2(centre.x+e*eastX+n*northX,centre.y+e*eastZ+n*northZ);
 }
 function screen(x,z){
  const scale=getScale(),dx=x-centre.x,dz=z-centre.y;
  return pixels.set(innerWidth*.5+(dx*eastX+dz*eastZ)/scale,innerHeight*.5-(dx*northX+dz*northZ)/scale);
 }
 function move(el,x,z){
  const p=screen(x,z);el.style.left=p.x+'px';el.style.top=p.y+'px';
  return p.x>0&&p.x<innerWidth&&p.y>0&&p.y<innerHeight;
 }
 function overlay(){
  const wide=sea.draw(centre,extent,chosen?pin:null);
  const overlap=[];
  for(const {el,row} of marks){
    const ok=move(el,row.x,row.z);
    el.hidden=!ok||pixels.y<62||pixels.y>innerHeight-68||extent>950;
    if(el.hidden)continue;
    const cramped=pixels.x<48||pixels.x>innerWidth-92||
     overlap.some(([x,y])=>Math.abs(pixels.x-x)<74&&Math.abs(pixels.y-y)<30);
    const name=row.named?row.title:row.id;
    const visible=!cramped||selected===row;
    el.textContent=visible?name:'';
    el.classList.toggle('pinpoint',!visible);
    el.setAttribute('aria-pressed',String(selected===row));
    if(visible)overlap.push([pixels.x,pixels.y-19]);
  }
  for(const l of labels){
    if(l.hunting&&hunt.active){l.el.hidden=true;continue}
    const ok=move(l.el,l.x,l.z);
    const shown=!wide&&ok&&pixels.y>90&&pixels.y<innerHeight-80&& !overlap.some(([u,v])=>Math.abs(pixels.x-u)<76&&Math.abs(pixels.y-v)<34);
    l.el.hidden=!shown;
    if(shown)overlap.push([pixels.x,pixels.y]);
  }
  move($('#jump-here'),walker.position.x,walker.position.z);
  if(chosen)move(pointer,pin.x,pin.y);
  pointer.hidden=!chosen;
  hunt.draw(getScale(),outpost,walker.position,chosen?pin:null);
  const bound=screen(0,0);
  const edge=terrain.radius/getScale();
  layout.style.setProperty('--range',edge+'px');
  layout.style.setProperty('--origin',bound.x+'px '+bound.y+'px');
  let len=1;
  for(const n of [2,5,10,20,50,100,200,500,1000,2000,5000,10000])if(n/getScale()<112)len=n;
  $('#jump-bar').style.width=(len/getScale())+'px';
  $('#jump-bar').textContent=len>=1000?(len/1000)+' km':len+' m';
 }
 function redraw(){
  if(!open)return;
  if(mapSize.x!==innerWidth||mapSize.y!==innerHeight){
    mapSize.set(innerWidth,innerHeight);dirty=true;
    if(hunt.active){hunt.fit();if(huntFramed)hunt.frame()}
  }
  if(!dirty)return;
  dirty=false;
  const w=getScale()*innerWidth*.5,h=getScale()*innerHeight*.5;
  Object.assign(ortho,{left:-w,right:w,top:h,bottom:-h});
  ortho.position.set(centre.x,3860,centre.y);
  ortho.lookAt(centre.x,0,centre.y);
  ortho.updateProjectionMatrix();ortho.updateMatrixWorld();
  const density=scene.fog.density,airDensity=air.uHazeDensity.value;
  const background=scene.background;
  const sky=scene.getObjectByName('日光与双层云场');
  const wasSky=sky?.visible;
  const overcast=scene.environmentIntensity;
  scene.fog.density=0;air.uHazeDensity.value=0;
  scene.environmentIntensity=Math.max(.44,overcast);
  scene.background=new T.Color(0x13251f);
  if(sky)sky.visible=false;
  updateUnderstory(ortho);
  const marine=scene.getObjectByName('观山 · 东南外海'),wasSea=marine?.visible;
  if(marine)marine.visible=false;
  try{render(ortho);}
  finally{
    if(marine)marine.visible=wasSea;if(sky)sky.visible=wasSky;
    scene.fog.density=density;air.uHazeDensity.value=airDensity;
    scene.background=background;scene.environmentIntensity=overcast;
  }
  overlay();
 }
 function resizeAt(x,y,ratio){
  const before=local(x,y);
  extent=clamp(extent*ratio,17,80000);
  const after=local(x,y);
  view(centre.x+before.x-after.x,centre.y+before.y-after.y,extent);
 }
 function setPoint(p,site,habitat=null){
   outpost=habitat;
   const found=!habitat&&heritageLot(p.x,p.y,1.35);
   selected=habitat?null:site||sites.find(h=>found?h.id===found.h.id:!h.at&&Math.hypot(p.x-h.x,p.y-h.z)<(h.id==='fanzai'?11.15:14.24))||null;
   $('#jump-view').hidden=!selected;
   const target=sea.read(p.x,p.y);
   if(target?.ship){p.x=target.ship.x;p.y=target.ship.z}
   const outside=terrain.outside(p.x,p.y);
   chosen=!outside;pin.copy(p);
   let message;
   if(outside) message='超出地形范围，请在亮色区域内选择。';
   else if(target)message=target.description;
   else if(habitat)message=habitat.name+' · '+habitat.animal;
   else {
     const d=Math.round(Math.hypot(...pin.toArray()));
     const bearing=(Math.atan2(p.x*eastX+p.y*eastZ,p.x*northX+p.y*northZ)*180/Math.PI+360)%360;
     const name=['北','东北','东','东南','南','西南','西','西北'][Math.round(bearing/45)%8];
     message=d<4?'番仔楼附近':'番仔楼'+name+'约 '+d+' 米';
     if(selected)message=selected.title+(selected.estimated?' · 推定':'');
     if(Number.isFinite(jettyFloor(p.x,p.y)))message+=' · 青潭栈桥';
     else if(isLake(p.x,p.y))message+=' · 青潭游泳';
     else if(terrain.roofAt(p.x,p.y))message+=' · 屋顶';
   }
   go.disabled=outside;
   go.title=outside?'请在地图范围内选择落点':'在选定位置进入人物视角';
   $('#jump-readout').textContent=message;
   overlay();
 }
 function resetPoint(text='点选落点 · 拖动平移 · 滚轮或双指缩放'){
   selected=outpost=null;$('#jump-view').hidden=true;pointer.hidden=true;chosen=false;
   go.disabled=true;go.title='先点地图选择落点';
   $('#jump-readout').textContent=text;
 }
 function focusHunt(){
   if(!open)return false;
   resetPoint('选择栖息地，或点地图选择落点');
   hunt.show();
   surface.focus({preventScroll:true});
   return true;
 }
 function leaveHunt(){
   if(outpost||hunt.active&&!chosen)resetPoint();
   hunt.hide();
 }
 function all(){
   const p=globalPoint(innerWidth<760?20000:15000,16500);view(p.x,p.z,innerWidth<760?59000:54000)
 }
 function begin(x=walker.position.x,z=walker.position.z){
  if(open)return;
  formerFocus=document.activeElement;
  onOpen();
  if(!layout.dataset.started&&Math.hypot(x,z)<terrain.radius){all();layout.dataset.started=1}
  else view(x,z,Math.hypot(x,z)>terrain.radius?3500:innerWidth>720?126:95);
  resetPoint();
  document.body.classList.add('jumping');
  layout.hidden=false;open=true;
  $('main').inert=true;surface.focus({preventScroll:true});
  if(inRange(x,z))focusHunt();
  redraw();
 }
 function close(placed=false){
   if(!open)return;
   hunt.hide();
   fingers.clear();open=false;layout.hidden=true;
   $('main').inert=false;document.body.classList.remove('jumping');
   renderer.shadowMap.needsUpdate=true;
   if(!placed&&formerFocus?.isConnected)formerFocus.focus({preventScroll:true});
 }
 function land(){
   if(!open||!chosen)return;
   if(outpost&&onHunt){
     const {kind}=outpost;
     close(true);onHunt(kind);return;
   }
   const {x,y:z}=pin;
   const target=sea.read(x,z);
   if(target){
     ocean.stop();ocean.close();
     const point=target.ship||{x,z,y:terrain.ground(x,z)};
     if(!walker.dropAt(point.x,point.z,point.y,false,true))return;
     if(target.ship)walker.faceView(0,.16);
     close(true);onDrop(0,target.name+' · '+target.type);return;
   }
   ocean.stop();ocean.close();
   if(onWater&&isLake(x,z)&&!Number.isFinite(jettyFloor(x,z))){close(true);onWater({x,z});return}
   const roof=terrain.roofAt(x,z);
   const ok=walker.dropAt(x,z,roof?.y,!!roof,true);
   if(!ok){$('#jump-readout').textContent='这里没有可站立的地面，请在附近再点一下。';return}
   const delta=Math.hypot(x-walker.position.x,z-walker.position.z);
   close(true);
   if(selected&&!roof)walker.faceView?.(selected.orientation,.14);
   onDrop(delta);
 }
 const midpoint=()=>{
  const [a,b]=[...fingers.values()];if(!a||!b)return null;
  return {x:(a.x+b.x)*.5,y:(a.y+b.y)*.5,d:Math.max(4,Math.hypot(a.x-b.x,a.y-b.y))};
 };
 surface.onpointerdown=e=>{
   e.preventDefault();surface.setPointerCapture(e.pointerId);
   fingers.set(e.pointerId,e);first=e;dragged=fingers.size>1;
 };
 surface.onpointermove=e=>{
   const old=fingers.get(e.pointerId);
   if(!old||!first)return;
   if(!dragged&&Math.hypot(e.x-first.x,e.y-first.y)<4)return;
   dragged=true;
   const a=midpoint();fingers.set(e.pointerId,e);const b=midpoint();
   const u=a||old,v=b||e;
   const start=local(u.x,u.y);
   if(b)extent=clamp(extent*a.d/b.d,17,80000);
   const end=local(v.x,v.y);
   view(centre.x+start.x-end.x,centre.y+start.y-end.y,extent);
 };
 surface.onpointerup=e=>{
   if(!dragged&&fingers.has(e.pointerId)){
     const mark=first.target.closest('[data-track]');
     if(mark)mark.click();else setPoint(local(e.x,e.y));
   }
   fingers.delete(e.pointerId);
 };
 surface.onpointercancel=surface.onlostpointercapture=e=>fingers.delete(e.pointerId);
 surface.onwheel=e=>{
   e.preventDefault();
   resizeAt(e.clientX,e.clientY,Math.exp(clamp(e.deltaY*(e.ctrlKey?.009:.00162)*(e.deltaMode===1?18:1),-1,1)));
 };
 // A drag or pinch can begin on a habitat marker too. Capture on the same
 // surface, and only treat an unmoved tap as a habitat choice.
 hunt.layer.onpointerdown=surface.onpointerdown;
 hunt.layer.onwheel=surface.onwheel;
 surface.oncontextmenu=e=>e.preventDefault();
 go.onclick=land;
 $('#jump-close').onclick=()=>close();
 $('#jump-view').onclick=()=>{if(selected){const id=selected.id;close(true);onVisit?.(id)}};
 for(const id of ['jump-houses','jump-origin','jump-lake','jump-all','jump-locate']){
   $('#'+id).addEventListener('click',leaveHunt);
 }
 $('#jump-houses').onclick=()=>{
   const east=sites.map(h=>h.x*eastX+h.z*eastZ),north=sites.map(h=>h.x*northX+h.z*northZ);
   const centreX=(Math.min(...east)+Math.max(...east))*.5,centreZ=(Math.min(...north)+Math.max(...north))*.5;
   const w=Math.max(...east)-Math.min(...east)+79,h=Math.max(...north)-Math.min(...north)+70;
   const scale=Math.max(w/Math.max(innerWidth-145,175),h/Math.max(innerHeight-149,150));
   view(centreX*eastX+centreZ*northX+26*scale*eastX,centreX*eastZ+centreZ*northZ+26*scale*eastZ,scale*Math.min(innerHeight,innerWidth));
 };
 $('#jump-origin').onclick=()=>view(0,0,120);
 $('#jump-lake').onclick=()=>{
   // Frame both banks and leave space for the controls on narrow screens.
   const scale=Math.max(340/Math.max(215,innerWidth-118),329/Math.max(160,innerHeight-174));
   view(lake.x+24*scale*eastX,lake.z+24*scale*eastZ,scale*Math.min(innerWidth,innerHeight));
   setPoint(new T.Vector2(lake.x,lake.z));
   surface.focus({preventScroll:true});
 };
 $('#jump-all').onclick=()=>{resetPoint();all()};
 $('#jump-sea').onclick=()=>{leaveHunt();resetPoint('点选海面、岛屿或编队，确认落点');sea.focusSea()};
 $('#jump-fleet').onclick=()=>{leaveHunt();sea.focusFleet()};
 $('#jump-locate').onclick=()=>view(walker.position.x,walker.position.z,80);
 for(const [id,k] of [['jump-in',.64],['jump-out',1.5625]])$('#'+id).onclick=()=>{
   const {x,y}=chosen?screen(pin.x,pin.y):{x:innerWidth*.5,y:innerHeight*.5};
   resizeAt(x,y,k);
 };
 window.addEventListener('keydown',e=>{
  if(!open)return;
  if(e.key==='Tab')return;
  if((e.key==='Enter'||e.code==='Space')&&e.target.closest('button'))return;
  e.stopImmediatePropagation();e.preventDefault();
  if(e.key==='Escape'||mapKey(e))return close();
  if(e.key==='Enter'){if(chosen)land();else setPoint(centre.clone())}
  if(e.code==='Equal'||e.code==='Minus')resizeAt(innerWidth*.5,innerHeight*.5,e.code==='Equal'?.76:1/.76);
  const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown');
  if(dx||dy){
    const p=chosen?pin:centre;
    setPoint(new T.Vector2(p.x+getScale()*(dx*eastX+dy*northX)*8,p.y+getScale()*(dx*eastZ+dy*northZ)*8));
  }
 },true);
 return {begin,close,redraw,focusHunt,get active(){return open}};
}
