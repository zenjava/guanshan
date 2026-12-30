// Run at /unit in the browser extension, served from tools/hydro-preview.cjs.
// No other game assets, scene loop, pointer capture or saved player data.
import * as T from 'three';
import {moveDrop} from '../src/world/water/rendering/splash.js';
import {parcel,plungeImpact,ejection,arcAt,sprayBands,arcTime,sprayGLSL} from '../src/world/water/domain/plunge.js';
import {G,RHO,TAU,dischargeAt,hydrostaticPressure,angularFrequency,groupSpeed,flightTime,section,BANDS,waveBand} from '../src/world/water/domain/mechanics.js';
import {disturbance,DX,WAKE_SIDE,WAKE_K,STEP} from '../src/world/water/domain/disturbance.js';
import {thinFilm} from '../src/world/water/rendering/film.js';
import {jetAt} from '../src/world/water/domain/jet.js';
import {villageLip,channelAt,BASE_Q,lateralSpeed,cascadeAt,balanceSection,sprayRate,toe} from '../src/world/water/domain/channel.js';
import {lake,lakeRadius,inlet,mouth,falls,spring,springLip,springStart,outlet} from '../src/world/water/domain/watershed.js';
import {mountainPoolDepth,flights,channelSteps,highSection,highWater,jetPoint,joinX,cascadeRows} from '../src/world/water/domain/highland.js';
import {fallClock,sheetScale,sheetGLSL,mountainSheet,villageSheet,peakFactor,windLimit,sheetDrag} from '../src/world/water/domain/fall-profile.js';
import {createClimate} from '../src/world/weather/application/physics.js';
import {currentAt,hydroUniforms,advanceWater,waveAt,sampleGLSL,waterImpact} from '../src/world/water/application/basin.js';
import {prepareWater} from '../src/world/water/rendering/gpu.js';

const pre=document.querySelector('pre');
const {abs,sqrt,max,min,hypot,sin,cos,exp}=Math;
let ok=0,bad=0;
const report=(name,pass,facts='')=>{
  pass?ok++:bad++;
  pre.textContent+=(pass?'通过 ':'失败 ')+name+' '+facts+'\n';
};
const test=(name,fn)=>{
  try{fn((condition,details)=>report(name,condition,details))}
  catch(err){report(name,false,err.stack)}
};
const sum=a=>a.reduce((s,v)=>s+v,0);
const energy=a=>a.reduce((s,v)=>s+v*v,0);
const peak=a=>a.reduce((s,v)=>max(s,abs(v)),0);
const normal=(x,y)=>new Float64Array(x*x).fill(y);

