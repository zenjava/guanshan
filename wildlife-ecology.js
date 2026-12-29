import {inRange,waterDistance,pond} from './wildlife-range.js';

// This is a small fictional ecosystem. A huntsman's score is not the
// food supply. No predator can target the player or an ornamental animal.
const diet = {
  lion: {prey:['zebra','gazelle','deer','ibex'],sense:48,flush:15,reach:1.52,limit:10,rest:100},
  leopard: {prey:['gazelle','ibex','deer','hare'],sense:47,flush:11,reach:1.21,limit:8.5,rest:94},
  croc: {prey:['gazelle','zebra','ibex','hare','deer'],sense:16,flush:4.5,reach:1.82,limit:3.1,rest:105},
  fox: {prey:['hare'],sense:31,flush:7.5,reach:.48,limit:7,rest:86},
};
const {hypot,min,max,abs,cos,sin,PI}=Math;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const hungry=.66;
export function ecology(animals, terrain, consumed, scatter) {
  let age=0, nextDrink=3, visitor=0, kills=0;
  const events=[];
  const hunters=[],drinkers=[];
  function join(a) {
    if(diet[a.kind]){
      // Stagger appetites, so a herd isn't mobbed on arrival.
      const scarcity={lion:.59,leopard:.47,croc:.54,fox:.34}[a.kind];
      a.hunt={state:'巡游',hunger:scarcity-.14*a.rand(),search:age+1+a.rand(),recover:0};
      hunters.push(a);
    } else if(a.kind==='gazelle'||a.kind==='ibex') drinkers.push(a);
  }
  function pause(a,clock) {
    a.desired=0;a.until=clock+1.6;
    const b=a.hunt;
    b.prey=null;b.bite=0;b.chasing=false;b.search=age+2;
    b.state=b.hunger<hungry?'巡游':'休息';
    a.strike=0;
  }
  function clear(a,b) {
    // Do not see through a ridge or a building. Small shrubs can conceal
    // the approach without stopping an attack.
    const p=a.point,q=b.point;
    for(let i=1;i<6;i++){
      const u=i/6,x=p.x+(q.x-p.x)*u,z=p.z+(q.z-p.z)*u;
      if(terrain.isBlocked(x,z)||terrain.ground(x,z)>p.y+(q.y-p.y)*u+.31)return false;
    }
    return true;
  }
  function seek(a,h,clock) {
    const f=diet[a.kind];
    let best=Infinity,selected;
    for(const b of animals){
      if(!b.alive || !b.huntable || !f.prey.includes(b.kind)|| b.fadeIn>clock || !b.root.visible)continue;
      if(a.kind==='croc'&&waterDistance(b.position.x,b.position.z)>1.28) continue;
      if(hunters.some(other=>other.hunt.prey===b))continue;
      const d=dist(a.position,b.position),score=d*(1+f.prey.indexOf(b.kind)*.13)+b.speed*.29;
      if(d>f.sense || score>=best || !clear(a,b))continue;
      selected=b;best=score;
    }
    h.search=age+.71+a.rand()*.65;
    if(selected) {
      h.prey=selected;h.began=age;h.state='潜行';
      h.chasing=false;h.bite=0;h.retry=0;
    }
  }
  function moveTo(a,x,z,speed,clock) {
    a.goal.set(x,0,z);a.desired=speed;a.until=clock+1;
  }
  function act(a,dt,clock) {
    const h=a.hunt;
    if(!h)return false;
    const f=diet[a.kind],p=a.position;
    a.strike=0;
    if(a.fleeUntil>clock||a.held>clock||a.startleAt<Infinity) {
      if(h.prey||h.state==='进食'){a.strike=0;h.prey=null;h.recover=0;h.search=age+2}
      h.state='警觉';return false;
    }
    if(h.recover>age) {
      h.state='进食';a.desired=0;a.until=clock+.26;return true;
    }
    h.hunger=min(1,h.hunger+dt/f.rest);
    if(!h.prey){
      if(h.hunger>=hungry&&age>=h.search)seek(a,h,clock);
      if(!h.prey){
        h.state=h.hunger<hungry?'巡游':'搜寻';
        return false;
      }
    }
    const b=h.prey,q=b.position,d=dist(p,q);
    const amphibian=a.kind==='croc';
    if(!b.alive||!b.root.visible||age-h.began>f.limit+6||d>f.sense*1.16||
        (amphibian&&waterDistance(q.x,q.z)>1.42)||(h.chasing&&age>h.chasing+f.limit)) {
      pause(a,clock);h.search=age+3+a.rand()*3;return false;
    }
    const bearing=Math.atan2(p.z-q.z,q.x-p.x),face=cos(bearing-a.angle);
    const reach=f.reach*a.scale+b.traits.depth*b.scale*.83;
    const ambush=d<reach+.62;
    if(!h.chasing&&(d<f.flush+3||age-h.began>2.25||b.alert>.7))h.chasing=age;
    const chase=!!h.chasing;
    h.state=chase?'追逐':'潜行';
    if(chase&&d<f.flush)scatter(b,p,clock);
    // One bite per lunge. Confirm separation again at contact so a quick
    // escape or a missed turn doesn't count as a kill.
    if(!h.bite&&ambush&&face>.58&&age>=h.retry)h.bite=age;
    if(h.bite){
      const u=min(1,(age-h.bite)/.49);
      a.strike=sin(PI*u);h.state='扑咬';
      if(u>=.48&&u<.94&&d<=reach+.24&&face>.64&&abs(a.point.y-b.point.y)<reach*.67+.18&&clear(a,b)){
        consumed(a,b);
        h.recover=age+6.5+4*a.rand();h.hunger=.055;h.prey=null;h.bite=0;h.state='进食';
        kills++;
        events.unshift({hunter:a.name,prey:b.name,id:b.id,time:age});
        if(events.length>6)events.pop();
        a.desired=0;a.until=clock+1;a.speed*=.18;return true;
      }
      if(u>=1){h.bite=0;h.retry=age+.69}
    }
    const lead=chase&&!ambush?min(.65,d/max(1,a.traits.run)*.45)*b.speed:0;
    const x=q.x+cos(b.angle)*lead,z=q.z-sin(b.angle)*lead;
    const keep=inRange(x,z,1);
    moveTo(a,keep?x:q.x,keep?z:q.z,chase?a.traits.run*(ambush?.67:1):a.traits.walk*1.19,clock);
    return true;
  }
  function water(clock){
    if(age<nextDrink||!drinkers.length)return;
    nextDrink=age+15;
    for(let n=0;n<drinkers.length;n++){
      const a=drinkers[visitor++%drinkers.length];
      if(!a.alive||a.fleeUntil>clock||a.held>clock||!a.root.visible)continue;
      const t=Math.atan2((a.position.z-pond.z)/pond.rz,(a.position.x-pond.x)/pond.rx);
      const x=pond.x+pond.rx*.99*cos(t),z=pond.z+pond.rz*.99*sin(t);
      if(dist(a.position,{x,z})>42||terrain.isBlocked(x,z))continue;
      a.drinking=clock+24;
      a.goal.set(x,0,z);a.desired=a.traits.walk*1.22;a.until=a.drinking;break;
    }
  }
  function tick(dt,clock){
    age+=dt;water(clock);
  }
  return {join,act,tick,get status(){
    return {kills,events,hunters:hunters.filter(a=>a.alive).map(a=>({
      id:a.id,hunger:+a.hunt.hunger.toFixed(2),state:a.hunt.state,prey:a.hunt.prey?.id||null
    }))};
  }};
}
