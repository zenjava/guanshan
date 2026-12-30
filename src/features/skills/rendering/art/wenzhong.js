import { Color, Vector3 } from 'three';
import { profile } from '../strokes.js';

const { sin, cos, PI, abs, exp, min, max } = Math;
const V = () => new Vector3(), TAU = 2 * PI;
const clamp = x => min(1, max(0, x));
const smooth = x => (x = clamp(x), x*x*(3-2*x));
const hues = (...list) => list.map(x=>new Color(x));
const [ice, gold, leather, garnet, shadow] = hues('#fffbdb','#ffd56d','#451d22','#d83419','#210f22');
// The older, dark-gold mace releases violet thunder. The second has a
// moon-silver spine and blue-green enamel. Each bears the eleven sleeves
// of the actual weapons in Wen Zhong's hands.
const brass = hues('#592020','#9c4911','#e99733','#ffda61','#fff5bb');
const pair = [
  {body:hues('#220e30','#501861','#9640a6','#ee95fe','#fff3fd'), edge:brass,
    bolt:new Color('#ca7bff'),light:new Color('#ffdaff'),cord:garnet},
  {body:hues('#162338','#153d57','#198b9e','#68e5db','#e8ffff'),
    edge:hues('#1f2c5c','#46588b','#949dc9','#d7e5ff','#efffff'),
    bolt:new Color('#4edbff'),light:new Color('#cafeff'),cord:new Color('#10a3ac')},
];

// The grip, beast ferrule, articulated sections and point add to one.
// At contact the straightened weapon fits the collision line exactly.
const joints = [0,.12,.205];
for(let k=1;k<=11;k++) joints.push(.205+.732*k/11);
joints.push(1);
const count=joints.length-1;
const track=()=>Array.from({length:count+1},V);
const lookup=Array.from({length:8},(_,k)=>[cos(TAU*k/8),sin(TAU*k/8)]);

function axis(from,to,zone,pulse,which) {
  const f=V().subVectors(zone?.end??to,zone?.origin??from).setY(0);
  if(f.lengthSq()<1e-8) f.set(0,0,1);
  const extent=zone ? f.length() : 10;
  f.normalize();
  if(which && !zone) f.set(f.z,0,-f.x);
  const start=zone ? zone.origin.clone() : to.clone().addScaledVector(f,-5);
  return {start,f,side:V().set(f.z,0,-f.x),dy:zone ? zone.end.y-zone.origin.y : 0,
    extent, width:zone?.width??pulse.radius, delay:pulse.delay, which, palette:pair[which]};
}

// Reconstruct the whole chain from its hinge angles, never stretching the
// links. The sweep propagates outwards before contact, then a much smaller
// rebound travels back. Re-evaluating this function gives exact motion trails
// after a pause, seek, or a skipped frame.
function pose(chain,line,dt) {
  const { start,f,side,which,extent,dy }=line;
  const wind=smooth(-dt/.235), life=max(0,dt);
  const recoil=exp(-11*life)*sin(28*life);
  const base=(which ? .245 : .61)+wind*(which?1.61:.83)+.14*recoil;
  chain[0].copy(start).addScaledVector(side,(which ? .7 : -1.43)*wind+.09*recoil);
  chain[0].y+=base;
  for(let i=1;i<=count;i++){
    const u=(joints[i]+joints[i-1])*.5, len=extent*(joints[i]-joints[i-1]);
    const bend=smooth(-dt/(.254-.164*u));
    const curl=sin(7*u+12*dt+1.85);
    const turn=which ? bend*(-.18+.275*curl) : bend*(.46+.79*curl);
    const rise=which ? bend*(.295+.349*sin(u*6-10*dt)) : bend*(.071+.21*curl);
    const bounce=sin(33*life-4*u)*exp(-10*life)*smooth(life/.045);
    const angle=turn+.13*bounce, pitch=rise+.093*bounce;
    chain[i].copy(chain[i-1]).addScaledVector(f,len*cos(angle)*cos(pitch))
      .addScaledVector(side,len*sin(angle)*cos(pitch));
    chain[i].y+=len*(sin(pitch)+dy/extent);
  }
}

