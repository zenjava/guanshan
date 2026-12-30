// Positive X points forward. All distances and bone pivots are in metres.
// Ground speed supplies the phase. No wall-clock walk cycle on a stationary cat.
import {clamp,smoothstep as S,lerp} from '../../../engine/core/scalars.js';
import {lionCycle,strideScale} from '../domain/wildlife-gait.js';
import {gameSpecies} from '../domain/wildlife-range.js';
const {abs,sin,cos,PI,sqrt,hypot,atan2,max,min,acos}=Math;
const sides=[-1,1],tau=2*PI;

function footfall(j,fore,s,u,move,run,stretch,stride,lift,bodyY,strike,support){
  const id=(fore?'1:':'-1:')+s;
  const hip=j['leg'+id],elbow=j['shin'+id],heel=j['heel'+id],paw=j['foot'+id];
  const swing=u>support,step=swing?(u-support)/(1-support):u/support;
  const travel=sin(step*PI);
  const fold=swing?travel:0;
  const extent=move*stride*stretch;
  // The end tangents give the planted foot exactly the opposite velocity
  // to the body. The paw rolls through a folded recovery, then reaches out.
  const offset=extent*(swing?(support*(step-.5)+step*(1-step)*(2*step-1)):support*.5-u);
  const push=fore?.067:-.055;
  const toeX=(fore?.565:-.593)+offset+run*push;
  const flex=fold*move;
  const curl=flex*((fore?-.49:-.31)-.32*run)*(1.23-.82*step);
  // The metatarsal sweeps back during push-off, bringing the hock
  // forward of the paw. Otherwise the thigh must over-rotate to compensate.
  const extend=(.5+.5*cos(tau*(u-support-.084)))**2;
  const heelAngle=fore?flex*(-.76+.9*step)+.18*run*cos(tau*u):
    .29*flex+move*(.23-(.83+1.014*run)*extend);
  const toeY=.097+lift+flex*((fore?.059:.046)+run*(fore?.113:.062))-.14*sin(curl);
  const glide=(fore?.306:.272)*offset;
  const v=elbow.position,w=heel.position,r=paw.position;
  const l1=hypot(v.x,v.y),l2=hypot(w.x,w.y);
  const shoulder=hip.userData.bindX+glide+run*push*.486;
  const top=hip.userData.bindY+bodyY-.81+flex*(fore?.048:.063)+.018*run*cos(tau*u);
  const dx=toeX-shoulder-r.x*cos(heelAngle)+r.y*sin(heelAngle);
  // The folded carpus stays below the elbow. Enforce the pole angle in
  // the target before IK so the knee cannot flip over the back in recovery.
  const limit=fore?-2.59:-.614;
  const reach=l2*l2-(dx-l1*cos(limit))**2;
  const bound=reach>0 ? l1*sin(limit)-sqrt(reach) : 0;
  const desired=toeY-top-r.y*cos(heelAngle)-r.x*sin(heelAngle);
  const dy=swing?min(desired,bound):desired;
  // Vertical compliance absorbs the last few mm instead of allowing the
  // foot to hover at full extension or pulling a rigid spine into the soil.
  const over=max(0,-dy-sqrt(max(.0001,(l1+l2-.001)**2-dx*dx)));
  hip.position.x=shoulder;
  hip.position.y=top-bodyY-over;
  const z=dy+over,len=clamp(hypot(dx,z),abs(l1-l2)+1e-5,l1+l2-1e-5);
  const q=atan2(z,dx)+(fore?-1:1)*acos(clamp((l1*l1+len*len-l2*l2)/(2*l1*len),-1,1));
  const angle=atan2(z-l1*sin(q),dx-l1*cos(q));
  const upper=q-atan2(v.y,v.x),lower=angle-atan2(w.y,w.x);
  hip.rotation.z=lerp(upper,fore?.843+s*.061:-.37,strike);
  elbow.rotation.z=lerp(lower-upper,fore?-.102:.47,strike);
  heel.rotation.z=lerp(heelAngle-lower,fore?-.303:.061,strike);
  paw.rotation.z=lerp(curl-heelAngle,fore?-.372:-.153,strike);
}

