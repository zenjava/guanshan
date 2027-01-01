import {clamp} from '../../../engine/core/scalars.js';

// All sources share the page's device, compressor and volume controls. Only
// this effect's small noise buffer and stereo impulse are generated on demand.
export function createStormSound({ctx, action, environment, sample}) {
  const rate = ctx.sampleRate, voices = new Set(), beds = [];
  let seed = 3117, lastHit = -1, lastRoll = -10;
  const random = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296;
  const white = ctx.createBuffer(1,3*rate,rate);
  const data = white.getChannelData(0);
  for (let i=0;i<data.length;i++) data[i] = 2*random()-1;
  const impulse = ctx.createBuffer(2,Math.round(2.08*rate),rate);
  for (let c=0;c<2;c++) {
    const a=impulse.getChannelData(c);
    for (let i=Math.ceil(.041*rate);i<a.length;i++) {
      const t=i/rate;
      const level=.06+.31*Math.sin(t*29.57+c*.57)**4+.46*Math.cos(t*19.74-c)**6;
      a[i]=(2*random()-1)*Math.exp(-2.09*t)*level;
    }
  }

  let tails;
  function startTail() {
    tails=ctx.createConvolver();
    tails.buffer=impulse;
    tails.connect(environment);
  }
  // Independent venues have no village drizzle. Use the same decoded,
  // seam-crossfaded buffers there and release both loops when leaving.
  function rain(on) {
    if (on===!!beds.length) return;
    const now=ctx.currentTime;
    if (!on) {
      for (const {src,gain} of beds.splice(0)) {
        gain.setTargetAtTime(0,now,.035);
        src.stop(now+.2);
      }
      return;
    }
    for (const [key,speed,level,cut,pan] of [['rain',1.03,8.34,9600,.16],['wind',.935,6.42,1670,-.31]]) {
      const src=ctx.createBufferSource(),env=ctx.createGain(),filter=ctx.createBiquadFilter(),stereo=ctx.createStereoPanner();
      src.buffer=sample(key).buffer;
      src.loop=true;
      src.playbackRate.value=speed;
      filter.frequency.value=cut;
      filter.Q.value=.32;
      stereo.pan.value=pan;
      env.gain.value=0;
      env.gain.setTargetAtTime(level,now,.12);
      src.connect(filter).connect(stereo).connect(env).connect(environment);
      src.onended=()=>env.disconnect();
      src.start(now,.31);
      beds.push({src,gain:env.gain});
    }
  }
  function add(buffer,t,len,speed,level,pan,attack,sustain,cut,end,bus,offset,echo) {
    const dt=Math.min(len,(buffer.duration-offset)/speed);
    if (voices.size>=28 || dt<.005 || level<=.0001) return;
    const src=ctx.createBufferSource(),env=ctx.createGain(),filter=ctx.createBiquadFilter();
    const stereo=ctx.createStereoPanner(),send=ctx.createGain();
    src.buffer=buffer;
    src.playbackRate.value=speed;
    stereo.pan.value=clamp(pan,-.92,.92);
    filter.type=end ? 'bandpass' : 'lowpass';
    filter.frequency.setValueAtTime(cut,t);
    filter.Q.value=.61;
    if (end) filter.frequency.exponentialRampToValueAtTime(end,t+dt);
    env.gain.setValueAtTime(.000001,t);
    env.gain.exponentialRampToValueAtTime(level,t+Math.min(attack,dt*.42));
    env.gain.linearRampToValueAtTime(.79*level,t+dt*clamp(sustain,attack/dt,.92));
    env.gain.exponentialRampToValueAtTime(.00001,t+dt);
    src.connect(filter).connect(env).connect(stereo).connect(bus);
    if (echo) {
      if (!tails) startTail();
      send.gain.value=echo;
      stereo.connect(send).connect(tails);
    }
    src.onended=()=>{
      for (const node of [src,filter,env,stereo,send]) node.disconnect();
      voices.delete(src);
    };
    voices.add(src);
    src.start(t,offset);
    src.stop(t+dt+.011);
  }
  function strike({thor,distance,pan,delay}, elapsed=0) {
    const now=ctx.currentTime;
    const roll=thor!=='hit';
    // Damage can have three simultaneous targets. Play one spatial transient
    // per wave and let the longer low-frequency rolls keep their own cadence.
    if (roll ? now-lastRoll<.69 : now-lastHit<.095 || now-lastRoll<.077) return;
    if (roll) lastRoll=now;
    else lastHit=now;
    const t=now+Math.max(0,delay-elapsed);
    const weight=roll ? 1 : .56;
    const hf=.94*weight/(1+distance*.024),lf=weight/(1+distance*.009);
    const bus=thor==='cloud' ? environment : action;
    function band(at,duration,volume,bearing,start,end,attack=.001,hold=.12) {
      add(white,t+at,duration,1,volume,bearing,attack,hold,start,end,bus,.39*random(),bus===environment?.35:0);
    }
    if (roll) {
      const tailBus=thor==='slam' ? action : environment;
      add(sample('thunder').buffer,t,7.34,.8+.18*random(),1.65*lf,.576*pan,.002,.47,
        9300/(1+.024*distance),0,tailBus,.085,tailBus===environment?.23:0);
      band(0,.18,.67*hf,pan,3672,804);
      band(.018,.57,2.47*lf,.72*pan,231,64,.013,.093);
      band(.064,.93,1.54*lf,.5*pan,137,53,.043,.17);
      band(.218,1.63,1.44*lf,-pan*.35,98,49,.094,.16);
      band(.536,2.24,1.26*lf,random()<.5?-.46:.46,82,47,.19,.19);
      for (let j=0;j<4;j++) band(random()*.13,.035+.039*random(),.34*hf,pan+.092*random(),5620,1860,.00072,.13);
    } else {
      const boost=.68+.47*random();
      band(0,.059+.061*random(),.19*hf*boost,pan,2982+random()*2800,1220,.0008,.067);
      band(.008,.19+.36*random(),.93*lf*boost,pan*.85,226+random()*129,78,.007,.053);
      if (random()>.43) band(.031,.472+random()*.57,.65*lf,pan*.56,117,51,.041,.12);
    }
    return t;
  }
  function clear() {
    rain(false);
    for (const src of voices) src.stop();
    voices.clear();
    tails?.disconnect();
    tails=null;
    lastHit=lastRoll=-10;
  }
  return {strike,rain,clear,get voices(){return voices.size;},get raining(){return !!beds.length;}};
}