export default function wenzhong({add,beam,tint,glow,camera,right,up}) {
  const chain=track(), echoes=track();
  const root=V(),forward=V(),cross=V(),lift=V(),eye=V(),half=V(),normal=V();
  const a=V(),b=V(),c=V(),d=V(),e=V(),g=V(),h=V(),r=V(),s=V();
  const lamp=V().set(-.34,.86,.39).normalize();
  const rowA=Array.from({length:8},V),rowB=Array.from({length:8},V);
  const colorA=Array.from({length:8},()=>new Color()),colorB=Array.from({length:8},()=>new Color());
  let last=rowA, next=rowB, low=colorA, high=colorB, length=0, opacity=0;
  function frame(i,fade) {
    root.copy(chain[i]);forward.subVectors(chain[i+1],root);
    length=forward.length();
    forward.normalize();
    cross.set(forward.z,0,-forward.x).normalize();
    lift.crossVectors(forward,cross);
    eye.subVectors(camera.position,root);
    opacity=fade*smooth((eye.length()-.34)/1.14);
    half.copy(eye.normalize()).add(lamp).normalize();
  }
  function at(out,u,x,y) {
    return out.copy(root).addScaledVector(forward,u*length).addScaledVector(cross,x).addScaledVector(lift,y);
  }
  // Swept octagonal metalwork. The longitudinal flutes catch a travelling
  // specular highlight; each groove has a separate dark bottom and rolled lip.
  function collar(u,width,height,colors,level,first=false,offset=0) {
    for(let j=0;j<8;j++){
      const x=lookup[j][0], y=lookup[j][1];
      at(next[j],u,width*x,height*y+offset);
      normal.copy(cross).multiplyScalar(x).addScaledVector(lift,y);
      const key=normal.dot(lamp), reflection=max(0,normal.dot(half));
      const value=clamp(.19+level+.24*key+.54*reflection**15)*3.999;
      const k=value|0;
      high[j].copy(colors[k]).lerp(colors[k+1],value-k);
    }
    if(!first){
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        // Both shared streams are double-sided with depth writes disabled.
        // Suppress the rear facets to preserve the enamel from either side.
        normal.subVectors(last[k],last[j]);
        h.subVectors(next[k],last[j]);normal.cross(h);
        if(normal.dot(r.subVectors(camera.position,last[j]))<=0)continue;
        tint.gouraud(last[j],last[k],next[k],next[j],low[j],low[k],high[k],high[j],opacity);
      }
    }
    const swap=last;last=next;next=swap;
    const tintSwap=low;low=high;high=tintSwap;
  }
  function flash(p,size,color,alpha) {
    a.copy(p).addScaledVector(right,-size).addScaledVector(up,-size);
    b.copy(p).addScaledVector(right,size).addScaledVector(up,-size);
    c.copy(p).addScaledVector(right,size).addScaledVector(up,size);
    d.copy(p).addScaledVector(right,-size).addScaledVector(up,size);
    glow.quad(a,b,c,d,color,alpha,alpha,profile.bloom);
  }
  function grip(palette,t) {
    const {edge,body,cord}=palette;
    collar(0,0,0,edge,.14,true);
    collar(.042,.139,.139,edge,.6);
    collar(.128,.181,.181,body,.26);
    collar(.171,.127,.127,edge,.58);
    collar(.216,.097,.097,edge,.18);
    for(let j=0;j<8;j++){
      const pos=.222+j*.094;
      collar(pos+.045,.113,.113,body,.28);
      collar(pos+.092,.097,.097,body,.035);
    }
    collar(.98,.159,.159,edge,.56);
    collar(1,.158,.158,edge,.1);
    // Woven leather and a split silk knot streaming back from the pommel.
    for(let k=0;k<2;k++){
      for(let j=0;j<=24;j++){
        const u=j/24,v=12*PI*u+k*PI;
        at(b,.218+.75*u,.112*cos(v),.112*sin(v));
        if(j && eye.dot(normal.subVectors(b,root).addScaledVector(forward,-length*(.218+.75*u)))>0)
          beam(a,b,.028,k?leather:cord,opacity,opacity,false);
        a.copy(b);
      }
      for(let j=0;j<=9;j++){
        const u=j/9,flap=sin(6*u-23*t+k),side=(k?1:-1);
        at(c,-u*(.71+.12*k),u*(side*.18+flap*.09),u*(-.108+.105*cos(6*u-19*t)));
        d.copy(c).addScaledVector(lift,(1-u*.88)*.083);
        if(j)tint.gouraud(a,b,d,c,shadow,cord,cord,shadow,opacity);
        a.copy(c);b.copy(d);
      }
    }
  }
  function lion(palette,power) {
    const {edge,body,light,bolt}=palette;
    collar(-.03,.122,.129,edge,.12,true);
    collar(.013,.191,.211,edge,.53);
    collar(.08,.265,.289,edge,.22);
    collar(.183,.288,.28,edge,.57);
    collar(.235,.221,.256,body,.03);
    collar(.304,.245,.282,edge,.36);
    collar(.47,.251,.243,edge,.58,false,.026);
    collar(.554,.218,.193,edge,.12);
    collar(.646,.208,.185,edge,.44);
    collar(.725,.172,.135,body,.023);
    collar(.803,.161,.144,edge,.45);
    collar(.892,.206,.139,edge,.6);
    collar(1,.148,.125,edge,.05);
    for(let sign=-1;sign<=1;sign+=2){
      // Horns follow a recurved quadratic profile, lit from the upper ridge.
      for(let j=0;j<=7;j++){
        const u=j/7,q=1-u;
        at(c,.366-.38*u,sign*(.115+.192*u),.15+.381*u-.155*u*u);
        d.copy(c).addScaledVector(lift,.149*q);
        if(j){
          tint.gouraud(a,b,d,c,edge[0],edge[3],edge[4],edge[1],opacity);
          beam(b,d,.019*q+.008,edge[4],opacity,opacity,false);
        }
        a.copy(c);b.copy(d);
      }
      if(eye.dot(cross)*sign<-.32) continue;
      at(a,.38,sign*.258,.172);at(b,.69,sign*.21,.055);
      beam(a,b,.119,shadow,opacity,opacity,false);
      beam(a,b,.048,gold,opacity,opacity,false);
      at(e,.52,sign*.252,.075);
      a.copy(e).addScaledVector(forward,-.061);b.copy(e).addScaledVector(forward,.059);
      beam(a,b,.089,bolt,opacity);
      a.copy(e).addScaledVector(lift,-.04);b.copy(e).addScaledVector(lift,.041);
      beam(a,b,.027,light,opacity,opacity,false);
      flash(e,.216,bolt,opacity*(.42+.39*power));
      at(a,.68,sign*.163,-.045);at(b,.915,sign*.131,-.132);
      at(c,.769,sign*.17,-.159);
      tint.gouraud(a,b,c,a,edge[0],ice,gold,edge[0],opacity);
    }
  }
  function sleeve(i,palette,t,sign,power) {
    const {body,edge,light,bolt}=palette;
    const q=(i-2)/11, w=.147-.07*q,energy=.5+.5*sin(4*q-16*t);
    collar(-.022,w*.75,w*.75,body,.02,true);
    collar(.036,w,w,edge,.39);
    collar(.103,w*1.127,w*1.127,edge,.646);
    collar(.222,w,w,edge,.21);
    collar(.252,w*.96,w*.96,body,.09);
    collar(.66,w*.884,w*.884,body,.32+.21*energy);
    collar(.914,w*.801,w*.801,edge,.39);
    collar(1.022,w*.663,w*.663,edge,.07);
    // One inlaid lozenge on each broad side. Avoid showing the back
    // engraving through the shaft when it turns away from the camera.
    const side=eye.dot(cross)<0?-1:1;
    at(a,.268,side*w,0);at(b,.45,side*w*.92,w*.469);
    at(c,.857,side*w*.77,0);at(d,.45,side*w*.92,-w*.469);
    tint.gouraud(a,b,c,d,edge[2],edge[4],edge[1],edge[0],opacity);
    at(a,.375,side*w,0);at(b,.711,side*w*.867,0);
    beam(a,b,w*.19,light,opacity*.8,opacity*.8,false);
    // Arc endpoints are physical rivets. Two intermediate points jitter
    // continuously while the root of each discharge stays on its collar.
    const exposure=opacity*(1-.68*abs(eye.dot(forward))**6);
    for(let j=0;j<=5;j++){
      const f=j/5, phase=(i+f)*1.56*sign+7*t;
      const flare=sin(f*PI)*(.102+.046*sin(87*t+11*i+j*27)+.159*power);
      const radius=w*(1.06-.23*f)+flare;
      at(b,f,radius*cos(phase),radius*sin(phase));
      if(j){
        const alpha=exposure*(.43+.34*energy+.18*power);
        beam(a,b,.043+.03*power,bolt,alpha);
        beam(a,b,.015+.009*power,light,alpha,alpha,false);
      }
      a.copy(b);
    }
  }
  function sweep(line,dt,alpha) {
    const {palette}=line;
    pose(echoes,line,dt-.051);
    for(let i=0;i<count;i++){
      const v=(.35+.65*joints[i])*alpha;
      tint.quad(chain[i],chain[i+1],echoes[i+1],echoes[i],palette.bolt,v*.35,0);
      glow.quad(chain[i],chain[i+1],echoes[i+1],echoes[i],palette.bolt,v*.32,0);
      beam(echoes[i],echoes[i+1],.026,palette.light,v*.41,v*.47,false);
    }
  }
  function land(line,t,fade) {
    const {start,f,side,extent,width,dy,which,palette}=line;
    const life=fade*(1-smooth(t/.616));
    const kick=exp(-14*t),spread=(1-exp(-14*t))*width;
    // Draw ground fractures before the steel. Both axes remain legible at
    // the junction, without suggesting a circular third damage region.
    for(let j=0;j<=32;j++){
      const u=j/32,alt=.051+u*dy, jag=sin(j*14.67+which)*.122*sin(PI*u);
      b.copy(start).addScaledVector(f,u*extent).addScaledVector(side,jag);b.y+=alt;
      if(j){
        beam(a,b,.123+.146*kick,shadow,life*.76,life*.76,false);
        beam(a,b,.04+.063*kick,palette.bolt,life);
        beam(a,b,.017+.014*kick,palette.light,life,life,false);
      }
      a.copy(b);
    }
    for(let j=0;j<22;j++){
      const u=(j+.4)/22, sign=(j%2?1:-1), offset=.028*sin(11*j);
      const decay=life*(.35+.42*kick+.12*sin(j*27));
      a.copy(start).addScaledVector(f,extent*u);a.y+=.054+u*dy;
      b.copy(a).addScaledVector(side,sign*spread*(.38+.12*cos(61*j))).addScaledVector(f,offset+.12);
      c.copy(a).addScaledVector(side,sign*spread*(.69+.19*cos(11*j))).addScaledVector(f,offset);
      beam(a,b,.038,palette.light,decay,decay,false);beam(b,c,.026,palette.bolt,decay,0,false);
      const lifeTime=t-.0028*(j%7), prev=max(0,lifeTime-.036);
      if(lifeTime<=0)continue;
      const velocity=1.94+.92*sin(37*j);
      if(velocity-4.905*lifeTime<0)continue;
      e.copy(side).multiplyScalar(sign*(.99+.71*sin(j*12))).addScaledVector(f,.64*cos(j*33));
      c.copy(a).addScaledVector(e,lifeTime); c.y+=lifeTime*(velocity-4.905*lifeTime);
      d.copy(a).addScaledVector(e,prev); d.y+=prev*(velocity-4.905*prev);
      beam(d,c,.031,j%3?palette.light:gold,0,life);
    }
  }
  function draw(line,cue) {
    const {which,delay,palette}=line, {age,fade}=cue;
    const dt=age-delay;
    if(dt<-.315||dt>=.62)return;
    if(dt>=0)land(line,dt,fade);
    const strength=fade*smooth((dt+.315)/.106)*smooth(age/.059)*(1-smooth((dt-.063)/.29));
    if(strength<.002)return;
    const power=exp(-abs(dt)*16);
    pose(chain,line,dt);
    if(dt<.104)sweep(line,dt,strength*(1-smooth((dt+.008)/.112)));
    // Transparent stream, so emit the distant links first.
    const reverse=camera.position.distanceToSquared(chain[0])<camera.position.distanceToSquared(chain[count]);
    for(let k=0;k<count;k++){
      const i=reverse?count-1-k:k;
      frame(i,strength);
      if(opacity<.003)continue;
      if(i===0)grip(palette,age);
      else if(i===1)lion(palette,power);
      else if(i<count-1)sleeve(i,palette,age,which?-1:1,power);
      else{
        const edge=palette.edge;
        collar(-.05,.063,.063,edge,.08,true);
        collar(.037,.106,.106,edge,.5);
        collar(.24,.138,.138,edge,.19);
        collar(.38,.091,.091,edge,.56);
        collar(1,0,0,edge,.72);
        flash(chain[count],.32+.41*power,palette.bolt,opacity);
      }
    }
  }
  // Even with both lines resolving at once, budget for every face (before
  // culling): grip 242, lion 144, eleven links 803, tip 33, trail 42,
  // impacts 216. Two copies use at most 2,960 tinted + emissive quads.
  return (skill,from,to,cue,zones)=>{
    const first=axis(from,to,zones?.[0],cue.pulses[0],0);
    const second=axis(from,to,zones?.[1],cue.pulses[1]??cue.pulses[0],1);
    add(cue.duration,()=>{
      draw(first,cue);
      draw(second,cue);
    });
  };
}
