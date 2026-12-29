import {checkItems} from './item-check';
import {campaign} from './campaign-check';
import {Match,pull,predict,STEP,R,A,PULL,stages} from '../src/physics';
const $=id=>document.getElementById(id);
let webgl=document.createElement('canvas').getContext('webgl2');
$('hardware').textContent=webgl?'已启用 WebGL 2':'浏览器未提供 WebGL 2';
webgl?.getExtension('WEBGL_lose_context')?.loseContext();
$('plain').onclick=$('saved').onclick=$('recheck').onclick=$('full').onclick=async e=>{
 if(busy)return;
 busy=true;
 try{await campaign(e.target.id!=='full',e.target.id==='saved',e.target.id==='plain')}catch(e){$('progress').textContent='出错';$('log').textContent=e.stack}finally{busy=false}
};
const fmt=n=>n.toFixed(2);
const log=s=>$('log').textContent+=s+'\n';
function shot(m,dx,dy,trace=false,power=false){
 let rec=[],elapsed=0,hit=null,pred;
 m.notify=(n,p)=>{
   if(['impact','land','get','burst','lost','won','ready'].includes(n))rec.push(n+(p.x==null?'':'('+fmt(p.x)+','+fmt(p.y)+')'));
   if(n==='impact'&&!hit)hit={...m.chick.position};
 };
 if(power){const t=m.tokens.find(item=>item.id==='bolt');if(t)m.aim(A.x-t.x,A.y-t.y);if(!m.charged&&!m.select('bolt'))throw Error('本局没有闪电')}
 const s=m.prepare(pull(dx,dy));pred=predict(s,m.bodies).at(-1);
 if(!m.launch(s))throw Error('未能发射');
 while((m.status==='flight'||m.status==='happy')&&elapsed<12){m.step(STEP);elapsed+=STEP;if(trace&&elapsed>3.8&&elapsed%1<STEP)log(fmt(elapsed)+'s '+m.bodies.filter(b=>b.velocity.length()>.11||b.angularVelocity.length()>.15).map(b=>b.kind+' x,y,z,v,ω '+[b.position.x,b.position.y,b.position.z,b.velocity.length(),b.angularVelocity.length()].map(fmt).join(',')).join(' / '))}
 if(trace)log(`第${m.level+1}关  (${fmt(dx)},${fmt(dy)})  ${m.status}  ${m.score}根  ${elapsed.toFixed(1)}s  ${rec.slice(0,7).join(' ')}`+
    (pred&&hit?' 预瞄偏差 '+Math.hypot(pred.x-hit.x,pred.y-hit.y).toFixed(3):'')+
    (m.status==='flight'?' 卡住 '+m.bodies.map(b=>[b.kind,b.position.toString(),b.velocity.toString(),b.angularVelocity.toString()].join(':')).join(' / '):''));
 return {time:elapsed,hit,pred,m,rec};
}
const delay=()=>new Promise(resolve=>setTimeout(resolve,32));
let busy=false;
function action(id,func){
 $(id).onclick=async()=>{if(busy)return;busy=true;$('log').textContent='';$('progress').textContent='检查中';
 try{await func();$('progress').textContent='完成'}catch(e){log(e.stack);$('progress').textContent='出错'}finally{busy=false}}
}
action('items',()=>checkItems(msg=>$('log').textContent=msg));
action('demo',async()=>{
 for(const [i,x,y] of [[0,1.6,1],[0,1.6,.79],[0,1.65,1.25],[0,1.23,.74],[1,1.59,.82],[1,1.62,1.28],[2,1.55,-.45],[2,1.65,.1],[2,1.32,.24],[2,1.13,-.06]]){
  const m=new Match(i);shot(m,x,y,true);await delay();
 }
 const m=new Match();for(let i=0;i<3;i++){shot(m,.5,.1,true);await delay()}
});
action('matrix',async()=>{
 for(let level=0;level<3;level++){
  let wins=0,n=0,freezes=0,tot=0,max=0;
  for(const power of [.65,.78,.88,1]){
   let line='';
   for(let j=0;j<16;j++){
    const a=(j*4+(level===2?-34:0))*Math.PI/180;
    const s=shot(new Match(level),PULL*power*Math.cos(a),PULL*power*Math.sin(a));
    const m=s.m;
    line+=m.status==='won'?'√':m.status==='flight'?'!':m.score?'1':m.opened?'开':m.rolled?'推':'.';
    wins+=m.status==='won';n++;freezes+=m.status==='flight';tot+=s.time;max=Math.max(max,s.time);
    if(j%3===0)await delay();
   }
   log(`${level+1}  ${power}  ${line}`);
  }
  log(`${wins}/${n}  未静止${freezes}  平均${fmt(tot/n)}s 最长${fmt(max)}s`);
 }
});
action('try',async()=>{
 const [i,...tries]=$('values').value.split(' ').filter(Boolean);
 const m=new Match(+i-1);
 for(const arg of tries){const [x,y,charge]=arg.split(',').map(Number);shot(m,x,y,true,charge);log(m.bodies.map(b=>b.kind+' '+[b.position.x,b.position.y,b.position.z].map(fmt).join(',')).join(' / '));await delay();if(m.status!=='idle')break}
});