test('浅水长波',check=>{
  const phase=angularFrequency(.01,.42)/.01;
  check(abs(phase-sqrt(.42*G))<.00001,phase.toFixed(4)+' m/s');
});
test('深水重力波与毛细波',check=>{
  const k=TAU/3;
  check(abs(angularFrequency(k,5000)**2/G/k-1)<.00004&&angularFrequency(736,1)>2*sqrt(G*736));
});
test('雨纹波包速度与色散关系的导数一致',check=>{
  let error=0;
  for(const depth of [.0013,.18,5000])for(const k of [.08,9,132,219.75,711]){
    const step=k*.00001;
    const numerical=(angularFrequency(k+step,depth)-angularFrequency(k-step,depth))/(2*step);
    error=max(error,abs(groupSpeed(k,depth)-numerical));
  }
  check(error<1e-7&&groupSpeed(0,0)===0,'最大差 '+error.toExponential(2)+' m/s');
});
test('窄断面加速',check=>{
  const a=section(3,.012,.033,BASE_Q),b=section(7,.012,.033,BASE_Q);
  check(a.speed>b.speed&&a.speed>0&&a.depth>b.depth,[a.speed,b.speed].map(n=>n.toFixed(4)).join(' > ')+' m/s');
});
test('上下游连续性和曼宁残差',check=>{
  let residual=0,flux=0,minU=1e9,maxU=0,last=0,count=0;
  for(const [a,b,source,n] of [[springStart,springLip,true,.037],[falls.x,inlet.x,false,.039]]){
    last=-1;
    for(let i=0;i<=450;i++){
      const r=channelAt(a+(b-a)*i/450,source);
      if(!(r.travel>last&&r.speed>0&&r.froude>0&&r.depth>0))throw Error('非正断面 '+JSON.stringify(r));
      const perimeter=r.width*.56+2*hypot(.22*r.width,r.depth);
      if(source||r.x<mouth.x-5.8)residual=max(residual,abs(r.area*(r.area/perimeter)**(2/3)*sqrt(r.slope)/n-BASE_Q));
      for(const rain of [1,1.18,1.31]){
        flux=max(flux,abs(r.area*rain**1.5*r.speed*rain-BASE_Q*rain**2.5));
      }
      minU=min(minU,r.speed);maxU=max(maxU,r.speed);
      last=r.travel;count++;
    }
  }
  check(flux<1e-9&&residual<.032,count+' 个断面，流量差 '+flux.toExponential(2)+'，曼宁残差 '+residual.toFixed(5)+'，流速 '+minU.toFixed(2)+'–'+maxU.toFixed(2)+' m/s');
});
test('断面横向分布保持平均流速',check=>{
  let mass=0,flux=0;
  for(let i=0;i<4000;i++){
    const f=2*(i+.5)/4000-1;
    const h=min(1,(1-abs(f))/.44);
    mass+=h;flux+=h*lateralSpeed(f,.29);
  }
  check(abs(mass-flux)/mass<1e-6&&lateralSpeed(.99)<lateralSpeed(0),String(flux/mass));
});
test('石后缓流与侧向加速保持离散断面总通量',check=>{
  let error=0,valid=true;
  for(const n of [8,24]){
    const profile=[0,0,0,0];
    for(let i=0;i<=n;i++){
      const f=2*i/n-1;
      profile.push(lateralSpeed(f,.26)*(1-.76*exp(-55*f*f)),.14*f,.82,0);
    }
    const before=profile[4*(n/4+1)];
    balanceSection(profile,1,n+2);
    valid&&=profile[4*(n/4+1)]>before&&profile[4*(n/2+1)]<before&&profile[6]===.82;
    let volume=0,flux=0;
    for(let j=0;j<12000;j++){
      const u=(j+.5)/12000,f=u*n,i=Math.floor(f),s=f-i;
      const h=min(1,(1-abs(2*u-1))/.44);
      volume+=h;flux+=h*(profile[4*(i+1)]*(1-s)+profile[4*(i+2)]*s);
    }
    error=max(error,abs(flux/volume-1));
  }
  check(valid&&error<1e-6,'质量通量相对差 '+error.toExponential(2));
});
test('变流量时瀑布飞沫的发射周期连续',check=>{
  const reference=cascadeAt().speed;
  let error=0;
  for(const v of [1,1.037,1.23,1.31])error=max(error,abs(sprayRate(v)*cascadeAt(v).speed/reference-1));
  check(error<1e-8,'相对差 '+error.toExponential(2));
});
test('瀑布落差、落时、出水速度与连续性',check=>{
  const c=cascadeAt(),r=cascadeAt(1.2);
  const d=c.down*c.duration+.5*G*c.duration**2;
  check(abs(c.actualDrop-d)<1e-10&&abs(c.actualDrop-c.drop-c.x*c.grade)<1e-9&&r.x>c.x&&abs(c.sheetWidth*c.thickness*c.speed-BASE_Q)<1e-9&&
    abs(flightTime(61)-sqrt(122/G))<1e-10&&flightTime(0)===0,
    c.drop.toFixed(2)+' m / '+c.duration.toFixed(3)+' s / '+c.speed.toFixed(2)+' m/s，落点 '+c.x.toFixed(2)+' m');
});
test('深潭静水表压随实际下潜深度增加',check=>{
  const p=hydrostaticPressure(lake.depth);
  check(p===RHO*G*5000&&hydrostaticPressure(-1)===0&&p===2*hydrostaticPressure(2500),
    (p/1e6).toFixed(3)+' MPa · 等密度近似');
});
test('五级落水交点、重力做功、风功与流量',check=>{
  let error=0,points=0;
  for(const lip of [...flights,villageLip()]){
    const grade=lip.grade||0,profile=lip===villageLip()?villageSheet:mountainSheet;
    for(const scale of [1,1.14,peakFactor])for(const w of [-windLimit,0,windLimit]){
      const start=parcel(lip,0,scale,w,-w,profile);
      for(let i=0;i<=24;i++){
        const a=parcel(lip,i/24,scale,w,-w,profile);
        const work=G*(start.y-a.y)+2*sheetDrag*w*(a.x-start.x-a.z);
        error=max(error,abs(a.width*a.speed*a.thickness-dischargeAt(scale)),
          abs(.5*(a.speed**2-start.speed**2)-work),abs(a.down-start.down-G*a.time));
        if(i===24)error=max(error,abs(a.y+grade*a.x));
        points++;
      }
    }
  }
  check(error<1e-8,points+' 点 · 最大绝对误差 '+error.toExponential(2));
});
test('分级法向冲击和水花能量收支',check=>{
  for(const lip of [...flights,villageLip()]){
    const local=lip===villageLip(),depth=local?falls.poolDepth:mountainPoolDepth,grade=lip.grade||0;
    const profile=local?villageSheet:mountainSheet;
    const hit=parcel(lip,1,1,0,0,profile),wet=parcel(lip,1,peakFactor,0,0,profile);
    const impact=plungeImpact(hit,depth,grade),deep=plungeImpact(hit,depth*2,grade);
    const run=plungeImpact(wet,depth,grade);
    const {force,power,pressure,normalSpeed:v,sprayPower,wallPower,remainder}=impact;
    check(abs(force-RHO*BASE_Q*v)<1e-6&&abs(pressure-.5*RHO*v*v)<1e-6&&
      abs(power-.5*force*v)<1e-6&&sprayPower>0&&wallPower>0&&remainder>=0&&
      abs(power-sprayPower-wallPower-remainder)<1e-6&&run.force>force&&deep.ejectSpeed<impact.ejectSpeed,
      (lip.drop-hit.y).toFixed(2)+' m · '+hit.duration.toFixed(3)+' s · '+hit.speed.toFixed(2)+' m/s · '+
      (force/1000).toFixed(1)+' kN · '+(power/1e6).toFixed(3)+' MW · 强降雨 '+(run.force/1000).toFixed(1)+' kN');
  }
});
test('十二组水花离潭到顶点、重入水面与水珠积分一致',check=>{
  let error=0,highest=0,latest=0;
  for(const lip of [...flights,villageLip()]){
    const local=lip===villageLip(),grade=lip.grade||0;
    const hit=parcel(lip,1,1.15,6,-5,local?villageSheet:mountainSheet);
    const impact=plungeImpact(hit,local?falls.poolDepth:mountainPoolDepth,grade);
    for(let i=0;i<sprayBands;i++){
      const b=ejection(impact,i),vx=b.radial,vz=-1.12,wind={x:2.5,y:-1.5};
      const drop={x:0,z:0,y:0,vx,vz,vy:b.lift,k:b.drag};
      const top=Math.log1p(b.lift*b.drag/G)/b.drag;
      const a=arcAt(b,top,vx,vz,wind.x,wind.y,grade);
      error=max(error,abs(a.y+grade*a.x-b.apex));
      highest=max(highest,b.apex);latest=max(latest,b.life);
      for(let j=1;j<=48;j++){
        moveDrop(drop,b.life/48,wind);
        const p=arcAt(b,b.life*j/48,vx,vz,wind.x,wind.y,grade);
        error=max(error,abs(p.y+grade*p.x-drop.y),abs(p.x-drop.x),abs(p.z-drop.z),drop.y-b.apex);
      }
      error=max(error,abs(drop.y));
    }
  }
  check(error<1e-8&&highest>0&&arcTime(0,2)===0&&abs(arcTime(5,0)-10/G)<1e-9,
    '60 条轨迹 · 最大差 '+error.toExponential(2)+' m · 最高 '+highest.toFixed(2)+' m · 最久 '+latest.toFixed(2)+' s');
});
test('高山溪流接主瀑山泉，水位、两岸切线及流速连续',check=>{
  const a=highSection(joinX),b=channelAt(springStart,true);
  const seam=max(...['y','z','w','width','area','depth','speed','tx','tz'].map(k=>abs(a[k]-b[k])));
  const h=.0005;
  const derivative=(f,dx,k)=>(-3*f(joinX)[k]+4*f(joinX+dx)[k]-f(joinX+2*dx)[k])/(2*dx);
  const slope=max(...['y','z','w'].map(k=>abs(derivative(highWater,-h,k)-derivative(spring,h,k))));
  check(joinX===springStart&&seam<1e-9&&slope<1e-6,'断面差 '+seam.toExponential(2)+'，切线差 '+slope.toExponential(2));
});
test('山泉五段河道顺坡流动，开口流量与瀑唇初速相符',check=>{
  let residual=0,count=0,valid=true;
  for(const {start,end,dist} of channelSteps){
    let last=Infinity;
    for(let i=0;i<=140;i++){
      const q=highSection(i===140?end.x:start.x+dist*i/140);
      valid&&=q.y<=last+1e-10&&q.speed>0&&q.depth>0&&q.tx>0;
      last=q.y;
      residual=max(residual,abs(q.area*q.speed-BASE_Q),abs(hypot(q.tx,q.tz)-1));
      count++;
      if(i===140&&end.drop)residual=max(residual,abs(q.speed-end.vx),abs(q.width-end.width),abs(q.speed*q.slope-end.down));
    }
  }
  check(valid&&residual<1e-9,count+' 断面，最大残差 '+residual.toExponential(2));
});
test('四叠水帘自由落体、流量守恒及落潭相位衔接',check=>{
  const strips=cascadeRows();
  let miss=abs(strips.at(-1).at(-1).travel),flux=0,energy=0;
  for(const [i,lip] of flights.entries()){
    const inlet=strips[i].at(-1),outlet=strips[i+1].find(q=>q.impactFoam===1);
    const end=jetPoint(lip,1);
    miss=max(miss,abs(outlet.travel-inlet.travel-lip.time),abs(end.x-outlet.x),
      abs(end.y-outlet.y),abs(end.z-outlet.z),abs(end.v-lip.impact));
    for(const factor of [1,1.13,1.31])for(let j=0;j<=24;j++){
      const q=jetPoint(lip,j/24,factor);
      energy=max(energy,abs(q.v**2-(lip.vx**2+lip.down**2)*factor**2-2*G*(lip.y-q.y)));
      flux=max(flux,abs(q.v*q.width*q.depth-BASE_Q*factor**2.5));
    }
  }
  check(flights.length===4&&miss<1e-8&&flux<1e-9&&energy<1e-8,
    '落差 '+flights.map(q=>q.drop).join(' / ')+' m，落点与时钟差 '+miss.toExponential(2)+'，流量差 '+flux.toExponential(2)+' m³/s');
});
test('五级落水与飞沫各自计时，降雨变速及重复渲染无跳帧',check=>{
  let error=0;
  for(const q of [...flights,cascadeAt()]){
    const ref=hypot(q.vx,q.vz||0,q.down);
    const clock=fallClock(q,32);
    let now=32,cycles=0,spray=0;
    for(let i=0;i<180;i++){
      const dt=i%2?.07:.023,factor=1+.31*sin(i*.047)**2;
      now+=dt;
      const u=parcel(q,1,factor);
      const impact=sqrt(ref*ref*factor**2+2*G*(q.drop-u.y));
      cycles+=dt/flightTime(q.drop-u.y,q.down*factor);
      spray+=dt*(q.impact||q.speed)/impact;
      clock.update(now,factor,u.time,u.speed);clock.update(now,factor,u.time,u.speed);
      const d=cycles-clock.flight.value;
      error=max(error,abs(d-Math.round(d)),abs(spray-clock.spray.value));
    }
  }
  check(error<1e-9,'计时最大差 '+error.toExponential(2));
});
test('暴雨与横风下，四道水幕均落入对应受水池',check=>{
  let minBank=Infinity,miss=0,count=0;
  for(const lip of flights)for(const rate of [1,1.16,peakFactor]){
    for(const x of [-windLimit,0,windLimit])for(const z of [-windLimit,windLimit]){
      const hit=jetPoint(lip,1,rate,x,z),pool=highWater(hit.x);
      minBank=min(minBank,pool.w-abs(hit.z-pool.z)-.5*hit.width);
      miss=max(miss,abs(pool.y-hit.y));
      count++;
    }
  }
  check(miss<1e-8&&minBank>.85,count+' 个落点，水位差 '+miss.toExponential(2)+' m，最小岸距 '+minBank.toFixed(2)+' m');
});
test('风浪相位无跳变，停风后逐步衰减',check=>{
  const b=waveBand(BANDS[0],151);
  b.advance(0,4.3,0);
  const before=b.sample(2,3,{y:0,dx:0,dz:0}).y;
  b.advance(0,0,5);
  const same=b.sample(2,3,{y:0,dx:0,dz:0}).y;
  const amp=()=>energy(b.terms.filter((v,i)=>i%4===2));
  const initial=amp();
  b.advance(.1,0,0);const ebb=amp();
  for(let i=0;i<140;i++)b.advance(.1,0,0);
  check(before===same&&ebb>0&&ebb<initial&&amp()<.0001*initial);
});
test('固定波频率与帧率无关',check=>{
  function sample(hz){
    const b=waveBand(BANDS[1],73);
    for(let i=0;i<hz*6;i++)b.advance(1/hz,2,1);
    return b.sample(175,84,{y:0,dx:0,dz:0});
  }
  const a=sample(30),b=sample(144);
  check(abs(a.y-b.y)<1e-6&&abs(a.dx-b.dx)<1e-6);
});
test('交错网格 CFL 稳定条件',check=>{
  const courant=sqrt(2*G/WAKE_K)*STEP/DX;
  check(courant<1,courant.toFixed(4)+' < 1');
});
test('无源静水保持平静',check=>{
  const q=disturbance(()=>.32);
  q.focus(0,0);q.tick(.11);
  check(energy(q.eta)===0&&!q.active);
});
test('脉冲不增加水量，闭边界守恒并衰减',check=>{
  const q=disturbance((x,z)=>.4+.13*sin(x+z),()=>false,false);
  q.focus(0,0);q.impulse(.04,-.02,.67,-.09,.46);
  const initial=energy(q.eta);
  let drift=abs(sum(q.eta));
  for(let i=0;i<45;i++){q.tick(.1);drift=max(drift,abs(sum(q.eta)))}
  check(drift*DX*DX<1e-6&&energy(q.eta)<initial*.01&&peak(q.foam)<.001,
    '体积差 '+(drift*DX*DX).toExponential(3)+' m³，残余波高平方和 '+(energy(q.eta)/initial).toExponential(2));
});
test('岸线和木桩不漏水',check=>{
  const q=disturbance((x,z)=>z>=.7?0:3,(x,z)=>abs(x)<.1,false);
  q.focus(0,0);q.impulse(-.18,.56,.84,-.12);
  for(let i=0;i<20;i++)q.tick(.1);
  let leakage=0;
  for(let j=0;j<WAKE_SIDE;j++)for(let i=0;i<WAKE_SIDE;i++){
    if(i>=WAKE_SIDE/2||j>=WAKE_SIDE/2+5)leakage+=abs(q.eta[i+j*WAKE_SIDE]);
  }
  check(!leakage&&abs(sum(q.eta))<1e-6,'干区波高 '+leakage);
});
test('波包随水深变速',check=>{
  function radius(depth){
    const q=disturbance(()=>depth);
    q.focus(0,0);q.impulse(0,0,.97,-.067);
    for(let i=0;i<13;i++)q.tick(.1);
    let weight=0,dist=0;
    for(let i=0;i<q.eta.length;i++){
      const h=q.eta[i]**2;
      const r=hypot(i%WAKE_SIDE-WAKE_SIDE/2,Math.floor(i/WAKE_SIDE)-WAKE_SIDE/2);
      dist+=r*DX*h;weight+=h;
    }
    return dist/weight;
  }
  const shallow=radius(.085),deep=radius(18);
  check(deep>1.6*shallow&&deep<3.4&&shallow>.67,shallow.toFixed(3)+' / '+deep.toFixed(3)+' m');
});
test('移动网格保持旧波纹的世界坐标，瞬移清空',check=>{
  const q=disturbance(()=>3);
  q.focus(0,0);q.impulse(-.54,.23,1.21,-.06,.83);q.tick(.105);
  const at=()=>q.sample(-.54,.23,{y:0,dx:0,dz:0}).y;
  const before=at();let err=0;
  for(const [x,z] of [[1.5,.3],[-.73,1.8],[-1.93,-1.4],[.7,-.8]]){
    q.focus(x,z);err=max(err,abs(before-at()));
  }
  q.focus(-70,500);
  check(abs(before)>.001&&err<1e-8&&!q.active&&peak(q.eta)===0,err.toExponential(2)+' m');
});
test('尾迹 30 及 120 帧模拟结果一致',check=>{
  const run=hz=>{
    const q=disturbance(()=>.84);
    q.focus(0,0);q.impulse(.48,.63,.91,.084);
    for(let f=0;f<hz;f++)q.tick(1/hz);
    return q.eta;
  };
  const a=run(30),b=run(120);
  check(a.every((v,i)=>v===b[i])&&peak(a)>.0001);
});
test('移动源在不同帧率下沿相同轨迹施力',check=>{
  function run(hz){
    const q=disturbance(()=>3);
    q.focus(0,0);
    for(let i=0;i<hz;i++)q.tick(1/hz,(f,h,impulse)=>{
      const t=(i+f)/hz;
      impulse((t-.5)*4,.3*cos(t*4),.622,-.017);
    });
    return q.eta;
  }
  const a=run(24),b=run(90);
  let diff=0;
  for(let i=0;i<a.length;i++)diff=max(diff,abs(a[i]-b[i]));
  check(diff<1e-7&&peak(a)>.002,'24 / 90 FPS，最大波高差 '+diff.toExponential(2)+' m');
});
test('无扰动后休眠清零',check=>{
  const q=disturbance(()=>2);
  q.focus(0,0);q.impulse(0,0,1,.07);
  for(let i=0;i<64;i++)q.tick(.125);
  check(!q.active&&peak(q.eta)===0);
});
test('坡面薄膜守恒、无负水深、顺坡流',check=>{
  const n=17,bed=normal(n,0),w=normal(n,0),r=normal(n,.05),roof=normal(n,0);
  const center=(n*n-1)/2;
  w[center]=2.77;
  for(let i=0;i<n*n;i++)bed[i]=.06*(n-i%n);
  const q=thinFilm(n,false);
  let drift=0;
  for(let i=0;i<15;i++){
    const k=q.step(w,bed,r,roof,7.27);
    drift=max(drift,abs(k.inGrid-k.outGrid));
  }
  check(drift<1e-9&&w.every(h=>h>=0)&&w[center-1]===0&&w[center+1]>.045&&w[center]>.046,
    '最大体积差 '+drift.toExponential(2)+' L');
});
test('开放边界仅扣实际出流，屋檐水转移',check=>{
  const n=7,w=normal(n,0),roof=normal(n,0),base=normal(n,0),tile=normal(n,0);
  w[0]=3;w[17]=1;roof[17]=1;base[17]=1;
  const budget=thinFilm(n).step(w,base,tile,roof,10);
  check(budget.edge>0&&budget.eaves>0&&abs(budget.inGrid-budget.outGrid-budget.edge)<1e-9);
});
test('等水面高程无虚假流动',check=>{
  const n=9,w=normal(n,0),bed=normal(n,0),r=normal(n,0);
  for(let i=0;i<w.length;i++){w[i]=1+i%3;bed[i]=.005-.001*w[i]}
  const q=thinFilm(n,false),prev=w.slice();
  for(let j=0;j<10;j++)q.step(w,bed,r,r,10);
  check(w.every((v,i)=>abs(prev[i]-v)<1e-10));
});
test('村庄雨水收支，蒸发和下渗单独计量',check=>{
  const c=createClimate();
  c.initialize(()=>0);
  let error=0,depth=0,roof=0,rain=0,loss=0,out=0;
  c.state.rainRate=18;c.state.rain=1;
  for(let i=0;i<48;i++){
    if(i===37)c.state.rainRate=c.state.rain=0;
    c.field.update(1/12);
    const l=c.field.balance;
    error=max(error,abs(depth+l.rain-l.sinks-l.openEdge-l.stored));
    roof+=l.roof;rain+=l.rain;loss+=l.sinks;out+=l.openEdge;depth=l.stored;
  }
  check(rain>0&&loss>0&&roof>0&&depth>0&&error<.001&&abs(rain-loss-depth-out)<.006,
    '单步最大差 '+error.toExponential(3)+' L，屋檐出流 '+roof.toFixed(2)+' L');
  c.reset();
  report('清空天气后无残留积水',c.state.wet===0&&c.field.balance.stored===0);
});

