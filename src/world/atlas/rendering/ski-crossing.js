import * as T from 'three';
import {air} from '../../weather/application/weather.js';
import {AXIS,makeLine,stationSites} from '../../../features/snow/domain/snow-lift-path.js';
import {createSnowLift} from '../../../features/snow/application/snow-lift.js';
import {courseFurniture} from '../../../features/snow/rendering/snow-terrain-course.js';
import {stations as stationNames} from '../../../features/snow/application/snow-course.js';
import {kit,painted} from './statues/mesh.js';
import {ridge} from '../application/sites.js';
import {snowSurvey} from './ranges.js';
import {makeSkiWoods} from './ski-woods.js';

// Each line has its own drive at the middle station. Keep all four roofs
// and the same chair / gondola colour coding at map scale.
const terminals=[[0,8,-1,true],[1,7,1,true],[1,-7,-1,false],[2,-9,1,false]];
function outline(parent,stations){
  const model=kit();
  for(const [i,dz,dir,red] of terminals){
    const {x,y,z}=stations[i],v=z+dz+dir*.68,tone=red?0xe63d28:0x008593;
    model.block(x,y-.1,v,16.14,.302,12.77,0x84919a);
    model.block(x,y+5.11,v,16.71,.32,13.09,0x263d4d);
    model.block(x,y+5.71,v,16.55,1.23,12.95,tone);
    model.block(x,y+6.37,v,16.79,.36,13.22,0xf2f7ff);
    model.block(x,y+6.56,v+.47*dir,14.66,.16,10.32,0xd3e2eb);
    model.pole([x,y,v],[x,y+4.98,v],.68,0x364a59,7,.47);
    model.block(x-6.58,y+1.66,v+3.19*dir,2.47,3.23,3.72,0x78442a);
    model.block(x-6.58,y+2.24,v+3.19*dir,2.52,1.5,3.78,0x304c60);
    for(const edge of [-1,1])model.block(x+edge*7.832,y+2.44,v-dir*5.47,.31,4.91,.49,0x85959f);
  }
  return model.make(painted(),'霁雪岭 · 远望索道三站',parent);
}