export function lionPose(state){
  const {joints:j,t,speed,phase,strike=0,alert,feed,stride}=state;
  const move=S(speed,.014,.84),stretch=strideScale(gameSpecies.lion,speed);
  const cycle=lionCycle(state.cycle??={},phase/tau,stretch,speed);
  const {run,air,stance}=cycle;
  const breathe=sin(t*(1.984+run*2.1)+.4*sin(t));
  const folded=cos(phase+.706),loaded=sin(phase*2-.391);
  const lift=air+.143*strike;
  state.airborne=air>0||strike>0;
  const vertical=.81+lift-.032*move+.006*breathe+.021*move*loaded;
  j.spine.position.y=vertical;
  j.hip.position.x=-.439-.105*run*folded;
  j.hip.position.y=.005-.027*run*folded;
  j.hip.rotation.y=.046*sin(phase)*move*(1-run);
  j.hip.rotation.z=-.149*run*folded+.024*move*cos(phase);
  j.chest.position.x=.276+.048*run*folded;
  j.chest.position.y=-.005+.019*run*folded;
  j.chest.scale.z=1+.013*breathe;
  j.chest.rotation.z=.054*run*folded+.112*strike;
  j.chest.rotation.x=.039*sin(phase+.814)*move*(1-run);
  for(const s of sides){
    const front=s<0?cycle.leftFront:cycle.rightFront;
    const rear=s<0?cycle.leftRear:cycle.rightRear;
    footfall(j,true,s,front,move,run,stretch,stride,lift,vertical,strike,stance);
    footfall(j,false,s,rear,move,run,stretch,stride,lift,vertical,strike,stance);
  }
  const eat=feed*(1-move)*(1-alert)*(1-strike)*S(.5+cos(t*1.5)*.5,.15,.76);
  const watch=(1-.82*move)*(1-strike);
  j.neck.rotation.z=.105*alert-.753*eat-.142*run-.205*strike+.009*folded*run;
  j.neck.rotation.y=.079*watch*sin(1.346*t+.155);
  j.head.rotation.z=.067*run*folded-.048*eat+.015*breathe-.036*strike;
  j.head.rotation.y=.158*watch*sin(t*1.134-.685);
  const event=j.jaw.userData;
  if(!strike||strike>event.last)event.retract=false;
  if(strike<event.last)event.retract=true;
  event.last=strike;
  j.jaw.rotation.z=-.145*eat*(.52+.48*cos(7.1*t))-.071*run-.47*sin(PI*strike)*(event.retract?.08:1);
  j.nose.scale.z=1+.046*breathe+.061*run;
  const blink=max(0,cos(t*1.674+.42*sin(t*1.884)+1.67))**155;
  for(const s of sides){
    j['eye'+s].scale.y=(1-.949*blink)*(1-.11*run+.06*alert);
    const flick=max(0,cos(t*2.044+1.019*s+sin(.81*t)))**21;
    j['ear'+s].rotation.z=.331*run+.273*strike-.083*alert+.14*flick;
    j['ear'+s].rotation.y=s*(.065*cos(1.48*t)+.29*flick-.09*alert);
    j['cheek'+s].rotation.z=-.077*run-.077*move*sin(2*phase-.716)+.019*breathe;
    j['cheek'+s].rotation.x=s*(.023*breathe+.087*run*sin(phase-1.31));
  }
  j.bib.rotation.z=-.107*run+.132*run*sin(2*phase-1.08)+.017*breathe;
  j.ruff.rotation.z=.056*move*sin(2*phase-.57)+.011*breathe;
  j.crest.rotation.z=.083*run+.057*run*sin(phase*2-.787);
  j.tail.rotation.z=-.294*run-.12*alert+.041*cos(t*1.56);
  j.mid.rotation.z=.096*run*cos(phase-1.188);
  j.tip.rotation.z=-.102*cos(t*1.653)-.22*alert;
  j.end.rotation.z=-.136*cos(t*1.91-.901);
  j.tail.rotation.y=.257*sin(t*1.16)+.134*move*sin(phase);
  j.mid.rotation.y=.183*sin(t*1.16-.74)+.116*move*sin(phase-.682);
  j.tip.rotation.y=.209*sin(t*1.16-1.49)+.109*move*sin(phase-1.143);
  j.end.rotation.y=.266*sin(t*1.16-2.242)+.196*sin(t*2.73+1.14);
  return lift;
}
