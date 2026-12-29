import {Vector3,Color} from 'three';
import {getSkySkill,spellPulses} from './sky-skills.js';

const tau=2*Math.PI;
const {sin,cos,PI,min,max,atan2}=Math;
const white=new Color(0xfffbe8),gold=new Color(0xffc745);
const stones=[0xff6954,0x47efe3,0xffeb90,0xcaa9ff,0x82c7ff].map(c=>new Color(c));
const sat=f=>min(1,max(0,f));
const V=()=>new Vector3();

// All ten treasures write to the same transient solid and emissive streams
// as the original five spells. No per-frame geometry or material allocation.
export function treasures({add,beam,ring,polar,seal,bolt,sparks}){
  const a=V(),b=V(),c=V(),d=V(),head=V(),foot=V();
  function point(p,r,tint,alpha){
    c.copy(p);d.copy(p);c.y-=r;d.y+=r;
    beam(c,d,r*1.84,tint,alpha);beam(c,d,r*.77,white,alpha*.88);
  }
  function spire(p,h,tint,f){
    for(let j=0;j<7;j++){
      const y=h+j*.52,r=1.57-.162*j;
      ring(p,r,.12,y,tint,f);
      for(let i=0;i<6;i++){
        polar(a,p,i*tau/6,r,y+.09);polar(b,p,(i+1)*tau/6,r,y+.09);
        beam(a,b,.088,white,f);
        polar(b,p,i*tau/6,r*.67,y+.48);
        beam(a,b,.097,tint,f);
        if(j<6){
          polar(a,p,i*tau/6,r*.67,y);
          beam(a,b,.051,gold,f);
        }
      }
    }
    polar(a,p,0,0,h+3.4);polar(b,p,0,0,h+4.34);beam(a,b,.125,white,f);
  }
  function flame(p,r,h,u,tint,f){
    for(let i=0;i<9;i++){
      for(let j=0;j<=13;j++){
        const t=j/13;
        polar(b,p,tau*i/9+u*2.2+t*1.28,r*(1-.93*t*t),h+3.82*t);
        if(j)beam(a,b,.21-.107*t,i%2?tint:gold,f*(1-.35*t));
        if(j===13)point(b,.138,tint,f);
        a.copy(b);
      }
    }
  }
  function show(id,from,to,delay,zones){
    const skill=getSkySkill(id);
    if(!skill)return;
    const color=new Color(skill.color),h=atan2(to.x-from.x,to.z-from.z);
    const pulses=zones?[{delay,radius:skill.radius,index:0}]:spellPulses(skill);
    const duration=pulses.at(-1).delay+.58;
    const left=h+PI/2;
    add(duration,pct=>{
      const age=pct*duration,life=1-sat((age-delay)/max(.01,duration-delay)),u=sat(age/max(.02,delay));
      if(id==='taiyi'){
        flame(to,2.5+.6*u,.05,pct,color,life);
        seal(to,2.9,.052,age,color,life*.78);
      }else if(id==='jing'){
        spire(to,(1-u*u)*6+.08,color,life);
      }else if(id==='wenzhong'){
        for(let j=0;j<2;j++){
          const t=sat(age/(pulses[j]?.delay||delay));
          if(j===1&&t<.25)continue;
          const axis=h+PI*.5*j;
          polar(head,to,axis,5,.18+4*(1-t));polar(foot,to,axis,-5,.18+4*(1-t));
          bolt(head,foot,color,age,life);
          beam(head,foot,.14,white,life*.66);
        }
      }else if(id==='gongming'){
        for(let i=0;i<24;i++){
          const j=i%3,t=sat((age-.06*j)/delay);
          polar(head,to,i/24*tau+2*age,4.32-3.3*t+.23*j,.58+(1-t)*3+t*.48*j);
          point(head,.145,color,life);
          polar(foot,to,i/24*tau+2*age-.54,4.82-3.3*t+.23*j,head.y-to.y+.35);
          beam(head,foot,.098,color,life,0);
        }
      }else if(id==='qiong'||id==='huang'){
        const d0=id==='huang'?0:.68;
        for(let k=0;k<(d0?2:1);k++){
          const v=k===0?-d0:d0;
          polar(foot,from,left,v,1.15);polar(head,to,left,v,.96);head.lerp(foot,1-u);
          beam(foot,head,.32,color,life*.62);beam(foot,head,.074,white,life);
          polar(a,head,h,-.9,0);a.x+=cos(h)*.34;a.z-=sin(h)*.34;
          polar(b,head,h,-.9,0);b.x-=cos(h)*.34;b.z+=sin(h)*.34;
          beam(a,head,.087,color,life);beam(b,head,.087,color,life);
        }
      }else if(id==='bi'){
        for(const sign of [-1,1]){
          for(let j=0;j<=20;j++){
            const t=j/20;
            polar(b,to,h+sign*(1.32-.76*u),(t-.5)*9.3,.7+.56*sin(t*PI));
            if(j)beam(a,b,.22*(1.14-t),j%4===0?white:gold,life);
            a.copy(b);
          }
          point(a,.22,color,life);
        }
      }else if(id==='longji'){
        for(let i=0;i<7;i++){
          const r=.34+3.7*u;
          ring(to,r,.24,.19+i*.075,i%2?white:color,life*(1-i*.1),age*2+i*.94,1.12);
        }
      }else if(id==='tuxing'){
        for(let i=0;i<13;i++){
          const t=i/12,v=sat((u-t*.7)*3.33);
          foot.lerpVectors(from,to,t);
          const height=(1.62+.3*sin(12.1*i))*v;
          for(let j=0;j<4;j++){
            polar(a,foot,j*PI*.5,.43,0);
            polar(b,foot,h,.34,height*life+.02);
            beam(a,b,.18,j%2?color:white,v*life,.35*v*life);
          }
        }
      }else if(id==='deng'){
        for(let i=0;i<5;i++){
          const t=sat(age/(pulses[i]?.delay||delay)),off=.69*(i-2);
          const target=zones?.[i]?.origin||to;
          for(let j=0;j<=8;j++){
            const f=max(0,t-(8-j)*.034);
            head.lerpVectors(from,target,f);head.y+=1.44-.62*f+(1.8+.51*i)*sin(PI*f);
            head.x+=cos(h)*off*sin(PI*f);head.z-=sin(h)*off*sin(PI*f);
            if(j)beam(foot,head,.122,stones[i],life*j/8);
            foot.copy(head);
          }
          point(head,.16,stones[i],life);
        }
      }
      for(const p of pulses){
        const t=(age-p.delay)/.58;
        if(t<0||t>1)continue;
        const r=p.radius||2.8;
        ring(to,r*(.39+.63*t),.095+.19*(1-t),.084,color,1-t);
        if(id==='longji'||id==='jing'){
          for(let j=0;j<7;j++)ring(to,r+.28*t,.104,.13+.69*sin(PI*t),white,1-t,age+j*tau/7,.52);
        }
        sparks(to,color,t,id==='deng'?1:1.68);
      }
      if(zones&&u===1)for(const z of zones){
        if(z.kind==='circle')ring(z.origin,z.radius,.15,.17,color,life);
        if(z.kind==='line')beam(z.origin,z.end,z.width*.24,color,life);
      }
    });
  }
  return show;
}
