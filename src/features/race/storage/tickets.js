import {durableStore} from '../../../engine/resources/saves.js';
import {field,horse,TRIPS} from '../domain/meet.js';

export const PRICE=[10,20,50];
export const POOLS={win:'独赢',place:'位置'};
export const KEY='guanshan.turf.club.v1';
const fresh=()=>({race:1,seed:Date.now()>>>0,coins:300,slips:[],history:[],next:1,started:null,distance:1200});
const valid=x=>Number.isSafeInteger(x)&&x>=0;
const ticket=t=>t&&valid(t.no)&&valid(t.id)&&!!horse(t.id)&&Object.hasOwn(POOLS,t.pool)&&
  PRICE.includes(t.amount)&&Number.isFinite(t.rate)&&t.rate>1&&t.rate<10;
function assert(ok,error='票据已更新，请重新选择'){
  if(!ok)throw new Error(error);
}
function parse(raw){
  if(!raw)return null;
  try{
    const v=JSON.parse(raw);
    if(!valid(v.race)||!valid(v.seed)||!valid(v.coins)||!valid(v.next)||
       !TRIPS.includes(v.distance)||!v.slips.every(ticket)||
       (v.started!==null&&(!valid(v.started)||!horse(v.started))))return null;
    const saneResult=r=>valid(r.race)&&valid(r.rider)&&!!horse(r.rider)&&
      r.order.length===8&&r.order.every(id=>valid(id)&&horse(id))&&
      r.slips.every(t=>ticket(t)&&valid(t.paid))&&r.times.every(v=>Number.isFinite(v)&&v>0)&&
      valid(r.bonus)&&valid(r.paid)&&valid(r.cost)&&TRIPS.includes(r.distance);
    return v.history.every(saneResult)?v:null;
  }catch{return null}
}
export const hit=(rank,pool)=>rank>0&&rank<=(pool==='place'?3:1);

// One atomic JSON record owns the current event, cash, receipts and results.
// The race number is the settlement key. Duplicate or stale mutations fail
// even when a second tab has the same race open. QA never opens this key.
export function createBook(isolated, storage=durableStore){
  let store=null,raw=null;
  if(!isolated){
    try{raw=storage.get(KEY);store=storage}catch{}
  }
  let state=parse(raw);
  if(!state){
    state=fresh();
    if(raw)store=null; // Never overwrite a malformed existing save.
    if(store){
      try{raw=JSON.stringify(state);store.set(KEY,raw)}catch{store=null}
    }
  }
  function transact(change){
    const before=raw;
    function commit(){
      if(store){
        const latest=store.get(KEY);
        if(latest!==before){
          const loaded=parse(latest);
          if(loaded){state=loaded;raw=latest}
          throw new Error('另一页面更新了赛场，请重新核对');
        }
      }
      const newState=JSON.parse(JSON.stringify(state));
      const result=change(newState);
      const updated=JSON.stringify(newState);
      if(store){
        try{store.set(KEY,updated)}
        catch{throw new Error('本地存档写入失败，请清理空间后再试')}
      }
      raw=updated;state=newState;
      return result;
    }
    return store?store.exclusive(KEY,commit):commit();
  }
  return {
    get data(){return state},
    get saved(){return !!store},
    buy({race,id,pool,amount,distance}){
      return transact(s=>{
        assert(race===s.race&&!s.started&&(!s.slips.length||s.distance===distance));
        assert(PRICE.includes(amount)&&TRIPS.includes(distance)&&Object.hasOwn(POOLS,pool)&&horse(id));
        assert(!s.slips.some(t=>t.id===id&&t.pool===pool),'同一匹马每种票限一张');
        assert(s.coins>=amount,'马币不足，免费参赛可获得马币');
        const rate=field(s.seed)[id-1][pool];
        const slip={no:s.next++,id,pool,amount,rate};
        s.distance=distance;
        s.coins-=amount;s.slips.push(slip);
        return slip;
      });
    },
    refund(race,no){
      return transact(s=>{
        const index=s.slips.findIndex(t=>t.no===no);
        assert(race===s.race&&!s.started&&index>=0);
        s.coins+=s.slips[index].amount;
        s.slips.splice(index,1);
      });
    },
    start(race,rider,distance){
      return transact(s=>{
        assert(race===s.race&&horse(rider)&&TRIPS.includes(distance));
        assert(!s.started||s.started===rider);
        assert(!(s.started||s.slips.length)||distance===s.distance);
        s.distance=distance;s.started=rider;
      });
    },
    settle(race,heat){
      return transact(s=>{
        assert(s.race===race&&s.started===heat.player.id&&s.distance===heat.distance&&heat.done);
        const order=heat.order.map(h=>h.id),times=heat.order.map(h=>h.finish);
        const rank=id=>order.indexOf(id)+1;
        const slips=s.slips.map(t=>({...t,paid:hit(rank(t.id),t.pool)?Math.round(t.amount*t.rate):0}));
        const paid=slips.reduce((v,t)=>v+t.paid,0),cost=slips.reduce((v,t)=>v+t.amount,0);
        const bonus=[45,30,20][rank(s.started)-1]??10;
        const result={race,rider:s.started,distance:s.distance,order,times,slips,paid,cost,bonus};
        s.coins+=paid+bonus;
        s.history.unshift(result);
        s.history.length=Math.min(12,s.history.length);
        s.slips=[];s.started=null;s.race++;
        s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0;
        return result;
      });
    }
  };
}
