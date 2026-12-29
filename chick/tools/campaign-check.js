// Browser-only reachability checks. Play by pulling in the same world and
// replay the path from a fresh Match instead of granting any test rewards.
import routes from './routes.json';
import plainRoutes from './plain-routes.json';
import {snapshot,decodeMatch,migrateRuns} from '../src/saves';
import {stages,chapters} from '../src/levels';
import {Match,STEP,A,BOOST,PULL,G,K,pull,clamp,sockets as tokens} from '../src/physics';
const classic=(i,notify,bag)=>new Match(i,notify,bag,['heart','bolt']);
const $=id=>document.getElementById(id);
let checks=0,shots=0,slow=0,record=0,sticky=new Set(),spent=0,fail=[];
let plain=false,motion=[],casePath=[],readBack=false,restores=0;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function cool(){
 if(performance.now()-spent>=11){await pause(30);spent=performance.now()}
}
function ok(cond,txt){checks++;if(!cond&&fail.length<12)fail.push(txt)}
function prime(m,p){return m.aim(A.x-p.x,A.y-p.y)}
function basic(){
 ok(stages.length===108&&chapters.length===9,'数量');
 ok(new Set(stages.map(s=>s.name)).size===108,'重复关名');
 ok(new Set(stages.map(s=>JSON.stringify(s.layout))).size===108,'重复场地');
 for(const l of stages){
  ok(l.corn>0&&l.corn<=5,'玉米数量 '+l.id);
  for(const [i,a] of l.layout.entries()){
   if(a.kind==='box'&&a.y-a.h*.5<-.001)fail.push('纸箱位置 '+l.id);
   for(const b of l.layout.slice(i+1)){
    const left=a.kind==='box'?a.w/2:a.r||.46,down=a.kind==='box'?a.h/2:a.r||.46;
    const right=b.kind==='box'?b.w/2:b.r||.46,up=b.kind==='box'?b.h/2:b.r||.46;
    ok(Math.abs(a.x-b.x)>left+right-.018||Math.abs(a.y-b.y)>up+down-.018,'初始重叠 '+l.id+' '+a.x+'/'+b.x);
   }
  }
 }
 const m=classic(0);
 ok(m.shots===3&&!m.charged&&m.taken.size===0,'初始道具');
 const light=m.aim(.32,.04);
 ok(m.shots===3&&!m.charged&&m.taken.size===0,'短拖');
 const a=prime(m,tokens[0]);prime(m,tokens[0]);
 ok(m.shots===3&&m.taken.size===1&&!m.charged&&m.bag.heart===1,'爱心只入袋一次');
 ok(m.select('heart')&&m.shots===4&&m.available('heart')===0&&m.bag.heart===1,'手动选择爱心');
 ok(m.select('heart')&&m.shots===3&&m.available('heart')===1,'放回爱心');
 m.select('heart');
 const plus=prime(m,tokens[1]);
 ok(!plus.boost&&!m.charged&&m.bag.bolt===1,'闪电不自动使用');
 m.select('bolt');m.select('bolt');ok(!m.charged&&m.available('bolt')===1,'放回闪电');
 m.select('bolt');const test=m.aim(.36,.42,plus);
 ok(test.boost&&Math.abs(test.vx/light.vx*light.vx/(.36*K)-BOOST)<1e-6,'闪电生效');
 ok(!m.launch(m.aim(0,0))&&m.charged&&m.shots===4,'取消保留已获得的道具');
 m.launch(test);
 ok(m.powered&&!m.charged&&m.shots===3&&m.bag.bolt===0&&m.bag.heart===1&&!m.select('heart'),'飞行中只扣一次已选闪电');
 m.aim(1.49,1.055);
 ok(m.shots===3&&!m.charged,'飞行中不领取');
 for(let i=0;i<1500&&m.status==='flight';i++)m.step();
 if(m.status==='idle'){
  prime(m,tokens[0]);prime(m,tokens[1]);
  ok(m.shots===3&&!m.charged&&m.bag.bolt===0&&m.bag.heart===1,'同关道具不可重复');
 }
 const fresh=classic(m.level);ok(fresh.taken.size===0&&fresh.shots===3&&!fresh.charged,'重置');
}
function play(m,[x,y,charge]){
 if(m.status!=='idle')return false;
 let last=null;
 if(!plain&&!m.flight){last=prime(m,tokens[0]);m.select('heart')}
 if(!plain&&charge){last=prime(m,tokens[1]);if(!m.charged)m.select('bolt')}
 const aim=m.aim(x,y,last);
 const before=m.score;
 const pre=readBack?snapshot(m):null;
 if(!m.launch(aim))return false;
 if(readBack){
  const copy=decodeMatch(m.level,JSON.parse(JSON.stringify({...pre,shot:[aim.x,aim.y,24]})));
  for(let j=0;j<24;j++)m.step();
  ok(copy?.chick?.position.distanceTo(m.chick.position)<.0001&&copy.shots===m.shots&&copy.powered===m.powered&&
   copy.bag.heart===m.bag.heart&&copy.bag.bolt===m.bag.bolt&&copy.extra===m.extra&&
   copy.taken.size===m.taken.size&&!copy.charged,'飞行读档 '+(m.level+1));
  restores++;
 }
 let count=0;
 while((m.status==='flight'||m.status==='happy')&&count<1550){count++;m.step()}
 if(m.status==='flight'){sticky.add(m.level+1);
 if(motion.length<3)motion.push([m.level+1,casePath,m.bodies.map(b=>[b.kind,...[b.position.x,b.position.y,b.position.z,b.velocity.length(),b.angularVelocity.length()].map(n=>n.toFixed(2))].join(' '))]);
 return false}
 record=Math.max(record,count);if(count>960)slow++;
 shots++;ok(m.shots===Math.max(0,3-m.flight)+Number(m.extra)&&before<=m.score&&m.score<=m.corn.length,'计数 '+(m.level+1));
 ok(m.status!=='lost'||m.settled>.44,'提前失败 '+(m.level+1));
 return true;
}
function replay(level,path){
 casePath=path;
 let m=plain?new Match(level):classic(level);
 for(const s of path){
  if(!play(m,s))return null;
  if(readBack){
   const d=JSON.parse(JSON.stringify(snapshot(m))),copy=decodeMatch(level,d);
   ok(copy?.shots===m.shots&&copy.score===m.score&&copy.flight===m.flight&&copy.status===m.status&&
     copy.charged===m.charged&&copy.taken.size===m.taken.size&&copy.opened===m.opened&&copy.rolled===m.rolled&&
     JSON.stringify(snapshot(copy))===JSON.stringify(d),'落地读档 '+(level+1));
   if(!copy)return null;
   restores++;m=copy;
  }
 }
 return m;
}
function candidates(m,deep){
 const choices=[],wind=m.design.wind;
 const push=(x,y,power=0)=>choices.push([+x.toFixed(4),+y.toFixed(4),power]);
 if(m.log&&!m.opened&&m.corn.some(b=>!b.removed&&b.position.y<1.1)){
  push(1.55,-.45);push(1.43,-.27);push(1.25,-.15);
 }
 const ears=m.corn.filter(b=>!b.removed).map(o=>o.position);
 for(const power of (!plain&&!m.taken.has('bolt')?[0,1]:[0])){
  const k=K*(power?BOOST:1);
  for(const dx of (deep?[1.56,1.33,1.17,1.69,.94,1.07,1.44,.72,1.83,.53]:[1.59,1.33,1.09,1.76,.86])){
   for(const b of ears){
    const d=b.x-A.x+dx;
    const rad=(k*dx)**2+2*wind*d;
    if(rad<0)continue;
    const t=2*d/(k*dx+Math.sqrt(rad));
    if(t<=0||t*k<1.14)continue;
    const dy=(b.y+.23-A.y+.5*G*t*(t+STEP))/(t*k-1);
    if(Math.hypot(dx,dy)>PULL+.18||Math.abs(dy)>1.87)continue;
    push(dx,dy,power);
    if(deep){push(dx,dy-.095,power);push(dx,dy+.107,power)}
   }
  }
 }
 for(const [x,y] of [[1.58,.9],[1.25,.53],[1.65,.17],[1.39,1.24],[1.22,1.37],[1.36,-.03],[1.8,.48],[1.45,-.28],[.89,.98],[.95,.13],[1.13,-.61],[1.71,-.3]])push(x,y);
 return choices;
}
async function solve(level,round=0){
 const path=[],deep=round>0;
 while(path.length<(plain?3:4)){
  const base=replay(level,path);
  if(!base)return null;
  const target=Math.min(deep?2:1,base.corn.length-base.score);
  let best=-1,step=null;
  const trials=candidates(base,deep);
  if(round===2)trials.reverse();
  for(const s of trials){
   const m=replay(level,[...path,s]);await cool();
   if(!m)continue;
   if(m.status==='won')return [...path,s];
   if(m.status==='lost')continue;
   const got=m.score-base.score;
   const opened=Number(!base.opened&&m.opened);
   const score=got*11+opened*5+(m.bodies.filter(o=>o.ripped||o.tipped).length-base.bodies.filter(o=>o.ripped||o.tipped).length)*.4;
   if(score>best){best=score;step=s}
   if(got>=target||opened)break;
   if(!deep&&trials.indexOf(s)>18)break;
  }
  if(!step)return null;
  path.push(step);
 }
 return null;
}
export async function campaign(verify=false,readSaved=false,unarmed=false){
 plain=unarmed;
 readBack=readSaved;restores=0;
 checks=shots=record=slow=0;sticky.clear();fail=[];spent=performance.now();motion=[];
 $('progress').textContent='运行中';basic();
 packChecks();
 if(readBack){
  const saved=classic();prime(saved,tokens[0]);prime(saved,tokens[1]);saved.select('heart');saved.select('bolt');const s=snapshot(saved);
  const fresh=decodeMatch(0,s);ok(fresh?.shots===4&&fresh.charged&&fresh.taken.size===2,'道具持有');
  ok(decodeMatch(1,s)===null&&decodeMatch(0,{...s,poses:[]})===null&&decodeMatch(0,{...s,flight:-1})===null,'拒绝损坏或错关存档');
  ok(!decodeMatch(0,{...s,shot:[-40,0,80]}),'拒绝错误拉力');
 }
 const wins=[],failed=[],plans=[],from=Math.max(1,+$('from').value||1),to=Math.min(stages.length,+$('to').value||108);
 const examples=[0,0,0,0],draw=last=>{
  $('log').textContent=(plain?'无道具试投 · 第 ':'真实物理试投 · 第 ')+last+' / '+to+' 关\n通过 '+wins.length+' 关，未找到路线 '+(failed.join('、')||'无')+'\n一至四发通关分布 '+examples.join(' / ')+'\n试投 '+shots+' 发，读档 '+restores+' 次，检查 '+checks+' 项，异常 '+fail.length+'\n'+fail.join('\n')+'\n超过 8 秒 '+slow+' 发，卡住的关卡 '+([...sticky].join(',')||'无');
 };
 for(let i=from-1;i<to;i++){
  let best;
  if(verify){
   const entry=(plain?plainRoutes:routes)[i];ok(entry?.[0]===i+1,'缺少第 '+(i+1)+' 关的通关路线');
   best=entry?.[1];
   if(plain)ok(best?.length<=3&&best.every(s=>s[2]===0),'无道具路线格式 '+(i+1));
  }else for(let round=0;round<3&&!best;round++)best=await solve(i,round);
  const fresh=best&&replay(i,best);
  if(plain&&fresh)ok(fresh.flight<=3&&!fresh.extra&&!fresh.powered,'无道具 '+(i+1));
  if(fresh?.status==='won'&&fresh.score===stages[i].corn){
   wins.push(i+1);examples[best.length-1]++;plans.push([i+1,best]);
  }else failed.push(i+1);
  draw(i+1);await cool();
 }
 $('log').textContent+='\n最长 '+(record*STEP).toFixed(2)+' 秒 '+JSON.stringify(motion);$('plans').textContent=JSON.stringify(plans);
 $('progress').textContent='关卡验证完成';
}


