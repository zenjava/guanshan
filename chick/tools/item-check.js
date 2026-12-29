// Local browser QA only. Prime the bag by pulling through actual spawn
// positions and use copies of those earned items to isolate the combinations.
import {Match,A,BLAST,FORK_TICKS,predict,stages} from '../src/physics';
import {stock,IDS,ATTACKS,drawPair,validPair} from '../src/items';
import {snapshot,decodeMatch,migrateBag} from '../src/saves';
const clone=x=>JSON.parse(JSON.stringify(x));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const pick=(m,t)=>m.aim(A.x-t.x,A.y-t.y);
const collect=m=>m.tokens.forEach(t=>{pick(m,t);pick(m,t)});
const next=()=>new Promise(resolve=>setTimeout(resolve,28));
export async function checkItems(log){
 let count=0,faults=0,fail=[],shots=0,restored=0,combos=0;
 const seen=new Set(),tickets=stock(),deck={},labels=[];
 function ok(b,message){
  count++;
  if(!b){faults++;if(fail.length<14)fail.push(message)}
 }
 const effects={split:0,pierce:0,blast:0},cases={};
 function report(text){
  log(text+'\n'+count+' 项检查，异常 '+faults+'\n'+
   seen.size+' 种随机配对，'+combos+' 种发射组合，'+shots+' 次发射，'+restored+' 次读档\n'+
   '生效次数 '+JSON.stringify(effects)+'\n'+fail.join('\n')+'\n'+JSON.stringify(cases));
 }
 let last=null,totals=stock(),seed=87453;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<500;i++){
  const pair=drawPair(deck,rng);seen.add(pair.slice().sort().join('/'));
  ok(validPair(pair)&&!pair.some(id=>last?.includes(id)),'同关重复或相邻重复 '+i);
  for(const id of pair)totals[id]++;
  last=pair;
  if(i%5===4){
   ok(IDS.every(id=>totals[id]===2),'五关分布 '+i);totals=stock();
  }
  if(i<stages.length){
   const m=new Match(i,()=>{},tickets,pair);
   const before=stock(tickets);collect(m);
   ok(m.taken.size===2&&IDS.every(id=>tickets[id]===before[id]+Number(pair.includes(id)))&&m.shots===3&&!m.selected.size,'碰触一次入袋 '+i);
   const copy=decodeMatch(i,clone(snapshot(m)));restored++;
   ok(copy&&same(copy.tokens,m.tokens)&&same(copy.bag,m.bag)&&copy.taken.size===2,'道具与领取还原 '+i);
  }
 }
 ok(seen.size===10,'配对覆盖');
 const old=new Match(0,()=>{},stock(),['heart','bolt']);
 collect(old);old.select('bolt');
 const v2={v:2,bag:{heart:5,bolt:3},active:0,boards:{0:{...snapshot(old),v:2,charged:true,bag:{heart:5,bolt:3}}}};
 delete v2.boards[0].offers;delete v2.boards[0].skills;
 const v3=migrateBag(v2),up=decodeMatch(0,v3.boards[0]);
 ok(up?.charged&&same(up.bag,stock(v2.bag))&&up.taken.size===2&&same(up.bag,v3.bag),'旧版闪电和爱心迁移');
 for(const id of ['heart','bolt']){
  const one={...v2.boards[0],charged:false,taken:[id]};
  const test=migrateBag({...v2,boards:{0:one}});
  const after=decodeMatch(0,test.boards[0]);
  ok(after?.taken.has(id)&&validPair(test.boards[0].offers),'旧版单一领取 '+id);
 }
 const all=new Match(0,()=>{},stock(tickets));
 for(const id of IDS)ok(all.select(id),'选用 '+id);
 const before=clone(snapshot(all));
 ok(!all.launch(all.aim(0,0))&&same(snapshot(all),before),'收回保留所有选择');
 for(const id of IDS)ok(all.select(id)&&all.available(id)===tickets[id],'放回 '+id);
 ok(!decodeMatch(0,{...before,offers:['bomb','bomb']})&&!decodeMatch(0,{...before,skills:['split','not-real']}),'拒绝无效组合');
 report('完成随机发放和存档检查');
 await next();
 function exercise(i,x,y,skills){
  const signals=[],tag=(i+1)+'/'+skills.join('+')+'/'+x+','+y;
  const m=new Match(i,(ev,p)=>{signals.push({ev,p});if(ev in effects)effects[ev]++},stock(tickets),drawPair(deck,rng));
  for(const k of skills)ok(m.select(k),'选用 '+tag);
  const s=m.aim(x,y),pred=predict(s,m.bodies);
  const snap=clone(snapshot(m)),pre=decodeMatch(i,snap);restored++;
  ok(!!pre&&same(snapshot(pre),snap)&&same([...pre.selected],skills),'待发还原 '+tag);
  ok(m.launch(s),'可发射 '+tag);shots++;
  ok(IDS.every(id=>m.bag[id]===snap.bag[id]-Number(skills.includes(id)))&&m.shots===2&&!m.selected.size,'只扣一份 '+tag);
  ok(!m.launch(s)&&!m.select('bomb'),'在空中不可重复发射和消耗 '+tag);
  let j=0;
  for(;j<FORK_TICKS&&m.status==='flight';j++)m.step();
  if(skills.includes('split')){
   ok(pred.branches?.length===2&&pred.branches.every(q=>q.length>0),'分裂预瞄 '+tag);
   ok(m.flock.length===3&&m.flock[1].position.y<m.chick.position.y&&m.flock[2].position.y>m.chick.position.y,'三条独立飞行路线 '+tag);
  }else ok(!pred.branches&&m.flock.length===1,'单路 '+tag);
  const loadAt=()=>{
   const read=decodeMatch(i,{...snap,shot:[s.x,s.y,j]});restored++;
   if(read&&!cases['diff'+i]&&read.flock.some((b,n)=>b.position.distanceTo(m.flock[n].position)>=1e-6)){
    cases['diff'+i]={j,tag,score:[read.score,m.score],delta:read.flock.map((b,n)=>+b.position.distanceTo(m.flock[n].position).toFixed(7))};
   }
   ok(read?.flock.length===m.flock.length&&read.flock.every((b,n)=>b.position.distanceTo(m.flock[n].position)<1e-6&&b.layers===m.flock[n].layers&&b.bomb===m.flock[n].bomb)&&same(read.bag,m.bag)&&read.score===m.score,'飞行位置与消耗还原 '+tag+' @'+j);
  };
  for(;j<FORK_TICKS+18&&m.status==='flight';j++)m.step();
  if(m.status==='flight')loadAt();
  for(;j<1620&&['flight','happy'].includes(m.status);j++){
   if(j===116&&m.status==='flight')loadAt();
   m.step();
  }
  ok(m.status==='won'||m.status==='idle','等待停稳 '+tag);
  ok(m.score===m.corn.filter(b=>b.removed).length&&m.score<=m.corn.length&&IDS.every(id=>m.bag[id]===snap.bag[id]-Number(skills.includes(id))),'计分与扣费 '+tag);
  const post=clone(snapshot(m)),copy=decodeMatch(i,post);restored++;
  ok(copy&&same(snapshot(copy),post),'落地读档 '+tag);
  const hits=ev=>signals.filter(a=>a.ev===ev),blasts=hits('blast'),cuts=hits('pierce');
  ok(hits('split').length===Number(s.split)&&blasts.length<=(s.bomb?s.split?3:1:0)&&cuts.length<=(s.pierce?s.split?6:2:0),'生效次数 '+tag);
  ok(blasts.every(a=>a.p.rad===BLAST)&&!m.bodies.some(b=>b.removed),'爆炸清理 '+tag);
  return {blasts:blasts.length,cuts:cuts.length,score:m.score,hits:pred.filter(o=>o.pierced).length,goal:m.corn.length,win:m.status==='won'};
 }
 const bomb=cases.bomb=exercise(0,1.6,.5,['bomb']);await next();
 const split=cases.split=exercise(1,1.59,.85,['split']);await next();
 const pierce=cases.pierce=exercise(1,1.91,.27,['pierce']);await next();
 ok(bomb.blasts===1&&bomb.win,'炸弹范围收集');
 ok(pierce.cuts===2&&pierce.hits===2,'穿透两箱与预瞄');
 ok(split.score>=1,'分裂收集');
 for(let mask=1;mask<16;mask++){
  const list=ATTACKS.filter((_,k)=>mask&(1<<k));combos++;
  const runs=[[1,1.7,.26],[2,1.55,-.45],[23,1.53,.72],[44,1.46,.34],[78,1.63,.38],[107,1.51,.75]];
  for(const [i,x,y] of runs){
   const result=exercise(i,x,y,list);
   if(mask===15&&i===1)cases.all=result;
   if(list.length===1&&list[0]==='pierce'&&i===2)ok(!result.hits,'不能穿透滚木');
   await next();
  }
  labels.push(list.join('+'));report('已验证 '+labels.at(-1));
 }
 ok(effects.pierce>0&&effects.blast>0&&effects.split>0,'新道具必须在场景中实际触发');
 report('道具验证完成');
}
