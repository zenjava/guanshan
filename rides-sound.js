// Local vehicle effects share the world's action volume and its AudioContext.
// The loop lengths are integral combustion / track cycles. Wrap the tails
// across the boundary so speed changes do not introduce clicks.
const {abs,exp,min,max,sin,PI}=Math;
const limit=v=>max(0,min(1,v));
const rate=22050;
const motors={
  motorcycle:{idle:1200,pulses:20,body:93,irregular:.17,peak:4.25},
  car:{idle:840,pulses:42,body:117,irregular:.024,peak:5.35},
  tank:{idle:540,pulses:36,body:67,irregular:.047,peak:2.7},
};

function sample(ctx,kind){
  let seed=18471;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/2147483648)-1;
  const hoof=kind==='hoof',track=kind==='track',air=kind==='air';
  const n=hoof?4400:air?rate*2:rate;
  const buffer=ctx.createBuffer(1,n,rate),a=buffer.getChannelData(0);
  if(air){
    // Mix turbulent low frequencies with tyre hiss. The low pass after
    // playback follows wetness or relative airspeed.
    let brown=0;
    for(let i=0;i<n;i++){
      const r=noise();
      brown+=.076*(r-brown);
      a[i]=brown*1.85+.32*r;
    }
  }else{
    const motor=motors[kind],pulses=hoof?2:track?31:motor.pulses;
    const length=hoof?3910:track?923:1600;
    for(let j=0;j<pulses;j++){
      const jitter=track?.074:motor?.irregular??0;
      const start=hoof?j*359:Math.round(n*(j+1+(j%2?jitter:0)+noise()*.012)/pulses);
      const gain=hoof?(j?.47:1):.79+.1*noise()+.105*(j%2);
      const f=(hoof?(j?211:112):track?318:motor.body)*(1+.06*noise())*PI*2;
      for(let k=0;k<length;k++){
        const t=k/rate,phase=f*t;
        const value=hoof?
          (sin(phase*(1.38-1.45*t))+.29*sin(2.7*phase))*exp(-37*t)+noise()*1.51*exp(-133*t):
          track?
          (.37*sin(phase)+.18*sin(3.43*phase)+noise())*exp(-106*t):
          (.83*sin(phase)+.34*sin(phase*2.41)+noise()*.58)*exp(-71*t);
        a[(start+k)%n]+=gain*min(1,k*.06)*value;
      }
    }
  }
  let peak=.001,sum=0;
  for(let i=0;i<n;i++){peak=max(peak,abs(a[i]));sum+=a[i]}
  for(let i=0;i<n;i++)a[i]=(a[i]-sum/n)*.88/peak;
  return buffer;
}

function channel({ctx,action},id,buffers){
  const sources=new Set(),master=ctx.createGain();
  const motor=motors[id],tank=id==='tank',dragon=id==='dragon';
  let retired=false,gear=1,rpm=0,hits=0;
  master.connect(action);
  function play(kind,level,step,cut,pan=0){
    if(!buffers.has(kind))buffers.set(kind,sample(ctx,kind));
    const node=ctx.createBufferSource(),gain=ctx.createGain(),filter=ctx.createBiquadFilter();
    node.buffer=buffers.get(kind);
    node.loop=kind!=='hoof';
    node.playbackRate.value=step;
    filter.frequency.value=cut;
    filter.Q.value=.49;
    gain.gain.value=level;
    node.connect(filter).connect(gain);
    const side=pan&&ctx.createStereoPanner?.();
    if(side){
      side.pan.value=pan;
      gain.connect(side).connect(master);
    }else gain.connect(master);
    sources.add(node);
    node.onended=()=>{
      sources.delete(node);
      node.disconnect();filter.disconnect();gain.disconnect();
      if(side)side.disconnect();
      if(!sources.size&&retired)master.disconnect();
    };
    node.start();
    return {gain:gain.gain,rate:node.playbackRate,cut:filter.frequency,
      level,step,frequency:cut};
  }
  const engine=motor&&play(id,0,1,900);
  const turbine=id==='jet'&&play('air',0,1,900);
  const roll=play('air',0,1,900);
  const metal=tank&&play('track',0,1,900);
  function tune(loop,volume,speed,cut,t){
    // One exponential ramp continues until its target changes. Re-sending
    // that same target at cruise speed just fills the audio event queue.
    if(volume!==loop.level){loop.gain.setTargetAtTime(volume,t,.052);loop.level=volume}
    if(speed!==loop.step){loop.rate.setTargetAtTime(speed,t,.085);loop.step=speed}
    if(cut!==loop.frequency){loop.cut.setTargetAtTime(cut,t,.065);loop.frequency=cut}
  }
  function gait(s,v,soil){
    if(!s.footfalls)return;
    for(let i=0;i<4;i++){
      if(s.footfalls[i]<0||sources.size>10)continue;
      const r=sin(++hits*14.172);
      const amp=(.116+v*.109)*(soil?.86:1)*(dragon?.85:1);
      const cut=(soil?1370:s.surface==='stone'?5020:3620)*(1-.46*s.wet);
      play('hoof',amp,(dragon?.63:1)+r*.045+(i<2?.057:0),cut,i%2?.22:-.22);
    }
  }
  function update(spec,s){
    const now=ctx.currentTime,soil=s.surface==='earth',wet=s.wet;
    const speed=abs(s.speed),v=limit(speed/spec.top);
    const pivot=tank?abs(s.steer)*1.43:0;
    const travel=limit((speed+pivot)/spec.top);
    if(motor){
      // Separate up/down thresholds suppress shift hunting on changing grades.
      if(gear<5&&v>.22*gear)gear++;
      if(gear>1&&v<.22*(gear-1)-.046)gear--;
      const load=limit(abs(s.throttle)*.62+max(0,s.accel*Math.sign(s.speed)/spec.power)*.4
        +max(0,s.grade*Math.sign(s.speed))*.51+pivot*.38);
      const revs=limit(travel/(.266+.189*(gear-1)));
      const ratio=1+revs*(motor.peak-1)+load*.27+.016*sin(23*s.time);
      rpm=Math.round(motor.idle*ratio);
      tune(engine,.089+load*.106+v*.033,ratio,545+1370*load+920*v,now);
      if(metal)tune(metal,.129*limit(6*travel)*Number(s.grounded),.29+travel*2.88,2070+1570*v,now);
    }else if(s.grounded)gait(s,v,soil);
    if(turbine){
      const thrust=limit(v*.74+abs(s.throttle)*.27+abs(s.climb)*.009+(s.boost?.23:0));
      tune(turbine,.104+.32*thrust,.48+thrust*1.54,600+thrust*2350,now);
      tune(roll,.039+.124*v,.23+v*.84,230+v*1470,now);
    }else if(dragon&&s.flying){
      const wind=limit(Math.hypot(speed,s.climb)/98);
      tune(roll,.03+wind*.146,.45+.76*wind,420+2090*wind,now);
    }else{
      const ground=s.grounded?Math.sqrt(travel):0;
      const volume=ground*((soil?.098:.059)+wet*.109)*(motor?1:.42);
      tune(roll,volume,.46+travel*1.13,(soil?1020:1580)+wet*3120+travel*1150,now);
    }
  }
  function stop(immediate){
    retired=true;
    const t=ctx.currentTime;
    const hard=immediate||ctx.state!=='running';
    if(hard)master.disconnect();
    else master.gain.setTargetAtTime(0,t,.009);
    for(const n of sources)n.stop(t+(hard?0:.049));
  }
  return {id,ctx,update,stop,get status(){return {id,rpm,gear:motor?gear:null,hits,voices:sources.size}}};
}