test('水珠在重力、风阻下的轨迹与帧率无关',check=>{
  const drop=()=>({x:0,y:.03,z:0,vx:1.5,vy:2.17,vz:0,k:.71});
  const a=drop(),b=drop(),air={x:0,y:1.2};
  moveDrop(a,.5,air);
  for(let j=0;j<60;j++)moveDrop(b,1/120,air);
  const error=hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  check(error<1e-10&&a.z>0&&a.y<0&&a.vy<0,'两种步长的落点差 '+error.toExponential(2)+' m');
});
test('平流移动波纹，静止岸界保持原位',check=>{
  const q=disturbance(()=>7),r=disturbance(x=>x<1?7:0);
  for(const grid of [q,r]){
    grid.focus(0,0);grid.impulse(0,0,.81,-.069);grid.tick(.06);
  }
  const at=(q,x,z)=>q.sample(x,z,{y:0,dx:0,dz:0}).y;
  const a=at(q,0,0),b=at(r,0,0);
  q.drift(.9,-1.7);r.drift(.9,-1.7);
  check(abs(a-at(q,.9,-1.7))<1e-10&&abs(b-at(r,0,0))<1e-10&&abs(a)>.001);
});
test('实际 WebGL 波高与浮漂采样同步',check=>{
  const renderer=new T.WebGLRenderer({antialias:false});
  const gl=renderer.getContext();
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.04,700);
  const air={uVelocity:{value:new T.Vector2(2.2,1.4)},uRain:{value:0},uWet:{value:0}};
  cam.position.set(lake.x,lake.y-.6,lake.z);scene.userData.submerged=true;
  const count=72,points=[];
  for(let i=0;i<count;i++){
    const scale=.16+.051*i;
    const x=lake.x+cos(i)*scale,z=lake.z+sin(i)*scale;
    points.push(x,(1-lakeRadius(x,z))*139,z);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  const material=new T.ShaderMaterial({
    uniforms:hydroUniforms,depthTest:false,depthWrite:false,
    vertexShader:`${sampleGLSL}
      varying vec3 field;
      void main(){
        field=waveField(position.xz,position.y).xyz;
        gl_Position=vec4((float(gl_VertexID)+.5)*2./${count}.-1.,0.,0.,1.);
        gl_PointSize=1.;
      }`,
    fragmentShader:`varying vec3 field;
      void main(){
        float h=clamp(.5+2.*field.x,0.,1.)*65535.;
        gl_FragColor=vec4(floor(h/256.)/255.,mod(h,256.)/255.,.5+field.y,.5+field.z);
      }`
  });
  const dots=new T.Points(geo,material);
  dots.frustumCulled=false;scene.add(dots);
  const rt=new T.WebGLRenderTarget(count,1,{depthBuffer:false});
  const pixels=new Uint8Array(count*4),last=[];
  let err=0,rms=0,slope=0,animated=0;
  for(let frame=0;frame<5;frame++){
    if(frame===1)waterImpact(lake.x,lake.z,.94,-.072,.5);
    advanceWater(1/12,air,cam);
    prepareWater(renderer,cam,scene);
    renderer.setRenderTarget(rt);
    renderer.render(scene,cam);renderer.readRenderTargetPixels(rt,0,0,count,1,pixels);
    renderer.setRenderTarget(null);
    for(let i=0;i<count;i++){
      const p=waveAt(points[3*i],points[3*i+2],{});
      const h=((pixels[4*i]*256+pixels[4*i+1])/65535-.5)/2;
      const e=abs(p.y-h);rms+=e*e;err=max(err,e);
      slope=max(slope,abs(pixels[4*i+2]/255-.5-p.dx),abs(pixels[4*i+3]/255-.5-p.dz));
      if(frame&&abs(last[i]-h)>.0005)animated++;
      last[i]=h;
    }
  }
  // Reuse the same tiny context and 72-pixel target. Compare the real
  // curtain shader against the CPU model used by the orbital map.
  const profile={value:new T.Vector4()};
  const curtain=new T.ShaderMaterial({
    uniforms:{sheetProfile:profile},depthTest:false,depthWrite:false,
    vertexShader:`${sheetGLSL}
      varying float spread;
      void main(){
        spread=sheetScale(float(gl_VertexID)/${count-1}.);
        gl_Position=vec4((float(gl_VertexID)+.5)*2./${count}.-1.,0.,0.,1.);
        gl_PointSize=1.;
      }`,
    fragmentShader:`varying float spread;
      void main(){
        float k=floor(spread*32767.+.5);
        gl_FragColor=vec4(floor(k/256.)/255.,mod(k,256.)/255.,0.,1.);
      }`
  });
  dots.material=curtain;
  let widthError=0;
  for(const shape of [mountainSheet,villageSheet]){
    profile.value.set(...shape);
    renderer.setRenderTarget(rt);renderer.render(scene,cam);
    renderer.readRenderTargetPixels(rt,0,0,count,1,pixels);
    renderer.setRenderTarget(null);
    for(let i=0;i<count;i++){
      const measured=(pixels[i*4]*256+pixels[i*4+1])/32767;
      const f=i/(count-1);
      const expected=shape===mountainSheet?jetPoint(flights[0],f).width/flights[0].width:1+.34*f;
      widthError=max(widthError,abs(measured-expected));
    }
  }
  curtain.dispose();
  const band=ejection(plungeImpact(parcel(flights[0]),mountainPoolDepth),5);
  const ballistic=new T.ShaderMaterial({
    uniforms:{details:{value:new T.Vector3(band.lift,band.drag,band.life)}},depthTest:false,depthWrite:false,
    vertexShader:`${sprayGLSL}
      uniform vec3 details;
      varying vec2 offsetXY;
      void main(){
        float t=details.z*float(gl_VertexID)/${count-1}.;
        offsetXY=sprayArc(t,details.y,details.x,vec2(3.,-2.),vec2(1.,1.),.015).xy;
        gl_Position=vec4((float(gl_VertexID)+.5)*2./${count}.-1.,0.,0.,1.);
        gl_PointSize=1.;
      }`,
    fragmentShader:`varying vec2 offsetXY;
      void main(){
        vec2 code=floor((offsetXY/32.+.5)*65535.+.5);
        gl_FragColor=vec4(floor(code.x/256.),mod(code.x,256.),floor(code.y/256.),mod(code.y,256.))/255.;
      }`,
  });
  dots.material=ballistic;
  renderer.setRenderTarget(rt);renderer.render(scene,cam);
  renderer.readRenderTargetPixels(rt,0,0,count,1,pixels);
  renderer.setRenderTarget(null);
  let delta=0;
  for(let i=0;i<count;i++){
    const k=i*4,point=arcAt(band,band.life*i/(count-1),3,-2,1,1,.015);
    const at=j=>32*((pixels[k+j]*256+pixels[k+j+1])/65535-.5);
    delta=max(delta,abs(at(0)-point.x),abs(at(2)-point.y));
  }
  ballistic.dispose();
  check(delta<.001,'WebGL 与 CPU 飞沫轨迹 '+count+' 点，最大差 '+(delta*1000).toFixed(3)+' mm');
  const code=gl.getError();
  rt.dispose();material.dispose();geo.dispose();renderer.dispose();
  check(err<.003&&slope<.069&&code===0,
    '360 点，最大差 '+(err*1000).toFixed(3)+' mm，RMS '+(sqrt(rms/360)*1000).toFixed(3)+' mm，最大坡差 '+slope.toFixed(5)+'，GL '+code);
  report('GPU 水面随时间更新',animated>count*2,animated+' / '+count*4+' 点位变化超过 0.5 mm');
  report('高空与近景 WebGL 水帘横向收束及展宽一致',
    widthError<.00004&&code===0&&sheetScale(.31)<1&&sheetScale(1)>1,
    2*count+' 个采样，宽度比例差 '+widthError.toExponential(2));
});
test('入潭水跃上下游比力相等，急流转为缓流',check=>{
  const q=BASE_Q/toe.width,h1=toe.depth,h2=toe.conjugate;
  const force=h=>h*h*.5+q*q/(G*h),fr=h=>q/(h*sqrt(G*h));
  check(abs(force(h1)-force(h2))<1e-9&&fr(h1)>1&&fr(h2)<1,
    'Fr '+fr(h1).toFixed(3)+' → '+fr(h2).toFixed(3)+'，水深 '+h1.toFixed(3)+' → '+h2.toFixed(3)+' m');
});
test('射流展开和边缘涡旋保持深度积分通量',check=>{
  const v={};
  let residual=0,divergence=0;
  for(const scale of [1,1.29])for(const t of [0,2.18,12.37])for(const s of [.01,1,4,9,21,47]){
    const half=outlet.half+outlet.flare*s;
    let sum=0;
    const faces=1024;
    for(let j=0;j<faces;j++){
      jetAt(s,half*((j+.5)/faces*2-1),t,scale,v);
      sum+=v.u*v.height*2*half/faces;
    }
    residual=max(residual,abs(sum-BASE_Q*scale**2.5));
    const flux=(s,n,k)=>{jetAt(s,n,t,scale,v);return v[k]*v.height};
    const d=.00001;
    for(const f of [-.86,-.42,0,.29,.84]){
      const n=f*half;
      const div=flux(s+d,n,'u')-flux(s-d,n,'u')+flux(s,n+d,'v')-flux(s,n-d,'v');
      divergence=max(divergence,abs(div/(2*d)));
    }
  }
  check(residual<1e-5&&divergence<1e-6,'流量差 '+residual.toExponential(2)+' m³/s，散度 '+divergence.toExponential(2)+' m/s');
});
test('入潭口射流向潭心减速并随深度衰减',check=>{
  const x=inlet.x-mouth.x,z=inlet.z-mouth.z,len=hypot(x,z);
  const speedAt=(s,d)=>{
    const v=currentAt(mouth.x+s*x/len,mouth.z+s*z/len,d,{});
    return (v.x*x+v.z*z)/len;
  };
  const initial=speedAt(0,0),next=speedAt(23,0),deep=speedAt(0,14);
  check(initial>next&&next>0&&abs(deep)<.0001,[initial,next,deep].map(n=>n.toFixed(4)).join(' / ')+' m/s');
});
test('降雨汇流滞后，停雨后流量慢慢降低',check=>{
  const a={uVelocity:{value:new T.Vector2()},uRain:{value:1},uWet:{value:1}};
  const u=hydroUniforms.riverSpeed;
  const idle=u.value;advanceWater(.1,a);const onset=u.value;
  for(let i=0;i<100;i++)advanceWater(.1,a);
  const peak=u.value;a.uRain.value=a.uWet.value=0;
  for(let i=0;i<120;i++)advanceWater(.1,a);
  check(idle<onset&&onset<idle+.01&&peak>onset&&peak>u.value&&u.value>idle);
});
pre.textContent+='合计通过 '+ok+'，失败 '+bad;
document.title='水流测试 '+ok+' 通过 '+bad+' 失败';

