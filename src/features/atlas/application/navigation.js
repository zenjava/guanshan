import * as T from 'three';
import {ridge,cavern} from '../../../world/atlas/application/sites.js';
import {createCompass} from '../ui/compass.js';
import {findLanding} from './compass-landing.js';
import {lake} from '../../../world/water/domain/watershed.js';
import {createGrotto} from '../../cave/application/index.js';
const path={
 'fly-falls':[[162,1001,624],[-664,345,216]],
 'fly-lake':[[-38,210,43],[lake.x,lake.y,lake.z]],
 'fly-snow':[ridge.at(217,1654,333),ridge.at(4,1194,-412)]
};
const byId=id=>document.getElementById(id),replace=hash=>history.replaceState(null,'',location.pathname+location.search+hash);
const V=(...v)=>new T.Vector3(...v);
export function wayfinder({camera,terrain,walker,flight,notice,visit,goSnow,goLake,goRaft,walk,clear,reset,snapshot,blocked,back}){
  const main=document.querySelector('main'),prompt=byId('atlas-near');
  let former='',restore,returnHash='',near='';
  const cave=createGrotto({exit(){
    cave.leave();main.inert=false;
    if(restore){const done=restore;restore=null;done()}
    else visit('cave-gate',true);
    back();
  }});
  const compass=createCompass({close:hide,radius:terrain.radius,drop,rafting:!!goRaft,go(id){
    hide();
    if(id==='lake')goLake();
    else if(id==='raft')goRaft();
    else if(id==='cave')enter(false);
    else if(path[id])fly(id);
    else visit(id,true);
  }});
  function drop(site){
    const spot=findLanding(site,terrain,walker);
    if(!spot)return '此处太陡或被遮挡，请换个位置';
    // Only now leave the map. enterWalk also dismounts a hovering sword,
    // exits guide/portrait views and gives movement controls back to the player.
    hide();clear();walk();
    const {x,y,z,roof,name,yaw,pitch,offset}=spot;
    if(!walker.dropAt(x,z,y,roof,true)){
      notice('暂时无法降落，请重新选择');return;
    }
    if(Number.isFinite(yaw))walker.faceView(yaw,pitch);
    replace('#person');
    const reached=roof?'已降落在屋顶':name?'已抵达'+name:'已空降';
    notice(reached+(offset>1?' · 已避开障碍，调整 '+Math.round(offset)+' 米':' · 可自由行走'));
  }
  function hide(){
    if(!compass.visible)return;
    main.inert=false;compass.hide();
    if(location.hash==='#atlas'||location.hash==='#river-map')replace(former);
    back();
  }
  function open(id='atlas',from){
    if(blocked()&&!compass.visible)return;
    if(!compass.visible)former=from??(location.hash==='#atlas'||location.hash==='#river-map'?'':location.hash);
    flight.clear();main.inert=true;prompt.hidden=true;
    compass.open(id==='river-map'?'river':'world');
  }
  function enter(deep=false,from,source=null){
    if(blocked()||cave.active)return;
    const direct=location.hash==='#cave'||location.hash==='#cave-deep';
    restore=source||(direct&&!from?null:snapshot(from??location.hash));
    clear();reset();main.inert=true;prompt.hidden=true;
    returnHash=deep?'#cave-deep':'#cave';
    replace(returnHash);
    cave.enter(deep);
  }
  function fly(id){
    if(blocked())return;
    const [eye,target]=path[id];
    clear();walk();
    const position=V(...eye),to=V(...target);
    position.y=Math.max(position.y,terrain.ground(position.x,position.z)+39);
    const d=to.sub(position),yaw=Math.atan2(d.x,d.z);
    const pitch=Math.atan2(-d.y,Math.hypot(d.x,d.z));
    if(!flight.active)flight.start();
    const resume=flight.suspendForArena();
    resume?.(0,{position,yaw,heading:yaw,pitch,zoom:1.45});
    replace('#'+id);
    back();
  }
  function handle(key,old,source){
    if(cave.active){replace(returnHash);return true}
    if(compass.visible)hide();
    if(key==='atlas'||key==='river-map')open(key,old);
    else if(key==='cave'||key==='cave-deep')enter(key==='cave-deep',old,source);
    else if(path[key])fly(key);
    else if((key==='jiuhua-mani'||/^(putuo|jiuhua|emei|wutai)-(gold|figure|face|side|reverse|lotus)$/.test(key))&&visit(key.split('-')[0])){
      byId('figure-angles').querySelector('[data-angle="'+key.split('-')[1]+'"]').click();
    }else return false;
    return true;
  }
  function tick(free,walking){
    const {position:p}=walker;
    compass.tick(camera,p,free);
    const next=walking&&Math.hypot(p.x-cavern.x,p.z-cavern.z)<20&&Math.abs(p.y-cavern.y)<5?'进岩洞':
      walking&&Math.abs(ridge.u(p.x,p.z))<86&&ridge.v(p.x,p.z)<70&&ridge.v(p.x,p.z)>-4520?'去滑雪':'';
    if(next!==near){near=next;prompt.textContent=next}
    prompt.hidden=!next;
  }
  byId('atlas-open').onclick=()=>open();
  prompt.onclick=()=>{if(near==='进岩洞')enter();else if(near==='去滑雪')goSnow()};
  return {cave,compass,handle,enter,open,tick,get active(){return cave.active||compass.visible}};
}