export function rideSound(world){
  let voice,context,blurred=false;
  const buffers=new Map();
  const effects=new Set();
  function shot(kind,phase){
    const bus=!blurred&&!document.hidden&&world?.getActionBus?.();
    if(!bus)return;
    const {ctx,action}=bus,qi=kind==='qi',blast=phase==='impact',tank=kind==='tank';
    const time=ctx.currentTime,duration=blast?.74:qi?.53:tank?.81:.94;
    if(context!==ctx){context=ctx;buffers.clear()}
    if(!buffers.has('air'))buffers.set('air',sample(ctx,'air'));
    const noise=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    const bass=ctx.createOscillator(),body=ctx.createGain(),level=ctx.createGain();
    noise.buffer=buffers.get('air');
    noise.playbackRate.value=blast?.62:tank?.91:1.33;
    filter.type=qi&&!blast?'bandpass':'lowpass';
    filter.frequency.setValueAtTime(qi&&!blast?370:blast?1620:tank?3200:530,time);
    filter.frequency.exponentialRampToValueAtTime(qi&&!blast?4200:tank?350:blast?160:2150,time+duration*.62);
    bass.frequency.setValueAtTime(blast?106:qi?132:tank?155:87,time);
    if(qi&&!blast)bass.frequency.exponentialRampToValueAtTime(482,time+.153);
    bass.frequency.exponentialRampToValueAtTime(qi&&!blast?78:38,time+duration*.65);
    body.gain.value=qi?.33:.49;
    const attack=blast?.012:tank?.005:qi?.13:.085;
    level.gain.setValueAtTime(.0001,time);
    level.gain.exponentialRampToValueAtTime(blast?.44:qi?.31:tank?.64:.35,time+attack);
    level.gain.exponentialRampToValueAtTime(.0001,time+duration);
    noise.connect(filter).connect(level);
    bass.connect(body).connect(level);level.connect(action);
    effects.add(level);
    noise.onended=()=>{effects.delete(level);level.disconnect();noise.disconnect();filter.disconnect();bass.disconnect();body.disconnect()};
    noise.start(time);bass.start(time);noise.stop(time+duration);bass.stop(time+duration);
  }
  function stop(immediate=false){
    for(const effect of effects)effect.disconnect();
    effects.clear();
    voice?.stop(immediate);
    voice=null;
  }
  function update(spec,s){
    const bus=!blurred&&!document.hidden&&world?.getActionBus?.();
    if(!bus){if(voice)stop(true);return}
    if(voice?.id!==s.id||voice?.ctx!==bus.ctx){
      stop();
      if(context!==bus.ctx){context=bus.ctx;buffers.clear()}
      voice=channel(bus,s.id,buffers);
    }
    voice.update(spec,s);
  }
  window.addEventListener('blur',()=>{blurred=true;stop(true)});
  window.addEventListener('focus',()=>{blurred=false});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true)});
  return {update,stop,shot,get status(){return voice?.status??null}};
}
