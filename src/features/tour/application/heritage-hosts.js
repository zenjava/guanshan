import {sites} from './tour-places.js';
import {stories} from '../domain/heritage-host-stories.js';
import {hostStage} from '../rendering/host-stage.js';
import {hostSession} from '../ui/host-session.js';
import {hostInput} from '../input/host-input.js';
const {sin,cos,PI}=Math;
const talkRadius=5.4;

// Measured from the same landing as "门前步行". Stay off the central
// approach, the ends of the parapet and the paired pillars at 建南居.
function positionFor(h,terrain,walker,position) {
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
    return position(X,Y,Z);
  }
  return null;
}

export function createHeritageHosts({scene,camera,walker,terrain,canvas,guide,duel,equipment,flight,enterWalk}){
  const stage=hostStage(scene,camera,walker);
  const {node}=stage;
  const registry=sites.map((site,index)=>({
    site,index,node,story:stories[site.id],height:.941+.029*cos(index*1.61),
    baseYaw:site.orientation-PI,position:null,actor:null
  }));
  let nearest,talking,page=0,lastTime=0,startTime=0,live=false;
  const ui=hostSession({start:()=>open(nearest),close,study,next});
  function locate(){
    if(registry[0].position)return;
    // Do not initialize the walker or compile any character just for a
    // photograph, aerial view or building preview.
    for(const host of registry)host.position=positionFor(host.site,terrain,walker,stage.position);
  }
  function available(){
    return live&&!talking&&!duel.active&&!flight.active&&!guide.open
      &&!walker.onRoof&&!walker.airborne&&!walker.portrait&&!equipment.open
      &&!equipment.armed&&!equipment.aiming&&!ui.blocked;
  }
  function hidePrompt(){
    nearest=null;input.clear();ui.dismiss();
  }
  function route(id){
    try{history.replaceState(null,'','#'+id)}catch{}
  }
  function open(host,direct=false){
    if(!host?.position||!host.story||(!direct&&!available()))return false;
    equipment.cancel();
    hidePrompt();
    talking=host;page=0;startTime=lastTime;
    stage.hideVisitor();
    ui.active(true);
    ui.show(host,page);
    route('host-'+host.site.id);
    return true;
  }
  function visit(site){
    if(duel.active||ui.busy)return false;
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
    ui.active(false);stage.restoreVisitor();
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
  const input=hostInput(canvas,{
    ui,close,next,available,open,near:()=>nearest,inChat:()=>!!talking,hit:stage.hit,
    blur(){hidePrompt();node.visible=false}
  });
  function showPrompt(host){
    const point=host&&available()&&stage.project(host);
    if(!point)return hidePrompt();
    nearest=host;
    ui.suggest(host,point);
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
    if(talking)stage.frameHost(talking,ui.portrait);
    for(const h of registry){
      if(!h.position)continue;
      const d=h.position.distanceToSquared(player);
      if((talking&&talking!==h)||d>26*26){
        stage.release(h);
        continue;
      }
      stage.animate(h,player,dt,t,talking,startTime);
      if(!talking&&d<best&&Math.abs(h.position.y-player.y)<.91){near=h;best=d}
    }
    if(near||nearest)showPrompt(near);
  }
  function dispose(){
    close(false);guide.bindHost(null);input.dispose();ui.dispose();
    stage.dispose();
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
