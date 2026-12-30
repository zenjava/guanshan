import {createSnowRoute} from '../src/features/snow/domain/snow-route.js';
import {Group,PerspectiveCamera,Scene,Vector3} from 'three';
import {snowCarpet} from '../src/features/snow/rendering/snow-terrain-ground.js';
import {createSnowLift} from '../src/features/snow/application/snow-lift.js';
import {createSnowCamera} from '../src/features/snow/rendering/snow-camera.js';

function surveyLifts(route){
 const scene=new Scene(),camera=new PerspectiveCamera(46,16/9,.1,12000);
 const env={wind:new Vector3(12,0,4)},context={scene,camera,route,env};
 const lift=createSnowLift(context),lens=createSnowCamera(context);
 const invalid=[],journeys=[];
 const check=(ok,key)=>{if(!ok&&invalid.length<15)invalid.push(key)};
 const dt=1/30,state={speed:0,grounded:true,pose:'lift'};
 check(!lift.board(0),'峰顶误发车');
 for(const board of ['ski','snowboard'])for(const from of [2,1]){
   check(lift.board(from,board),'无法登车');
   check(!lift.board(from,board),'重复上车');
   const {kind,remaining:seconds,to}=lift.status,stages=new Set();
   let last=0,frames=0,eyeGap=Infinity,groundGap=Infinity,largestStep=0;
   const prev=lift.seat.position.clone();
   while(!lift.status.done&&frames*dt<seconds+1){
     lift.update(dt);frames++;
     const seat=lift.seat,{position:p}=seat,s=lift.status;
     stages.add(s.phase);
     check(s.progress>=last&&s.progress<=1,'上下站倒退');
     check(Math.abs(seat.up.length()-1)<.0001,'座位姿态异常');
     last=s.progress;
     if(frames%901===0)lens.cycle();
     lens.update(dt,state,seat);
     const eye=camera.position;
     eyeGap=Math.min(eyeGap,eye.y-route.height(eye.x,eye.z));
     if(s.progress>.055&&s.progress<.945)groundGap=Math.min(groundGap,p.y-route.height(p.x,p.z));
     largestStep=Math.max(largestStep,prev.distanceTo(p));
     prev.copy(p);
   }
   check(eyeGap>.1&&groundGap>1&&largestStep<1,kind+'净空或步长');
   check(lift.status.done&&last===1&&to===from-1,'未到站');
   journeys.push({board,kind,seconds,to,frames,stages:[...stages],eyeGap,groundGap,largestStep});
   lift.cancel();
   check(!lift.seat&&!lift.status.active,'下客未释放');
 }
 lift.dispose();
 check(!scene.children.length,'未释放站台');
 return {journeys,invalid};
}