action('checks',async()=>{
 let count=0,failures=[];
 const check=(cond,msg)=>{count++;if(!cond)failures.push(msg)};
 const s=pull(20,9);
 check(s.power<=1.0000001&&s.power>.999,'最大拉力');
 const cancel=new Match(0);
 check(!cancel.launch(pull(0,0))&&!cancel.launch(pull(-.4,.17))&&cancel.shots===3,'取消不会扣次数');
 const last=new Match(0);
 for(let i=0;i<2;i++){
  const t=shot(last,.43,.09);check(last.status==='idle'&&last.shots===2-i&&t.time>1,'前两发必须重置');
 }
 const win=shot(last,1.60,.79);check(last.status==='won'&&last.shots===0&&win.rec.some(t=>t.startsWith('get')),'最后一发收齐优先通关');
 const fail=new Match(0);
 for(let i=0;i<2;i++)shot(fail,.41,.15);
 fail.launch(pull(.41,.15));
 for(let i=0;i<60;i++)fail.step();
 check(fail.shots===0&&fail.status==='flight','用完次数但仍在飞行');
 for(let i=0;i<1560&&fail.status==='flight';i++)fail.step();
 check(fail.status==='lost'&&fail.settled>.44,'停稳后显示失败');
 await delay();
 const tower=new Match(1);
 shot(tower,1.59,.78);
 check(tower.status==='idle'&&tower.score===1&&tower.shots===2,'第二关可分两次收齐');
 const logCase=new Match(2);
 const logWin=shot(logCase,1.55,-.45);
 check(logCase.opened&&logCase.rolled&&logCase.score===1&&logCase.status==='won'&&logWin.rec.find(t=>t.startsWith('burst')),'滚木推开纸门');
 log('基本规则 '+(failures.length?failures.join('、'):'通过'));
 let seed=7766;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 let total=0,maxTime=0,longest='',lost=0,won=0,positions=0;
 for(let level=0;level<3;level++){
  for(let game=0;game<36;game++){
   const m=new Match(level),params=[];
   for(let i=0;i<3;i++){
    const power=.22+rng()*.96,ang=(rng()*(level===2?88:74)-(level===2?48:7))*Math.PI/180;
    const x=power*PULL*Math.cos(ang),y=power*PULL*Math.sin(ang),before=m.score;
    params.push(x.toFixed(5)+','+y.toFixed(5));
    const result=shot(m,x,y);total++;
    if(result.time>maxTime){maxTime=result.time;longest='第 '+(level+1)+' 关 '+params.join(' ')}
    check(m.shots===2-i,'发射次数');
    check(m.score>=before&&m.score<=stages[level].corn,'玉米数量');
    check(m.bodies.every(b=>Number.isFinite(b.position.lengthSquared())),'坐标');
    check(m.status==='idle'||m.status==='won'||m.status==='lost','未停稳 '+(level+1)+' '+params.join(' '));
    if(m.status==='won'){won++;check(m.score===stages[level].corn,'通关条件');break}
    if(m.status==='lost'){lost++;check(m.shots===0&&m.score<stages[level].corn,'失败条件');break}
    if(m.status!=='idle')break;
    for(const b of m.corn){
     if(!b.removed&&b.position.y>1){
      const shelf=m.bodies.filter(k=>k.kind==='box'&&k.position.y<b.position.y);
      if(shelf.every(k=>k.position.distanceTo(b.position)>k.half.length()+.57))positions++;
     }
    }
   }
   if(game%2===0)await delay();
  }
  log('第 '+(level+1)+' 关 36 局完成');
 }
 log('累计 '+total+' 发 '+won+' 局通过 '+lost+' 局失败；最长等待 '+fmt(maxTime)+' 秒 '+longest+'；可能悬空 '+positions+'；检查项 '+count+' 失败 '+failures.length);
 if(failures.length)log(failures.slice(0,10).join('\n'));
});