// The line survey is relatively expensive, so only request it upon entry
// into the ski district. The lighter mast batch preserves the silhouette
// without making the whole world render the station interiors.
function liftTrail(parent,route,stations){
  const model=kit(),rails=[];
  for(const from of [1,2]){
    const line=makeLine(route,stations,from);
    for(const p of line.pylons){
      const z=p.z;
      model.pole([AXIS,p.base-2,z],[AXIS,p.y-.69,z],.48,0x61737a,6,.34);
      model.block(AXIS,p.y-.84,z,6.55,.36,.65,0x485864);
    }
    for(let i=1;i<line.path.length;i++){
      const a=line.path[i-1],b=line.path[i];
      // One path on the aerial view. Both full cable profiles replace it
      // before the distance between rails becomes apparent.
      rails.push(AXIS,a.y,a.z,AXIS,b.y,b.z);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(rails,3));
  const cables=new T.LineSegments(geometry,new T.LineBasicMaterial({color:0x465765,opacity:.48,transparent:true,depthWrite:false}));
  cables.raycast=()=>{};
  model.make(painted(),'索道 · 远景横担',parent);
  parent.add(cables);
}

function stationDetail(parent,camera,route){
  const detail=new T.Group(),structure=new T.Group();
  const env={time:0,wind:new T.Vector3(),compact:innerWidth<760};
  const changeCourse=courseFurniture(detail,route,env);
  const lift=createSnowLift({scene:structure,camera,route,env});
  detail.add(structure);
  detail.traverse(object=>{
    object.receiveShadow=object.castShadow=false;
    object.raycast=()=>{};
  });
  parent.add(detail);
  // Mount directly in the rotating survey frame. Its culling boxes and
  // chair clock use local metres and seconds, exactly as in the ski mode.
  let last=air.uSeconds.value;
  return {detail,update(){
    const {x,y:z}=air.uVelocity.value;
    env.time=air.uSeconds.value;
    env.wind.set(x*ridge.b-z*ridge.a,0,x*ridge.a+z*ridge.b);
    const dt=Math.max(0,env.time-last);last=env.time;
    lift.update(dt);
    changeCourse(camera);
    for(const child of structure.children){
      for(const m of child.children){
        if(m.isInstancedMesh)continue;
        // updateStructures controls the ladders and sheaves itself.
        if(m.name==='索塔 · 爬梯'||m.name==='索塔 · 托索轮')continue;
        m.visible=Math.abs(m.position.z-camera.position.z)<(m.name==='运载索'?810:640);
      }
    }
  }};
}

export function skiCrossing(tile){
  const {group,end}=tile,route=snowSurvey(),stations=stationSites(route);
  const buildings=terminals.map(([i,dz,dir])=>{
    const {x,z,y}=stations[i];
    const [X,Y,Z]=ridge.at(x,y,z+dz);
    return {X,Y,Z,dir,id:'霁雪岭 · '+stationNames[i]};
  });
  function terminalAt(x,z,roof){
    for(const b of buildings){
      const dx=x-b.X,dz=z-b.Z;
      if(Math.abs(dx)>12||Math.abs(dz)>12)continue;
      const u=dx*ridge.b-dz*ridge.a,v=(dx*ridge.a+dz*ridge.b)*b.dir;
      const side=Math.abs(u);
      if(side>8.4||Math.abs(v-.68)>6.61)continue;
      if(roof){
        const h=side<7.33&&Math.abs(v-1.15)<5.16?6.638:6.55;
        return {id:b.id,y:b.Y+h};
      }
      // The loading platform is open. Test the operator hut and steel
      // columns separately so the skier can walk under the canopy.
      if(Math.abs(u+6.58)<1.56&&Math.abs(v-3.87)<2.16||
          u*u+v*v<1.04||side<.85&&Math.abs(v-4.75)<.94||
          Math.abs(side-7.83)<.49&&Math.abs(v+4.79)<.56)return true;
    }
    return roof?null:false;
  }
  const stationRoof=(x,z)=>terminalAt(x,z,true);
  const stationBlocked=(x,z)=>terminalAt(x,z,false);
  const gear=new T.Group(),woods=new T.Group(),trail=new T.Group();
  gear.name='霁雪岭 · 双线索道与赛道';
  woods.name='霁雪岭 · 冬青云杉与冰碛石';
  group.add(gear,woods);gear.add(trail);
  const distant=outline(gear,stations);
  const position=new T.Vector3(),camera={position};
  let detail,sparse,forest;
  function update(view,renderer){
    if(!view)return;
    const {x,y,z}=view.position;
    position.set(ridge.u(x,z),y-ridge.y,ridge.v(x,z));
    const closest=T.MathUtils.clamp(position.z,end,0);
    const distance=Math.hypot(position.x,position.y-route.valley(0,closest),position.z-closest);
    const map=view.isOrthographicCamera;
    const close=!map&&distance<(detail?.detail.visible?875:760);
    distant.visible=!close;
    trail.visible=!close&&!map&&distance<1500;
    if(trail.visible&&!sparse){liftTrail(trail,route,stations);sparse=true}
    if(close){
      detail??=stationDetail(gear,camera,route);
      detail.update();
    }
    if(detail)detail.detail.visible=close;
    woods.visible=!map&&distance<1360;
    if(woods.visible){
      forest??=makeSkiWoods(woods,tile,route,stations);
      forest(position,renderer);
    }
  }
  let readings;
  function survey(ground){
    if(readings)return readings;
    const sections=[['main',0,4650,{}],['black',1530,2130,{black:true}],['blue',2895,3870,{blue:true}]];
    readings=sections.map(([lane,start,finish,plan])=>{
      let err=0,largest=0,worstAt=0,n=0,covered=0;
      for(let s=start;s<=finish;s+=5){
        const p=route.at(s,0,plan);
        const [X,Y,Z]=ridge.at(p.x,p.y,p.z);
        const h=tile.height(p.x,p.z);
        if(ground(X,Z)>h+.01)covered++;
        const delta=Math.abs(Y-h);
        err+=delta;n++;
        if(delta>largest){largest=delta;worstAt=s}
      }
      return {lane,n,mean:err/n,largest,worstAt,covered};
    });
    return readings;
  }
  return {gear,woods,stations,update,survey,stationRoof,stationBlocked};
}
