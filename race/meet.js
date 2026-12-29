// The inner rail measures 1,899 m. Each lane pays for its own extra arc.
// Forward is +Z at the winning post. The right hand rail is the inside.
export const LAP=1899, STRAIGHT=430, BEND=LAP*.5-STRAIGHT, R=BEND/Math.PI, WIDTH=30.5;
export const TRIPS=[1200,1600,1800];
export const RUNNERS=[
  // Silk, second colour, linear coat tint, early speed, stamina, finish
  ['逐日','#c02f43','#ffe7a4',[1.47,1.32,1.04],5,3,4],
  ['翡翠湾','#087961','#fff1ce',[.38,.55,.92],3,5,4],
  ['银翼','#3160bc','#fcfaff',[2.15,6.82,11.4],4,3,5],
  ['流金','#e49014','#332648',[1.65,2.47,2.26],5,4,3],
  ['山岚','#874990','#ffe6ee',[.28,.48,.77],3,4,5],
  ['星渡','#186987','#b4f4f2',[2.11,1.82,1.37],4,5,3],
  ['红棉','#d74770','#411234',[1.16,.87,.77],4,4,4],
  ['云骥','#263853','#f2ca64',[.65,1.21,2.18],3,5,4]
].map(([name,silk,trim,coat,pace,stay,kick],i)=>({id:i+1,name,silk,trim,coat,pace,stay,kick}));
export const horse=id=>RUNNERS[id-1];
export const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
export function point(s,d=0,p={}){
  const a=(s%LAP+LAP)%LAP;
  const first=a<BEND,back=a>=BEND&&a<LAP/2,turn=a>=LAP/2&&a<LAP/2+BEND;
  const t=first?a/R:back?Math.PI:turn?Math.PI+(a-LAP/2)/R:0;
  const nx=Math.cos(t),nz=Math.sin(t);
  p.x=nx*(R+d);
  p.y=1.1*(1-nx);
  p.z=first?STRAIGHT*.5+nz*(R+d):turn?-STRAIGHT*.5+nz*(R+d):
    back?STRAIGHT*.5-(a-BEND):STRAIGHT*.5+a-LAP;
  p.bend=first||turn;
  p.yaw=-t;
  p.nx=nx;p.nz=nz;
  return p;
}
export const lane=stall=>1.6+1.48*(stall-1);
export function field(seed){
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const stalls=[1,2,3,4,5,6,7,8];
  return RUNNERS.map(h=>{
    const stall=stalls.splice(Math.floor(random()*stalls.length),1)[0];
    const form=random();
    const win=Math.round(10*(6.6+stall*.23-2*form-.18*h.kick))/10;
    return {...h,stall,form,win,place:Math.round(10*(1.28+win*.125))/10,
      breakDelay:.08+random()*.35,phase:random(),runIn:145+random()*68,
      rhythm:random()*6.28};
  });
}
export const standings=(a,b)=>
  a.finish||b.finish?(a.finish||Infinity)-(b.finish||Infinity)||a.id-b.id:b.s-a.s||a.id-b.id;

// Fixed-step race physics. The state never reads the ticket book.
export function createHeat(card,distance,rider){
  const pack=card.map(h=>({...h,s:0,d:lane(h.stall),speed:0,side:0,blocked:false,
    energy:100,effort:0,finish:0,p:point(-distance,lane(h.stall))}));
  const player=pack[rider-1],order=pack.slice().sort(standings);
  let time=0,done=false,residual=0;
  function step(dt,keys){
    time+=dt;
    // Leaders choose a path first. A horse may pass on either side but cannot
    // change through a neighbour's saddle or run through its heels.
    for(const h of order){
      if(!h.finish&&time<h.breakDelay)continue;
      const manual=h===player&&!h.finish;
      let gap=Infinity,left=true,right=true;
      for(const other of pack){
        if(other===h)continue;
        const ahead=other.s-h.s,across=other.d-h.d;
        if(ahead>0&&Math.abs(across)<1.15)gap=Math.min(gap,ahead);
        if(ahead>-2.84&&ahead<3.45){
          if(across>0&&across<1.21)left=false;
          if(across<0&&across>-1.21)right=false;
        }
      }
      const remaining=distance-h.s;
      const closing=remaining<h.runIn;
      const drive=manual?keys.sprint||keys.push:closing||time<5||h.energy>86;
      const rest=manual&&keys.rest;
      const sprint=!rest&&h.energy>0&&(manual?keys.sprint:closing);
      let steer=manual?(+keys.left)-(+keys.right):0;
      if(!manual&&!h.finish&&time>1.5){
        if(gap<5&&h.d<WIDTH-2&&left)steer=1;
        else if(h.d>1.3&&gap>5.3&&right)steer=-.78;
      }
      h.side+=(steer*3.05-h.side)*(1-Math.exp(-dt*7));
      if(h.side>0&&!left||h.side<0&&!right)h.side=0;
      h.d=limit(h.d+dt*h.side,1.05,WIDTH-.95);
      // Costs favour measured pace with a reserve for the final 200 m.
      const fatigue=h.energy<12?(12-h.energy)*.22:0;
      const base=15.88+h.form*.54+.22*Math.sin(h.rhythm+time*.5);
      const target=h.finish?Math.max(0,16-(time-h.finish)*2.9):
        (rest?11.6:base+(sprint?3.15+.19*h.kick:drive?1.04:.08))-fatigue;
      const accel=h.finish?4.6:(time<3?4.55+.38*h.pace:2.4);
      h.speed+=limit(target-h.speed,-6*dt,accel*dt);
      const spent=rest?-4.7:sprint?6.9:drive?1.06:-.96;
      h.energy=limit(h.energy-(h.finish?0:spent*dt*(1.13-h.stay*.038)),0,100);
      h.effort=h.finish?0:sprint?2:drive?1:0;
      const last=h.s;
      const advance=dt*Math.sqrt(Math.max(0,h.speed*h.speed-h.side*h.side))*(h.p.bend?R/(R+h.d):1);
      const travel=Math.min(advance,Math.max(0,gap-2.54));
      h.blocked=travel+1e-4<advance;
      if(h.blocked)h.speed=Math.min(h.speed,travel/dt);
      h.s+=travel;
      h.phase=(h.phase+dt*h.speed/limit(1.254+.338*h.speed,1.3,7.54))%1;
      point(h.s-distance,h.d,h.p);
      if(!h.finish&&h.s>=distance)h.finish=time-dt+dt*(distance-last)/travel;
    }
    order.sort(standings);
    done=order.every(h=>h.finish>0);
  }
  return {
    pack,player,order,distance,
    get elapsed(){return time},
    get done(){return done},
    advance(dt,keys){
      residual+=dt;
      while(residual>=1/60&&!done){step(1/60,keys);residual-=1/60}
    }
  };
}
