import {Match,STEP,A,PULL,stages,canPierce} from './physics';
import {IDS,ATTACKS,stock,validPair,drawPair} from './items';
import {readPref,savePref} from './preferences.js';

// A run is local to one level. Store resting transforms, not references to
// Cannon bodies. Only an interrupted shot needs any physics work on resume.
const VERSION=3, packKey='backpack.v3';
let book=null,durable=false;
const validBag=b=>b&&IDS.every(k=>Number.isSafeInteger(b[k])&&b[k]>=0);
const runs=new WeakMap();
const stateOf=m=>m.status==='happy'?'won':m.status;
const integer=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
function valid(data){
 if(!data)throw new Error('Invalid local run');
}
function layoutKey(i){
 // Includes the board arrangement so changes to a puzzle can't move the
 // saved pose of a cob onto a different piece. No network or account ID.
 const s=stages[i];
 return [s.id,s.name,s.wind,s.layout.length,s.layout.map(o=>[o.kind[0],o.x,o.y,o.skin||'',o.w||o.r||'',o.h||'',+!!o.float].join('/')).join(',')].join('|');
}
function encode(b){
 if(b.removed)return null;
 if(!b.mass)return 0; // Static body, position is part of the layout.
 const p=b.position,q=b.quaternion;
 return [p.x,p.y,p.z,q.x,q.y,q.z,q.w,+!!b.tipped];
}
function decode(m,b,a){
 if(a===null){
  valid(b.kind==='corn'||canPierce(b)||b.skin==='gate');
  m.remove(b);return;
 }
 if(!b.mass){valid(a===0);return}
 valid(Array.isArray(a)&&a.length===8&&a.every(Number.isFinite));
 const [x,y,z,i,j,k,w,tip]=a;
 valid(Math.abs(x)<36&&y>=-2&&y<32&&Math.abs(z)<8&&Math.abs(Math.hypot(i,j,k,w)-1)<.005);
 b.tipped=!!tip;
 // Leave a pristine, sleeping body exactly as the level builder made it.
 // Recomputing inertia on a never-moved log before its first impact used
 // to change the impulse on reload, even at an identical launch angle.
 const p=b.position,q=b.quaternion;
 if(p.x===x&&p.y===y&&p.z===z&&q.x===i&&q.y===j&&q.z===k&&q.w===w)return;
 b.position.set(x,y,z);b.quaternion.set(i,j,k,w);
 b.previousPosition.copy(b.position);b.previousQuaternion.copy(b.quaternion);
 b.updateInertiaWorld(true);b.aabbNeedsUpdate=true;b.sleep();
}
export function snapshot(m){
 return {v:VERSION,layout:layoutKey(m.level),phase:stateOf(m),flight:m.flight,
  offers:m.tokens.map(t=>t.id),taken:[...m.taken],extra:m.extra,skills:[...m.selected],bag:{...m.bag},opened:m.opened,rolled:m.rolled,
  poses:m.layoutBodies.map(encode)};
}
// The wallet and all per-level receipts share ONE storage write. In
// particular, a crash can't persist a consumed bolt without the launch.
export function migrateRuns(readOld){
 const next={v:VERSION,bag:stock(),deck:{},boards:{},active:-1,revision:0};
 for(let i=0;i<stages.length;i++){
  try{
   const old=readOld(i);
   if(old?.v!==1||old.layout!==layoutKey(i)||!Array.isArray(old.taken))continue;
   const usedHeart=old.flight+Number(!!old.shot)>3;
   const heart=old.taken.includes('heart'),bolt=!!old.charged&&old.taken.includes('bolt');
   // The old edition armed on contact. Convert unused automatic perks
   // back to inventory. An interrupted launch already owns its effects.
   const extra=heart&&!!old.shot&&old.flight<=3;
   const data=upgradeBoard({...old,extra,charged:bolt&&!!old.shot,bag:stock({heart:+heart,bolt:+bolt})},next.deck);
   if(!data.shot&&data.phase==='idle'&&data.flight>=3)data.phase='lost';
   if(!Array.isArray(data.poses)||data.poses.length!==stages[i].layout.length||
    !integer(old.flight,0,3+Number(heart)))continue;
   if(heart&&!usedHeart)next.bag.heart++;
   if(bolt&&!old.shot)next.bag.bolt++;
   next.boards[i]=data;
  }catch{}
 }
 return next;
}
function upgradeBoard(d,deck){
 // Legacy runs used a fixed heart in the lower socket and a bolt above.
 // Respect already claimed sockets. Refresh only unclaimed ones.
 const pair=drawPair(deck);
 const offers=['heart','bolt'].map((id,i)=>d.taken.includes(id)?id:pair[i]);
 if(offers[0]===offers[1])offers[d.taken.includes('heart')?1:0]=pair.find(id=>id!==offers[0]);
 return {...d,v:VERSION,offers,skills:d.charged?['bolt']:[],bag:stock(d.bag)};
}
export function migrateBag(old){
 if(old?.v!==2||!old.bag||!validBag(stock(old.bag))||!old.boards)return null;
 const next={...old,v:VERSION,deck:{},bag:stock(old.bag),boards:{}};
 for(const [id,d] of Object.entries(old.boards)){
  if(!stages[id]||d?.v!==2||d.layout!==layoutKey(+id)||!Array.isArray(d.taken)||!d.bag)continue;
  next.boards[id]=upgradeBoard(d,next.deck);
 }
 return next;
}
function load(){
 if(book)return book;
 try{
  const d=JSON.parse(readPref(packKey,'null'));
  if(d?.v===VERSION&&validBag(d.bag)&&d.boards&&typeof d.boards==='object'){
   durable=true;
   d.deck??={};return book=d;
  }
 }catch{}
 try{
  const old=migrateBag(JSON.parse(readPref('backpack.v2','null')));
  if(old)return book=old;
 }catch{}
 book=migrateRuns(i=>JSON.parse(readPref('run.'+(i+1),'null')));
 return book;
}
function read(i){
 const entry=load().boards[i];
 return entry?.v===VERSION&&entry.layout===layoutKey(i)?entry:null;
}
export function storageAvailable(m){return runs.has(m)&&durable}
export function inProgress(i){
 const s=read(i);
 return !!(s&&((s.phase==='idle'&&(s.shot||s.flight||s.taken?.length||s.skills?.length||s.extra))||
  (s.phase==='lost'&&load().bag.heart)));
}
function store(m,data){
 const all=load();
 all.boards[m.level]=data;
 all.bag={...m.bag};all.active=m.level;all.revision++;
 runs.set(m,data);
 durable=savePref(packKey,JSON.stringify(all));
 return durable;
}
export function checkpoint(m){
 if(!m)return false;
 if(m.status==='flight')return runs.has(m)&&store(m,runs.get(m));
 return store(m,snapshot(m));
}
export function saveLaunch(m,shot){
 const base=runs.get(m);
 if(!base)return false;
 return store(m,{...base,shot:[shot.x,shot.y,0]});
}
export function saveFlight(m){
 const q=runs.get(m);
 if(m?.status!=='flight'||!q?.shot)return;
 const ticks=Math.round(m.shotTime/STEP);
 if(q.shot[2]!==ticks)return store(m,{...q,shot:[q.shot[0],q.shot[1],ticks]});
}
export function openMatch(i,mode='switch'){
 const state=load(),d=read(i);
 const canContinue=d&&(mode==='boot'||d.phase==='idle'||d.phase==='lost'&&state.bag.heart);
 const m=mode!=='new'&&canContinue?decodeMatch(i,d):null;
 if(!m){
  const pair=d?.phase==='idle'&&validPair(d.offers)?d.offers:drawPair(state.deck);
  const fresh=new Match(i,()=>{},{...state.bag},pair);
  // Pressing restart repeatedly before finishing a round must not mint
  // copies of a pickup. A cleared or lost round gets a fresh pair.
  if(d?.phase==='idle'&&Array.isArray(d.taken))for(const id of d.taken){
   if(pair.includes(id)&&fresh.bag[id]>0)fresh.taken.add(id);
  }
  return fresh;
 }
 // A board remembers the original shot for replay. Its historical balance
 // must never overwrite the current, shared balance.
 m.bag={...state.bag};
 if(state.active!==i||d.stowed||[...m.selected].some(id=>!m.bag[id])||(m.extra&&!m.bag.heart)){
  m.stow();
  if(d.shot)runs.set(m,{...d,stowed:true});
 }
 return m;
}
export function decodeMatch(i,d){
 try{
  valid(d.v===VERSION&&d.layout===layoutKey(i));
  valid(['idle','lost','won'].includes(d.phase));
  valid(validPair(d.offers)&&Array.isArray(d.taken)&&d.taken.length<=2&&d.taken.every(t=>d.offers.includes(t)));
  const m=new Match(i,()=>{},stock(),d.offers);
  m.taken=new Set(d.taken);
  valid(m.taken.size===d.taken.length&&integer(d.flight,0,Number.MAX_SAFE_INTEGER));
  valid(validBag(d.bag)&&typeof d.extra==='boolean'&&Array.isArray(d.skills));
  valid((!d.extra||d.bag.heart>0)&&d.skills.length<=ATTACKS.length&&d.skills.every(id=>ATTACKS.includes(id)&&d.bag[id]>0));
  m.bag={...d.bag};m.extra=d.extra;m.selected=new Set(d.skills);
  m.flight=d.flight;m.shots=Math.max(0,3-m.flight)+Number(m.extra);
  valid(typeof d.rolled==='boolean'&&typeof d.opened==='boolean'&&(!d.opened||(m.gate&&d.rolled)));
  m.rolled=d.rolled;m.opened=d.opened;
  valid(Array.isArray(d.poses)&&d.poses.length===m.layoutBodies.length);
  m.layoutBodies.forEach((b,j)=>decode(m,b,d.poses[j]));
  valid(!!m.gate?.removed===m.opened);
  m.score=m.corn.filter(b=>b.removed).length;
  valid((m.score===m.corn.length)===(d.phase==='won')&&(d.phase==='won'||(d.phase==='lost')===(m.shots===0)));
  m.status=d.phase;
  if(m.status==='won')m.celebrate=1.18;
  if(d.shot){
   valid(m.status==='idle'&&Array.isArray(d.shot)&&d.shot.length===3);
   const [x,y,ticks]=d.shot;
   valid(Number.isFinite(x)&&Number.isFinite(y)&&integer(ticks,0,3600));
   valid(A.x-x>.18&&Math.hypot(A.x-x,A.y-y)<=PULL+.00001);
   valid(m.launch({x,y,valid:true}));
   // A hidden tab restores the paid shot, never a second charge. The
   // usual launch notification stays muted until the world is ready.
   for(let j=0;j<ticks&&m.status==='flight';j++)m.step(STEP);
  }
  runs.set(m,d);
  return m;
 }catch{return null}
}
