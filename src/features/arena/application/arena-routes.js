import { vec3 } from '../../../engine/spatial/coordinates.js';
import { arenaSite, inCover, openPath } from './arena-field.js';

const {x:X,z:Z}=arenaSite;
const gap2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const empty=[];
// One breadth-first flood from the player serves every pursuer. It changes
// only when the player crosses a grid cell. Flanking still uses local goals.
export function crowdRoutes(){
  const d=arenaSite.heaven?3.2:1.6,w=Math.floor((arenaSite.wide-1.1)/d),h=Math.floor((arenaSite.deep-1.1)/d);
  const stride=2*w+3,len=stride*(2*h+3);
  const key=(i,j)=>(i+w+1)+(j+h+1)*stride;
  const grid=Array(len),all=[];
  for(let i=-w;i<=w;i++)for(let j=-h;j<=h;j++){
    const p=vec3(X+d*i,0,Z+d*j);
    if(inCover(p.x,p.z,.51))continue;
    const id=key(i,j);
    p.id=id;p.links=[];p.steps=-1;
    grid[id]=p;all.push(p);
    for(const index of [id-1,id-stride,id-stride-1,id-stride+1]){
      const k=grid[index];
      if(!k||!openPath(k,p,.37))continue;
      k.links.push(p);p.links.push(k);
    }
  }
  const origin=vec3(X,0,Z+arenaSite.spawn);
  function nearest(p){
    const u=Math.round((p.x-X)/d),v=Math.round((p.z-Z)/d);
    let best,score=Infinity;
    for(let r=0;r<=4;r++){
      for(let i=Math.max(-w,u-r);i<=Math.min(w,u+r);i++)
        for(let j=Math.max(-h,v-r);j<=Math.min(h,v+r);j++){
          if(Math.max(Math.abs(i-u),Math.abs(j-v))!==r)continue;
          const q=grid[key(i,j)];
          if(!q)continue;
          const s=gap2(p,q);
          if(s<score&&(s<.015||openPath(p,q,.3))){score=s;best=q}
        }
      if(best)return best;
    }
    return null;
  }
  let focus;
  const queue=[];
  function flood(p){
    const m=nearest(p)||nearest(origin);
    if(!m||focus===m)return;
    focus=m;
    for(const q of queue)q.steps=-1;
    queue.length=0;queue.push(m);m.steps=0;
    for(let j=0;j<queue.length;j++){
      const q=queue[j];
      for(const t of q.links){
        if(t.steps>=0)continue;
        t.steps=q.steps+1;queue.push(t);
      }
    }
  }
  flood(origin);
  const connected=queue.slice();
  function origins(count,wave,player,rand){
    const points=[];
    // Preserve a clear opening shot on the centre line, also for dragon aim.
    if(wave===1)points.push([0,arenaSite.spawn-18.4]);
    if(wave===1&&arenaSite.heaven)points.push([-5.7,70],[6.2,71]);
    const candidates=connected.filter(p=>!inCover(p.x,p.z,.94)&&gap2(p,player)>17*17);
    for(let i=candidates.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [candidates[j],candidates[i]]=[candidates[i],candidates[j]];
    }
    // First fill the side streets and central fighting area. Use the rear
    // passages as well on later waves or with a larger roster.
    for(const separation of [6,4,2,.95])for(const p of candidates){
      if(points.length>=count)return points;
      const x=p.x-X,z=p.z-Z;
      if(wave===1&&separation>3&&z>arenaSite.spawn-10)continue;
      if(separation===6&&gap2(p,player)>(count<30?43:80)**2)continue;
      if(points.every(([u,v])=>(u-x)**2+(v-z)**2>separation**2))points.push([x,z]);
    }
    return points;
  }
  function route(a,target){
    const here=a.p,dest=a.destination;
    if(a.visible||gap2(here,target)<90){
      if(openPath(here,dest,.36))return dest;
    }
    const start=nearest(here);
    if(!start||start.steps<0)return here;
    let next=start;
    for(let step=0;step<5;step++){
      let best=null,score=Infinity;
      for(const q of next.links){
        if(q.steps<0||q.steps>=next.steps)continue;
        const cost=gap2(q,dest);
        if(cost<score){score=cost;best=q}
      }
      if(!best||!openPath(here,best,.33))break;
      next=best;
    }
    return next;
  }
  return {origins,route,flood,get connected(){return connected.length},get nodes(){return all.length}};
}

// Uniform spatial binning for separation. Query the neighbouring cells only,
// keeping the previous frame's bins for a whole tick with a one-step margin.
export function neighbours(){
  const cells=new Map(),bucket=3.5;
  const key=(x,z)=>Math.floor(x/bucket)*65536+Math.floor(z/bucket);
  const offsets=[0,1,-1,65536,-65536,65537,-65537,65535,-65535];
  let used=[];
  function entry(k){
    let items=cells.get(k);
    if(!items){items=[];cells.set(k,items)}
    if(!items.length)used.push(items);
    return items;
  }
  function rebuild(people){
    for(const set of used)set.length=0;
    used.length=0;
    for(const a of people)if(a.hp>0){
      const k=key(a.p.x,a.p.z),l=key(a.destination.x,a.destination.z);
      entry(k).push(a);
      if(l!==k)entry(l).push(a);
    }
  }
  function occupied(a,x,z,goals=false){
    const k=key(x,z),r=goals?2.28**2:.85**2;
    for(const offset of offsets){
      for(const b of cells.get(k+offset)||empty){
        if(a===b||!b.hp)continue;
        const s=(x-b.p.x)**2+(z-b.p.z)**2;
        if(s<r&&(goals||s<gap2(a.p,b.p)))return true;
        if(goals&&(x-b.destination.x)**2+(z-b.destination.z)**2<r)return true;
      }
    }
    return false;
  }
  return {rebuild,occupied};
}
