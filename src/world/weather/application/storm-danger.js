import {duelCue} from '../../../engine/resources/audio-events.js';
import { Vector3, MathUtils } from 'three';

const {clamp,smoothstep,lerp}=MathUtils;
const {min,max,sin,cos}=Math;

export function stormDanger({camera,walker,terrain,flight,canvas,allowed,enter,notice,cancelActions}) {
  const $=id=>document.getElementById(id);
  const damage=$('stormDamage');
  const hud=document.createElement('section');
  hud.id='bolt-state';hud.hidden=true;
  hud.innerHTML=`<div id="bolt-caption" role="status"><span></span><b></b></div>
    <div id="bolt-result" role="dialog" aria-modal="true" aria-labelledby="bolt-title" hidden>
      <h2 id="bolt-title">雷击身亡</h2><p></p>
      <div><button id="bolt-revive">原地复活</button><button id="bolt-village">返回前埕</button></div>
    </div>`;
  document.body.append(hud);
  const caption=$('bolt-caption'),result=$('bolt-result'),main=document.querySelector('main');
  const position=new Vector3(),v=new Vector3(),eye=new Vector3(),aim=new Vector3();
  const offset=new Vector3(),point=new Vector3(),axis=new Vector3();
  let pitch=0,bank=0;
  let warned=false,forced=false,wait=0,immune=0,chosen=false,age=0,landed=-1,active=false;
  let floor=0,roof=false,angle=0,startY=0,wasFlying=false,wasFocus=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const armed=()=>allowed()&&walker.active&&!walker.portrait&&!active&&walker.position.y<540;
  function sheltered(){
    const {x,y,z}=walker.position;
    const cover=terrain.roofAt(x,z);
    return cover&&cover.y>y+1.32;
  }
  function show(title,hint) {
    if(caption.firstElementChild.textContent!==title)caption.firstElementChild.textContent=title;
    if(caption.lastElementChild.textContent!==hint)caption.lastElementChild.textContent=hint;
    hud.hidden=false;caption.hidden=false;
  }
  function cancel(){
    chosen=forced=warned=false;wait=0;
    if(!active)hud.hidden=true;
  }
  function beckon(){
    if(active)return;
    enter();
    if(!armed())return notice('请在村里的露天处或低空御剑时引雷');
    if(sheltered())return notice('屋顶挡住了雷电 · 走到露天处再引雷');
    forced=warned=chosen=true;
    wait=2.65;
    show('引雷试炼','电荷聚集 · 进入屋内可躲避');
  }
  window.addEventListener('guanshan-beckon',beckon);
  damage.onchange=()=>{if(!damage.checked)cancel()};
  function prepare(dt,until,gap,random){
    immune=max(0,immune-dt);
    if(until>2.4&&!warned)chosen=false;
    if(!warned) {
      if(chosen||immune>0||!damage.checked||until>2.4||active)return false;
      chosen=true;
      if(!armed()||sheltered())return false;
      const risk=flight.active?.34:walker.onRoof?.22:.055;
      if(random()>=risk)return false;
      warned=true;wait=max(2.14,until);
    }
    if(!armed()||sheltered()) {
      const safe=armed()&&sheltered();
      cancel();chosen=true;
      if(safe)notice('已进入屋檐下 · 雷击解除');
      return false;
    }
    wait=max(0,wait-dt);
    const left=max(gap,wait);
    show((forced?'引雷试炼':'落雷预警')+' · '+left.toFixed(1)+' 秒',
      flight.active?'立即降落，寻找遮蔽':'进入屋内可躲避');
    if(left>0)return true;
    point.copy(walker.position);
    point.y+=flight.active?1.56:walker.stance==='prone'?.38:walker.stance==='crouch'?1.12:1.61;
    return point;
  }
  function surface(x,z,limit) {
    const tile=terrain.roofAt(x,z);
    roof=!!tile&&tile.y<=limit+.14;
    floor=roof?tile.y:walker.supportAt(x,z);
    if(!Number.isFinite(floor))floor=terrain.ground(x,z);
  }
  function fitSurface(){
    // Body length spans many roof tiles. Sample the actual support faces
    // along the spine and shoulders, rejecting a drop over the eaves.
    function sample(dx,dz){
      const x=position.x+dx,z=position.z+dz;
      const y=roof?terrain.roofAt(x,z)?.y:walker.supportAt(x,z);
      return Math.abs(y-floor)<.75?y:floor;
    }
    const dx=.69*sin(angle),dz=.69*cos(angle);
    pitch=-Math.atan2(sample(dx,dz)-sample(-dx,-dz),1.38);
    bank=Math.atan2(sample(dz,-dx)-sample(-dz,dx),1.38);
  }
  function hit() {
    if(active)return;
    cancel();
    active=true;
    age=0;landed=-1;pitch=bank=0;
    wasFlying=flight.active;
    position.copy(walker.position);
    startY=position.y;
    angle=walker.heading;
    eye.copy(camera.position);
    cancelActions();
    v.copy(wasFlying?flight.interrupt():walker.velocity);
    v.y=wasFlying?clamp(v.y,-16,5):min(v.y,0);
    // The sword carries away its own momentum. The rider keeps horizontal
    // velocity, then decelerates under quadratic drag during the fall.
    surface(position.x,position.z,position.y);
    if(position.y<=floor+.04){position.y=floor;landed=0;v.set(0,0,0);fitSurface()}
    wasFocus=main.inert;
    main.inert=true;
    document.body.classList.add('struck');
    result.hidden=true;
    show('遭到雷击',landed<0?'失去控制':'生命耗尽');
    walker.struck(position,v,0,landed,position.y-floor);
  }
  function revive(home) {
    if(!active||result.hidden)return;
    active=false;hud.hidden=result.hidden=true;
    main.inert=wasFocus;
    document.body.classList.remove('struck');
    immune=24;
    cancel();
    if(home||!walker.dropAt(position.x,position.z,floor,roof,true))walker.teleport('court');
    walker.faceView(angle,.21);
    canvas.focus({preventScroll:true});
    notice('已复活 · 24 秒内免受雷击');
  }
  $('bolt-revive').onclick=()=>revive(false);
  $('bolt-village').onclick=()=>revive(true);
  function integrate(dt) {
    age+=dt;
    if(landed>=0){landed+=dt;return}
    const drag=.00285*v.length();
    v.multiplyScalar(1/(1+drag*dt));
    const y=position.y+v.y*dt-4.905*dt*dt;
    v.y-=9.81*dt;
    const x=position.x+v.x*dt,z=position.z+v.z*dt;
    if(terrain.outside(x,z)){v.x=v.z=0}
    else{
      // Do not rise onto a higher roof when hitting a wall from the side.
      const tile=terrain.roofAt(x,z);
      if(tile&&tile.y>position.y+.14||terrain.ground(x,z)>position.y+.14)v.x=v.z=0;
      else {position.x=x;position.z=z}
    }
    surface(position.x,position.z,position.y);
    position.y=max(y,floor);
    if(y<=floor){
      landed=0;v.set(0,0,0);
      fitSurface();
      show('生命耗尽',roof?'落在屋顶':'已落地');
      duelCue.emit({name:'hit',x:position.x,z:position.z});
    }
  }
  function update(dt){
    if(!active)return;
    const n=Math.ceil(dt*120);
    for(let i=0;i<n;i++)integrate(dt/n);
    const gap=position.y-floor;
    const end=smoothstep(landed,0,.9);
    const settle=smoothstep(landed,0,.19);
    walker.struck(position,v,age,landed,gap,pitch*settle,bank*settle);
    const a=angle-.56-.5*end;
    const radius=lerp(5.7,3.85,end);
    offset.set(-sin(a)*radius,lerp(2.15+min(3,-v.y*.071),3.51,end),-cos(a)*radius);
    aim.copy(position);
    aim.y+=lerp(.84,.17,end);
    const free=walker.clearance(aim,axis.copy(offset).normalize(),offset.length());
    offset.setLength(min(offset.length(),max(1.35,free-.19)));
    offset.add(aim);
    const tile=terrain.roofAt(offset.x,offset.z);
    offset.y=max(offset.y,terrain.ground(offset.x,offset.z)+.85,(tile?.y??-Infinity)+.43);
    eye.lerp(offset,1-Math.exp(-dt*(landed>=0?6.2:10.8)));
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.fov=lerp(camera.fov,lerp(54,46,end),1-Math.exp(-dt*4.7));
    camera.near=.095;
    camera.updateProjectionMatrix();
    if(!reduced.matches)camera.rotateZ(.019*sin(38*age)*Math.exp(-age*5));
    if(landed<0)show('雷击坠落','离地 '+Math.ceil(gap)+' 米');
    if(landed>.98&&result.hidden){
      caption.hidden=true;result.hidden=false;
      result.querySelector('p').textContent=(wasFlying?'御剑中断 · ':'')+
        (startY-floor>1?'坠落 '+Math.round(startY-floor)+' 米 · ':'')+(roof?'落在屋顶':'落在地面');
      $('bolt-revive').focus({preventScroll:true});
    }
  }
  return {prepare,cancel,hit,update,get active(){return active},
    get status(){return {active,forced,warned,wait,age,landed,wasFlying,roof,floor,startY,immune}}};
}
