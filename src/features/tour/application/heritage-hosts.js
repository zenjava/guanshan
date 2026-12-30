import * as T from 'three';
import {sites} from './tour-places.js';
import {stories} from '../domain/heritage-host-stories.js';
import {hostModels,animateHost} from '../rendering/heritage-host-model.js';
import {hostUi} from '../ui/heritage-host-ui.js';

const {sin,cos,PI}=Math;
const {clamp}=T.MathUtils;
const compact='(max-aspect-ratio:4/5),(max-width:560px) and (orientation:portrait)';
const overlays='dialog[open],#light:not([hidden]),#jump-map:not([hidden]),#climate:not([hidden]),#sound-panel:not([hidden]),body.clean,body.round-menu';
const talkRadius=5.4;

// Measured from the same landing as "门前步行". Stay off the central
// approach, the ends of the parapet and the paired pillars at 建南居.
function positionFor(h,terrain,walker) {
  const [x,y,z]=h.arrival;
  const stand=h.id==='fanzai'?[.88,.31]:h.id==='gongcang'?[.93,.39]:[1,1.34];
  const yaw=h.orientation;
  for(const [left,ahead] of [stand,[-stand[0],stand[1]],[.9,.22],[-.9,.22],[.8,.1]]){
    const X=x+left*cos(yaw)+ahead*sin(yaw),Z=z-left*sin(yaw)+ahead*cos(yaw);
    const level=(u,v)=>h.at?terrain.ground(u,v):walker.supportAt(u,v);
    const Y=level(X,Z);
    if(!Number.isFinite(Y)||Math.abs(Y-y)>.31)continue;
    if([[0,0],[.19,0],[-.19,0],[0,.19],[0,-.19]].some(([a,b])=>
      terrain.isBlocked(X+a,Z+b)||Math.abs(level(X+a,Z+b)-Y)>.12))continue;
    return new T.Vector3(X,Y,Z);
  }
  return null;
}

