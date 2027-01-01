import {life,advanceLife,perish,decompose} from './life.js';
// Population slots retain their state when a near-field mesh is unloaded.
export function foodWeb(species,rng=Math.random){
  const populations=new Map(),all=[];
  for(const s of species){
    const group=[];
    for(let i=0;i<s.count;i++){
      const span=s.span||900;
      const a={s,id:all.length,body:life(span,rng()*.85*span)};
      all.push(a);group.push(a);
    }
    populations.set(s.name,group);
  }
  let nutrients=1,algae=1,reef=1,symbionts=1,arrivals=0,births=0,deaths=0,consumed=0;
  // Shoals disperse after an attack. Other predators must wait or switch prey.
  const refugeUntil=new Map();
  let elapsed=0;
  const live=name=>populations.get(name)?.filter(a=>!a.body.dead);
  function tick(dt,temp,light){
    elapsed+=dt;
    nutrients=Math.min(3,nutrients+dt*.006);
    const growth=Math.min(nutrients,dt*.012*(.18+light));
    nutrients-=growth;algae=Math.min(3,algae+growth);
    // Heat stress expels the symbiotic algae. Recovery needs light and nutrients.
    const heat=Math.max(0,temp-29.5);
    symbionts=Math.max(.02,Math.min(1,symbionts+dt*(.003*light*algae*(1-symbionts)*Math.max(0,1-heat)-.008*heat*symbionts)));
    reef=Math.max(.05,Math.min(1,reef+dt*(.003*light*symbionts*(1-reef)-.003*(1-symbionts)*reef)));
    const partners=new Map();
    for(const s of species)if(s.partner){
      const group=populations.get(s.partner);
      partners.set(s.name,live(s.partner).length/group.length);
    }
    // Grazers share the same availability instead of exhausting algae in slot order.
    const ration=dt*.00008*Math.min(1,algae);
    for(const a of all){
      const {s,body:b}=a;
      if(b.dead){
        if(b.decay<1){const old=b.decay;nutrients+=(decompose(b,dt,35)-old)*.1}
        continue;
      }
      const shelter=partners.get(s.name)??1;
      const stress=s.reef?1-reef*(.65+.35*shelter):0;
      let food=0;
      if(!s.prey.length){
        const take=Math.min(algae,ration);
        algae-=take;food=take*150/dt;
      }else{
        if(b.energy<.92&&rng()<dt*.012){
          for(const name of s.prey){
            if(elapsed<(refugeUntil.get(name)??0))continue;
            const group=live(name);
            // Fewer encounters below refuge density. Preserve a breeding group.
            if(!group||group.length<=Math.max(1,Math.ceil(populations.get(name).length*.36)))continue;
            const prey=group[Math.floor(group.length*rng())];
            refugeUntil.set(name,elapsed+12);
            perish(prey.body);consumed++;deaths++;b.energy+=.56;break;
          }
        }
        food=.006+shelter*(s.partner ? .001 : 0);
      }
      if(advanceLife(b,dt,food,stress,rng)){
        const slot=populations.get(s.name).find(v=>v.body.decay>=1);
        if(slot){slot.body=life(b.span);births++}
      }
      if(b.dead)deaths++;
    }
    // This sea is open. Recolonisation is counted separately from local births.
    for(const s of species){
      const group=populations.get(s.name);
      const available=group.filter(a=>!a.body.dead).length;
      if(available>=Math.ceil(s.count*.35)||s.reef&&reef<.35)continue;
      const slot=group.find(a=>a.body.decay===1);
      if(slot&&rng()<dt*(available ? .014 : .09)){
        slot.body=life(slot.body.span,slot.body.span*.25);arrivals++;
      }
    }
  }
  function take(name){
    const a=live(name)?.[0];if(!a)return false;
    perish(a.body,'捕捞');a.body.decay=1;deaths++;return true;
  }
  return {tick,take,all,live,get status(){return {reef,symbionts,arrivals,algae,nutrients,births,deaths,consumed,alive:all.filter(a=>!a.body.dead).length}}};
}