// Read the same moving buffers used by the renderer. Include moving
// diagonally, both forks, instant travel in both directions and lift stops.
function surveyGrids(route,compact){
 const group=new Group(),env={compact};
 const focus=snowCarpet(group,route,{decorate(){}},null,env);
 const result={compact,layers:group.children.length,views:0,samples:0,faceChecks:0,
   heightErrors:0,trackErrors:0,indexErrors:0,normalErrors:0};
 const p={},step=compact?.15625:.078125;
 for(const s of [0,.54,1.27,2.9,8.9,192.3,193.2,194.75,1701,1875.4,2421.6,2895,
   3012,3136.4,3432,3433.1,3436.15,3650,3700,4650,4693,2895,0]){
   const plan={black:s>1800,blue:s>3100};
   const pos=route.at(s,0,plan);
   focus(pos.x,pos.z);
   let prev;
   result.views++;
   for(const [layer,mesh] of group.children.entries()){
     const {attributes:a,index,drawRange}=mesh.geometry;
     const outer=layer===group.children.length-1;
     const size=step*2**layer,nx=outer?161:Math.round(Math.sqrt(a.position.count));
     const dx=nx-1,dz=a.position.count/nx-1;
     const x0=a.position.getX(0),z0=a.position.getZ(0);
     const left=prev?(prev.x0-x0)/size:-1,top=prev?(prev.z0-z0)/size:-1;
     const n=prev?prev.side/size:0;
     if(drawRange.count!==6*(dx*dz-n*n))result.indexErrors++;
     const k=(i,j)=>i+nx*j;
     for(let j=0;j<=dz;j+=Math.max(1,Math.floor(dz/9))){
       for(let i=0;i<=dx;i+=Math.max(1,Math.floor(dx/11))){
         const q=k(i,j),x=x0+size*i,z=z0+size*j;
         route.ground(x,z,p);
         const packed=p.packed*(1-Math.min(1,Math.max(0,(Math.abs(p.d)-p.width*.5+3.5)/8)));
         result.samples++;
         if(a.position.getX(q)!==x||a.position.getZ(q)!==z||a.position.getY(q)!==Math.fround(p.y))result.heightErrors++;
         if(a.pista.getX(q)!==Math.fround(p.d)||a.pista.getY(q)!==Math.fround(p.s)||a.pista.getZ(q)!==Math.fround(packed))result.trackErrors++;
         const length=Math.hypot(a.normal.getX(q),a.normal.getY(q),a.normal.getZ(q));
         if(!(Math.abs(length-1)<1e-5))result.normalErrors++;
       }
     }
     let offset=0;
     for(let j=0;j<dz;j++){
       const gap=n&&j>=top&&j<top+n;
       for(const i of [1,left-1,left+n,dx-2]){
         if(i<0||i>=dx||(gap&&i>=left&&i<left+n))continue;
         const a=gap&&i>=left+n?i-n:i;
         const q=k(!outer&&j===0?i&~1:i,!outer&&i===0?j&~1:j);
         if(index.array[6*(offset+a)]!==q)result.indexErrors++;
         result.faceChecks++;
       }
       offset+=dx-(gap?n:0);
     }
     prev={x0,z0,side:size*dx};
   }
 }
 for(const m of group.children)m.geometry.dispose();
 env.forestGround.dispose();
 return result;
}
export function run({lifts=false}={}){
 const route=createSnowRoute(),cuts=[0,540,1530,2130,2895,3870,4650];
 if(lifts)return surveyLifts(route);
 const survey=(start,end,plan)=>{
   const first=route.at(start,0,plan),last=route.at(end,0,plan);
   let length=0,steepest=0,sharp=0,err=0,heightError=0,mismatch=0,lowest=99,highest=-99;
   let previous=first;
   for(let s=start+.25;s<=end;s+=.25){
     const p=route.at(s,0,plan);
     length+=Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z);
     steepest=Math.max(steepest,180*p.slope/Math.PI);
     sharp=Math.max(sharp,Math.abs(p.curvature));
     lowest=Math.min(lowest,p.x);highest=Math.max(highest,p.x);
     const a=route.sample(p.x,p.z,plan);
     err=Math.max(err,Math.abs(a.s-s),Math.abs(a.d),Math.abs(a.y-p.y));
     heightError=Math.max(heightError,Math.abs(route.height(p.x,p.z)-p.y));
     if(!Number.isFinite(p.y+p.x+p.z+p.curvature+p.bank+p.scale+p.slope+p.yaw+p.packed+p.width))mismatch++;
     previous=p;
   }
   return Object.fromEntries(Object.entries({start,end,length,above:last.y+2650,drop:first.y-last.y,
     steepest,minR:1/sharp,lowest,highest,x1:last.x,z1:last.z,err,heightError,mismatch}).map(([k,v])=>[k,+v.toFixed(5)]));
 };
 const main=cuts.slice(1).map((s,i)=>survey(cuts[i],s,{}));
 return {main,black:survey(1530,2130,{black:true}),blue:survey(2895,3870,{blue:true}),
   grids:[surveyGrids(route,false),surveyGrids(route,true)]};
}
