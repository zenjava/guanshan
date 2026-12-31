import * as T from 'three';
import { makeTrails } from './equipment-trails.js';

// Deliberately readable game timing. These are scene animation parameters.
// Each shot is independent, including several overlapping shots in flight.
const flights={
 bow:    {rate:31,span:93},
 rifle:  {rate:53,span:159},
 sniper: {rate:71,span:199}
};
const V=()=>new T.Vector3();
const {min,max,ceil}=Math;
const eps=1e-5;

export function makeProjectiles({scene,camera,terrain,walker,wildlife,birds,duel,people,settle}){
 const effects=makeTrails(scene,camera),moving=[],layers=[wildlife,birds,duel,people].filter(Boolean);
 const forward=V(),prior=V(),sweepEnd=V(),next=V();
 function first(query){
   let best=null;
   for(const layer of layers){
     const hit=layer.trace?.(query);
     if(!hit||!hit.point)continue;
     const d=hit.distance??query.origin.distanceTo(hit.point);
     if(!Number.isFinite(d)||d<-.0001||d>query.distance+.0001||(best&&d>=best.distance))continue;
     best={layer,hit,distance:max(0,d)};
   }
   return best;
 }
 function muzzle(kind,model,draw){
   model.updateWorldMatrix(true,false);
   const tip=kind==='bow'?[-.026,.06,.786-.14-.48*draw]:model.userData.fx;
   return V().fromArray(tip).applyMatrix4(model.matrixWorld);
 }
 function launch({id,kind,model,draw=1,origin,direction,point}){
   const {rate,span}=flights[kind];
   const start=muzzle(kind,model,draw);
   const depth=point?origin.distanceTo(point):Infinity;
   const reach=min(span+origin.distanceTo(start),depth+.029);
   const end=origin.clone().addScaledVector(direction,reach);
   // A read-only sight query is for convergence, never a promise of a hit.
   // In particular a bird may cross or leave this line before the shot arrives.
   const mark=first({kind,origin,direction,point:end,distance:reach,previous:1,progress:1,shotId:id});
   const target=mark?mark.distance:min(depth,reach);
   const aim=origin.clone().addScaledVector(direction,target);
   const dir=V().subVectors(aim,start);
   const blockedAtHand=dir.dot(direction)<.015;
   if(blockedAtHand)dir.copy(direction);else dir.normalize();
   const length=max(.01,aim.distanceTo(start));
   const cover=!mark&&depth<=reach;
   const limit=blockedAtHand?.016:cover?min(length,span):span;
   const bow=kind==='bow';
   const crest=bow?min(1.72,.00052*length**2):0;
   const arcLength=max(.1,length);
   const p={
     kind,id,dir,start,aim,origin,depth,rate,limit,cover:blockedAtHand||cover&&length<=span,
     position:start.clone(),tangent:dir.clone(),distance:0,elapsed:0,
     at(s,out){
       out.copy(start).addScaledVector(dir,s);
       if(bow){
         const t=s/arcLength;
         out.y+=4*crest*t*(1-t);
       }
       return out;
     }
   };
   moving.push(p);
   effects.begin(p);
   const signal={kind,origin:start,direction:dir,point:aim,distance:length,shotId:id};
   for(const layer of layers)layer.alarm?.(signal);
   return p;
 }

 // The walker's near-field geometry catches a wall between muzzle and
 // reticle. The terrain & roof samplers cover distant ground and ridges.
 function clearance(from,unit,distance){
   let wall=distance;
   if(walker?.clearance&&Math.abs(from.x)<51&&Math.abs(from.z)<69)
     wall=min(wall,walker.clearance(from,unit,distance));
   if(!terrain?.ground)return wall;
   const slices=max(1,ceil(wall/.57));
   let previousY=from.y,previousT=0;
   for(let i=1;i<=slices;i++){
     const t=i*wall/slices;
     const x=from.x+unit.x*t,y=from.y+unit.y*t,z=from.z+unit.z*t;
     const ground=terrain.ground(x,z);
     const roof=terrain.roofAt?.(x,z);
     const crossed=roof&&roof.y>=y&&previousY>roof.y;
     if(ground>=y||crossed){
       const floor=crossed?roof.y:ground;
       return min(wall,max(0,previousT+(t-previousT)*T.MathUtils.clamp((previousY-floor)/max(.0001,previousY-y),0,1)));
     }
     previousT=t;previousY=y;
   }
   return wall;
 }
 function finish(p,result,solid){
   effects.pose(p);effects.finish(p,solid&&!result?.hit&&!result?.protected);
   settle(p,result||{hit:false});
 }
 function advance(p,dt){
   const from=p.distance,step=dt*p.rate,until=min(p.limit,from+step);
   if(step<=eps)return false;
   // Use the same along-path sample spacing for fast and slow devices.
   // A trace receives its portion of the current visual frame (0..1).
   const pieces=max(1,ceil((until-from)/2.35));
   for(let i=1;i<=pieces;i++){
     const D=from+(until-from)*i/pieces;
     prior.copy(p.position);
     p.at(D,next);
     forward.subVectors(next,prior);
     const segment=forward.length();
     forward.normalize();
     const distance=clearance(prior,forward,segment);
     const fraction=distance/max(eps,segment);
     const previous=(p.distance-from)/step;
     const progress=min(1,previous+(D-p.distance)/step*fraction);
     sweepEnd.copy(prior).addScaledVector(forward,distance);
     const contact=first({kind:p.kind,origin:prior,direction:forward,point:sweepEnd,distance,previous,progress,shotId:p.id});
     p.tangent.copy(forward);
     if(contact){
       const {layer,hit}=contact;
       const reached=p.distance+(D-p.distance)*contact.distance/max(segment,eps);
       p.distance=reached;p.elapsed=reached/p.rate;p.position.copy(hit.point);
       const result=layer.hit({kind:p.kind,id:hit.id,point:p.position.clone(),direction:p.tangent.clone(),shotId:p.id});
       finish(p,result,false);return true;
     }
     p.position.copy(sweepEnd);
     p.distance+=fraction*(D-p.distance);p.elapsed=p.distance/p.rate;
     const stopped=distance<segment-eps;
     if(stopped||D>=p.limit-eps){
       finish(p,null,p.cover||stopped);return true;
     }
   }
   effects.pose(p);return false;
 }
 function update(dt){
   effects.update(dt);
   for(let i=0;i<moving.length;){
     if(advance(moving[i],dt))moving.splice(i,1);
     else i++;
   }
 }
 function reset(){moving.length=0;effects.reset()}
 function dispose(){reset();effects.dispose()}
 return {launch,update,reset,dispose,
   get count(){return moving.length},
   get state(){return moving.map(p=>({
    id:p.id,kind:p.kind,distance:p.distance,elapsed:p.elapsed,position:p.position.toArray(),start:p.start.toArray(),aim:p.aim.toArray(),
    radius:p.limit,visible:p.visual.body.visible,trail:p.visual.core.visible,
   }))}
 };
}