function packChecks(){
 const getBoth=m=>{for(const t of tokens)prime(m,t)};
 const shoot=(m,x,y)=>{
  ok(m.launch(m.aim(x,y)),'可以发射');
  for(let j=0;j<1650&&(m.status==='happy'||m.status==='flight');j++)m.step();
 };
 const a=classic(0);
 ok(!a.select('heart')&&!a.select('bolt'),'空背包不可选');
 getBoth(a);getBoth(a);a.select('heart');shoot(a,1.59,.8338);
 ok(a.status==='won'&&a.bag.heart===1&&a.bag.bolt===1&&!a.extra&&!a.charged,'基础次数胜利，爱心和闪电都留下');
 const b=classic(1,()=>{},a.bag);
 getBoth(b);ok(b.shots===3&&b.bag.heart===2&&b.bag.bolt===2,'跨关累积');
 b.select('bolt');b.select('heart');b.stow();
 ok(b.shots===3&&b.available('heart')===2&&b.available('bolt')===2,'换关前放回');
 for(let i=0;i<3;i++)shoot(b,.42,.08);
 ok(b.status==='lost'&&b.shots===0&&b.bag.heart===2,'用完三发不自动扣爱心');
 for(let i=1;i>=0;i--){
  ok(b.select('heart')&&b.shots===1&&b.status==='idle'&&b.bag.heart===i+1,'选择爱心续关');
  if(i===1){
   b.select('heart');ok(b.status==='lost'&&b.bag.heart===2,'取消续关');
   b.select('heart');
  }
  b.select('bolt');shoot(b,.32,.08);
  ok(b.status==='lost'&&b.bag.heart===i&&b.bag.bolt===i&&b.powered,'跨关库存逐次消耗');
 }
 ok(!b.select('heart')&&!b.select('bolt')&&b.flight===5,'零库存无负数');
 const source=classic(5);getBoth(source);
 const old={...snapshot(source),v:1,charged:true};
 const oldFlight={...old,flight:3,shot:[-5.6,2.35,10]};
 const convert=data=>migrateRuns(i=>i===5?data:null);
 const first=convert(old),second=convert(oldFlight);
 ok(first.bag.heart===1&&first.bag.bolt===1&&!first.boards[5].skills.length,'旧版闲置道具转入背包');
 ok(!second.bag.heart&&!second.bag.bolt&&decodeMatch(5,second.boards[5])?.powered,'旧版已发射不退款');
 const m=classic(7);getBoth(m);m.select('heart');m.select('bolt');
 const restored=decodeMatch(7,JSON.parse(JSON.stringify(snapshot(m))));
 ok(restored?.extra&&restored.charged&&restored.available('heart')===0&&restored.available('bolt')===0,'保留已选状态');
 ok(decodeMatch(7,{...snapshot(m),bag:{heart:-2,bolt:0}})===null,'忽略非法库存');
}