export function createHeritageHosts({scene,camera,walker,terrain,canvas,guide,duel,equipment,flight,enterWalk}){
  const main=document.querySelector('main'), node=new T.Group();
  node.name='观山 · 古厝讲解员';scene.add(node);
  const narrow=matchMedia(compact);
  const registry=sites.map((site,index)=>({
    site,index,node,story:stories[site.id],height:.941+.029*cos(index*1.61),
    baseYaw:site.orientation-PI,position:null,actor:null
  }));
  const origin=new T.Vector3(),ray=new T.Vector3(),projected=new T.Vector3();
  let people,nearest,talking,page=0,lastTime=0,startTime=0,live=false,press,lastPrompt;
  let hiddenVisitor=false;
  const ui=hostUi({main,start:()=>open(nearest),close,study,next});
  const {prompt}=ui;
  const listeners=new AbortController();
  function listen(el,type,fn){el.addEventListener(type,fn,{capture:true,signal:listeners.signal})}
  function locate(){
    if(registry[0].position)return;
    // Do not initialize the walker or compile any character just for a
    // photograph, aerial view or building preview.
    for(const host of registry)host.position=positionFor(host.site,terrain,walker);
  }
  function available(){
    return live&&!talking&&!duel.active&&!flight.active&&!main.inert&&!guide.open
      &&!walker.onRoof&&!walker.airborne&&!walker.portrait&&!equipment.open
      &&!equipment.armed&&!equipment.aiming&&!document.querySelector(overlays);
  }
  function hidePrompt(){
    nearest=press=lastPrompt=null;
    prompt.hidden=true;
  }
  function route(id){
    try{history.replaceState(null,'','#'+id)}catch{}
  }
  function open(host,direct=false){
    if(!host?.position||!host.story||(!direct&&!available()))return false;
    equipment.cancel();
    hidePrompt();
    talking=host;page=0;startTime=lastTime;
    const visitor=walker.weaponSocket.parent;
    hiddenVisitor=visitor.visible;
    visitor.visible=false;
    main.inert=true;
    document.body.classList.add('host-chat');
    ui.show(host,page);
    route('host-'+host.site.id);
    return true;
  }
  function visit(site){
    if(duel.active||main.inert||document.querySelector('dialog[open],#jump-map:not([hidden])'))return false;
    const host=registry.find(h=>h.site===site);
    locate();
    if(!host?.position)return false;
    enterWalk();
    equipment.cancel();
    if(equipment.armed)equipment.equip('none');
    const [x,,z]=site.arrival;
    walker.dropAt(x,z,site.at?terrain.ground(x,z):walker.supportAt(x,z),false,true);
    walker.faceView(site.orientation,.127);
    return open(host,true);
  }
  function close(returnToWalk=true){
    if(!talking)return;
    talking=null;
    ui.hide();
    main.inert=false;
    document.body.classList.remove('host-chat');
    if(hiddenVisitor&&walker.active)walker.weaponSocket.parent.visible=true;
    if(returnToWalk){
      route('person');
      canvas.focus({preventScroll:true});
    }
  }
  function study(){
    const h=talking.site;
    close(false);
    guide.visit(h.id,true,true);
  }
  function next(){
    if(page)return close();
    page=1;startTime=lastTime;
    ui.show(talking,page);
  }
  guide.bindHost(visit);
  // The map and photo viewer suspend the scene loop. Drop any existing
  // prompt immediately, before the next frame, when either takes focus.
  listen(document,'focusin',()=>{
    if(!talking&&nearest&&(main.inert||document.querySelector(overlays))){
      hidePrompt();
      node.visible=false;
    }
  });
  // This listener precedes the scene's route handler, so a link can never
  // strand an inert main UI or a hidden visitor in another view.
  listen(window,'hashchange',()=>close(false));
  listen(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
    if(!talking){
      if(e.code!=='KeyN'||e.repeat||!nearest||!available()||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
      e.preventDefault();e.stopImmediatePropagation();
      open(nearest);
      return;
    }
    e.preventDefault();e.stopImmediatePropagation();
    if(e.key==='Tab')ui.cycle(e.shiftKey);
    else if(!e.repeat){
      if(e.key==='Escape')close();
      else if(e.code==='KeyN')next();
      // Handle button activation here, before the walking controller can
      // interpret Space as a sprint and without relying on keyup focus.
      else if(['Space','Enter','NumpadEnter'].includes(e.code)&&e.target.matches?.('#host-dialog button'))e.target.click();
    }
  });
  // A tap on the visible body also opens a conversation. A drag, a pinch
  // or a press with hunting equipment never counts as a tap.
  function onBody(e){
    if(!nearest||!available())return false;
    const p=nearest.position;
    const head=projected.set(p.x,p.y+1.78*nearest.height,p.z).project(camera);
    const x=(head.x+1)*innerWidth*.5,y=(1-head.y)*innerHeight*.5;
    const foot=projected.copy(p).project(camera);
    const height=(1-foot.y)*innerHeight*.5-y;
    return e.clientY>=y&&e.clientY<=y+height&&Math.abs(e.clientX-x)<Math.max(16,height*.154);
  }
  listen(canvas,'pointerdown',e=>{
    press=e.button===0&&e.isPrimary&&onBody(e)?{x:e.clientX,y:e.clientY,id:e.pointerId,host:nearest}:null;
  });
  listen(canvas,'pointermove',e=>{
    if(press&&Math.hypot(press.x-e.clientX,press.y-e.clientY)>=4)press=null;
  });
  listen(canvas,'pointercancel',()=>{press=null});
  listen(canvas,'pointerup',e=>{
    const tap=press;press=null;
    if(tap&&tap.id===e.pointerId&&tap.host===nearest&&onBody(e))open(nearest);
  });
  function frameHost(host){
    const {position:p,baseYaw:y,height:h}=host, portrait=narrow.matches;
    const distance=portrait?1.90:1.51;
    const offset=host.site.id==='H12' ? -1.04 : portrait ? .16 : .39;
    camera.position.set(p.x+sin(y)*distance-cos(y)*offset,p.y+h*1.55,p.z+cos(y)*distance+sin(y)*offset);
    camera.fov=portrait?46:41;
    camera.lookAt(p.x,p.y+h*(portrait?1.19:1.359),p.z);
    if(!portrait)camera.rotateY(-Math.atan(.394*camera.aspect*Math.tan(camera.fov*PI/360)));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
  function showPrompt(host){
    if(!host||!available())return hidePrompt();
    const p=host.position;
    const point=projected.set(p.x,p.y+1.91*host.height,p.z).project(camera);
    if(point.z<0||point.z>1||Math.abs(point.x)>1||point.y>1||point.y<-.9)return hidePrompt();
    origin.set(p.x,p.y+1.41,p.z);
    ray.subVectors(camera.position,origin);
    const d=ray.length();
    if(walker.clearance(origin,ray.normalize(),d)<d-.12)return hidePrompt();
    nearest=host;
    if(lastPrompt!==host){
      prompt.querySelector('span').textContent='听'+host.story[0]+'讲古厝';
      prompt.setAttribute('aria-label',host.site.title+' · 听'+host.story[0]+'讲古厝');
      prompt.hidden=false;
      lastPrompt=host;
    }
    prompt.style.left=clamp((1+point.x)*innerWidth/2,82,innerWidth-82).toFixed(1)+'px';
    prompt.style.top=clamp((1-point.y)*innerHeight/2,64,innerHeight-70).toFixed(1)+'px';
  }
  function update(dt,t,mode,match){
    lastTime=t;
    live=mode===5&&match<0&&!flight.active&&!duel.active;
    if(talking&&(!live||guide.open||walker.airborne||walker.portrait))close(false);
    node.visible=live&&!walker.portrait&&!equipment.armed&&!equipment.aiming;
    if(!node.visible){if(nearest)hidePrompt();return}
    locate();
    const player=walker.position;
    let near=null,best=talkRadius*talkRadius;
    if(talking)frameHost(talking);
    for(const h of registry){
      if(!h.position)continue;
      const d=h.position.distanceToSquared(player);
      if((talking&&talking!==h)||d>26*26){
        if(h.actor)people.release(h);
        continue;
      }
      if(!h.actor){
        people??=hostModels(walker.weaponSocket.parent.children.find(c=>c.isSkinnedMesh));
        people.acquire(h);
      }
      animateHost(h,talking?camera.position:player,dt,t,!!talking,t-startTime);
      if(!talking&&d<best&&Math.abs(h.position.y-player.y)<.91){near=h;best=d}
    }
    if(near||nearest)showPrompt(near);
  }
  function dispose(){
    close(false);guide.bindHost(null);listeners.abort();ui.dispose();
    people?.dispose();node.removeFromParent();
  }
  return {update,dispose,get status(){
    locate();
    return {
      total:registry.length,near:nearest?.site.id||null,talking:talking?.site.id||null,
      page:talking?page+1:0,visible:node.visible?node.children.length:0,
      sites:registry.map(({site,story,position,actor})=>({
        id:site.id,guide:story?.[0],position:position?.toArray(),visible:!!actor&&node.visible,
        yaw:actor?.model.rotation.y,blocked:!position||terrain.isBlocked(position.x,position.z)
      }))
    };
  }};
}
