// Time is simulation seconds. The owner supplies habitat pressure and its own clock.
export function life(span=1800,age=0){
  return {span,age,energy:1,ill:0,dead:false,decay:0,offspring:0,phase:'幼体'};
}
export function perish(a,cause='捕食'){
  a.dead=true;a.phase='死亡';a.cause=cause;
}
export function decompose(a,dt,period){
  a.decay=Math.min(1,a.decay+dt/period);
  a.phase=a.decay>=1?'回归养分':'腐化';
  return a.decay;
}
export function advanceLife(a,dt,food,stress,rng=Math.random){
  if(a.dead)return;
  a.age+=dt;
  const u=a.age/a.span;
  if(!a.ill&&rng()<dt*(.0003+.01*stress))a.ill=25;
  a.energy=Math.min(1.4,a.energy+dt*(food-.008-(a.ill?.017:0)-stress*.012));
  a.ill=Math.max(0,a.ill-dt);
  a.phase=a.ill?'染病':u<.2?'幼体':u<.75?'成年':'衰老';
  if(a.energy<=0||u>=1)perish(a,u>=1?'衰老':a.ill?'疾病':'饥饿');
  else if(u>.23&&u<.75&&a.energy>1.2&&!a.ill&&rng()<.018*dt){
    a.offspring++;a.energy-=.35;a.phase='繁殖';return true;
  }
  return false;
}
