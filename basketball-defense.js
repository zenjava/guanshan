import { Vector3, MathUtils } from 'three';

const {sin,abs,min,max,hypot,atan2}=Math;
const {smoothstep,clamp,lerp}=MathUtils;

// Animation runs on the match's 120 Hz clock. Targets are local to the
// defender, so facing the opposite basket doesn't swap the two hands.
export function defensiveMotion(body,id){
  const point=new Vector3(), opponent=new Vector3();
  const offset=id==='ai'?1.72:0;
  const handState=[-1,1].map(s=>({s,base:new Vector3(),normal:new Vector3(),finger:new Vector3(),up:0}));
  const pose={base:0,tilt:0,turn:0,roll:0,hip:0,lower:0,forward:0,look:0,lookX:0};
  let watch=0,lead=0,ballHeight=0,slide=0,closeness=0,life=0,guard=0,press=0,track=0;
  let started=false,plant=0,angle=0,deflect=-1,high=0,swipe=0,stride=0;
  function reset(){
    watch=lead=ballHeight=slide=closeness=life=guard=press=track=plant=angle=high=swipe=stride=0;
    for(const key in pose)pose[key]=0;
    for(const a of handState)a.up=0;
    started=false;deflect=-1;
  }
  // Load the outside hip, turn the shoulders and let the head follow the
  // dribble. An airborne ball deliberately doesn't yank both arms upward.
  function advance(actor,tick,ball){
    const live=actor.phase==='live', ready=actor.phase==='ready', air=actor.jump;
    const other=actor.opponent;
    if(other)body.local(opponent,other.root);else opponent.set(0,0,2);
    if(ball?.p)body.local(point,ball.p);else point.set(0,1,1.6);
    const space=hypot(opponent.x,opponent.z);
    const across=body.across(actor.velocity);
    const side=body.across(other?.velocity||actor.velocity);
    const rise=ball?.v?.y||0;
    const watchSide=clamp((point.x-opponent.x)*2.9+.09*side,-1,1);
    const near=1-smoothstep(space,.82,2.46);
    const jab=actor.stealTick==null?-1:tick-actor.stealTick;
    const jump=actor.guardJumpTick==null?-1:tick-actor.guardJumpTick;
    const winding=jump<0?0:sin(Math.PI*clamp(jump/12,0,1));
    swipe=smoothstep(jab,0,16)*(1-smoothstep(jab,26,54));
    high=smoothstep(jump,5,28)*(1-smoothstep(jump,60,92));
    if(actor.phase==='flight'&&deflect<0)deflect=tick;
    const follow=deflect<0?0:1-smoothstep(tick-deflect,5,48);
    const attend=ready?.65:live?1:air?.94:.18;
    life+=.067*(attend-life);
    closeness+=.084*(near-closeness);
    slide+=.105*(clamp(across/3.5,-1,1)-slide);
    watch+=.092*(watchSide-watch);
    track+=.10*(clamp(point.x,-.65,.65)-track);
    // Bias one hand if the ball is almost centered. A switch takes time.
    const ballSide=abs(watch)>.14?Math.sign(watch):lead<0?-1:1;
    lead+=.077*(ballSide-lead);
    ballHeight+=.122*(clamp(point.y,.13,1.69)-ballHeight);
    press+=.17*(clamp(-rise/4,-1,1)-press);
    guard+=clamp((actor.guard?1:0)-guard,-.035,.062);
    stride+=min(1,abs(across)/3.5)*.183;
    angle+=.031+.007*abs(slide);
    plant+=.097*((.4*lead+.38*slide+.22*sin(stride+offset))*life-plant);
    const low=(1-smoothstep(ballHeight,.42,1.08))*(1-guard);
    const threat=smoothstep(ballHeight,1.06,1.6);
    const retreat=(1-high)*(1-.57*guard);
    pose.base=life;
    pose.lower=(.035+.041*closeness+.027*low)*life*retreat+.064*swipe;
    pose.forward=.078*swipe+.018*closeness*life;
    pose.hip=.037*plant*(1-high)+.052*actor.stealSide*swipe;
    pose.turn=-.138*lead*life+.045*slide-.30*swipe*actor.stealSide-.087*high*lead;
    pose.tilt=(.064*life+.051*closeness+.056*low)*retreat+.205*swipe-.055*high;
    pose.roll=-.064*plant-.084*actor.stealSide*swipe-.089*lead*high;
    pose.look=clamp(atan2(1.43-point.y,max(.48,point.z)),-.32,.46)*life;
    pose.lookX=clamp(atan2(track,max(.58,opponent.z)),-.43,.43);
    const recoil=ball?.intercepted?1:0;
    for(const a of handState){
      const s=a.s, strong=(1+s*lead)*.5;
      const own=s===actor.stealSide;
      const armSwipe=own?swipe:0;
      // The forearm nearest the live ball probes the dribble. Opposite
      // palm stays wide to close the lane and counterbalance a lateral step.
      const step=s*slide;
      const pulse=sin(angle*1.66+offset+s*.93);
      const bounce=clamp(.8-ballHeight,-.5,.5)*.30;
      const rhythm=sin(angle*.78+s*1.87+offset);
      const jabReach=strong*(.35+.65*closeness);
      const lowY=1.045-.075*closeness+.053*pulse-.132*strong-.114*bounce;
      const wideY=1.245+.10*rhythm+.06*step-.057*strong;
      let x=lerp(.30,.568+.083*step-.175*jabReach+.036*rhythm,life);
      let y=lerp(.839+.025*pulse,lerp(wideY,lowY,strong)+
        jabReach*(-bounce-.063*press+.224*threat)+.044*abs(slide),life);
      let z=lerp(.191,.26+.208*jabReach+.071*step+.04*pulse,life);
      const upTarget=max(guard,high,threat*(live?.39:.27*follow));
      const highHand=clamp((upTarget-(1-strong)*.12)*1.13,0,1);
      a.up+=clamp(highHand-a.up,-.048,.082);
      const reach=smoothstep(a.up,0,1)*(1-.96*swipe);
      // Lead hand goes through the shooting line. The spare hand stays at
      // head height rather than mirroring the jump, with both elbows soft.
      const topY=1.732+.211*strong+.028*pulse+.052*high-.103*winding;
      const reachZ=.245+.089*strong+.054*threat+.049*high+.033*rhythm;
      const span=.388-.228*strong+.024*rhythm;
      x=lerp(x,span,reach)+.095*sin(reach*Math.PI);
      y=lerp(y,topY,reach)-.086*winding+.019*sin(stride+s)*abs(slide);
      z=lerp(z,reachZ,reach)+.115*sin(reach*Math.PI);
      let px=s*x+reach*(.27*track-.042*lead);
      if(swipe>0){
        if(own){
          // A diagonal swipe across the outside of the ball, a few cm ahead
          // of its current path. Neither the wrist nor ball is teleported.
          const cut=smoothstep(jab,8,31);
          const sideGoal=clamp(s*(point.x+.022*body.across(ball.v))+.128-.265*cut,.045,.54);
          px=lerp(px,s*sideGoal,swipe);
          y=lerp(y,clamp(point.y+.017*rise+.08-.125*cut,.67,1.26),swipe);
          z=lerp(z,clamp(point.z-.057,.33,.733),swipe);
        }else{
          px+=s*.126*swipe;
          y+=.104*swipe;
          z-=.186*swipe;
        }
      }
      const flex=.291-.17*reach-.098*armSwipe+.058*rhythm;
      const fan=.51+.14*pulse+.19*life+.185*reach;
      // Rotate from palm-down probing to a palm facing the shooter, then
      // sweep the fingertips over the ball. The two wrists move out of phase.
      const sweep=swipe&&own?smoothstep(jab,12,31):0;
      const nx=-s*(.44-.37*reach+.069*pulse+.30*sweep);
      const ny=lerp(-.40-.17*strong+.175*press,.023+.12*rhythm,reach)-.36*armSwipe;
      const nz=.73+.23*reach-.28*armSwipe;
      const tx=s*(.74-.54*reach+.12*pulse-.59*sweep);
      const ty=lerp(.058-.41*strong+.16*rhythm+.19*step,1,reach)-.17*armSwipe;
      const tz=lerp(.58+.13*strong,.045+.026*rhythm,reach)+.29*armSwipe;
      const response=started?.185+.19*armSwipe+.072*high:1;
      const {base,normal,finger}=a;
      base.x+=response*(px-base.x);
      base.y+=response*(y-.061*recoil-base.y);
      base.z+=response*(z-.093*recoil-base.z);
      const speed=started?.147+.12*armSwipe+.052*high:1;
      normal.x+=speed*(nx-normal.x);normal.y+=speed*(ny-normal.y);normal.z+=speed*(nz-normal.z);
      finger.x+=speed*(tx-finger.x);finger.y+=speed*(ty-finger.y);finger.z+=speed*(tz-finger.z);
      a.flex=flex;
      a.spread=clamp(fan,.25,1);
      a.reach=reach;
      a.raised=live&&actor.guard&&reach>.21;
      a.stealing=live&&own&&jab>=8&&jab<=33;
      a.blocking=air&&jump>=12&&jump<86&&(live||actor.phase==='flight')&&reach>.26;
    }
    started=true;
    return pose;
  }
  function apply(arm){
    const a=handState[arm.s<0?0:1],{base:p,normal:n,finger:f}=a;
    arm.free(p.x,p.y,p.z,n.x,n.y,n.z,f.x,f.y,f.z,a.flex,a.spread,a.reach);
    arm.sample.raised=a.raised;
    arm.sample.stealing=a.stealing;
    arm.sample.blocking=a.blocking;
  }
  return {advance,apply,reset};
}
