// Engine and friction effects only, using the existing action volume bus.
function motor({ctx,action}){
  const master=ctx.createGain();master.gain.value=.36;master.connect(action);
  const oscillators=[],gains=[];
  const mix=ctx.createBiquadFilter();mix.type='lowpass';mix.frequency.value=660;mix.connect(master);
  for(const type of ['triangle','sawtooth','triangle']){
    const o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type;g.gain.value=0;o.connect(g).connect(mix);
    oscillators.push(o);gains.push(g);o.start();
  }
  const noise=ctx.createBufferSource(),rubber=ctx.createBiquadFilter(),volume=ctx.createGain();
  const buffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate),d=buffer.getChannelData(0);
  for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  rubber.type='bandpass';rubber.Q.value=4.55;volume.gain.value=0;
  noise.buffer=buffer;noise.loop=true;noise.connect(rubber).connect(volume).connect(master);noise.start();
  const tune=(param,v)=>param.setTargetAtTime(v,ctx.currentTime,.044);
  function update(r){
    const f=r.rpm/60,load=r.throttle,rotary=r.car.id==='FD3S';
    tune(mix.frequency,405+load*744+f*3);
    tune(oscillators[0].frequency,f);tune(oscillators[1].frequency,f*(r.car.id==='BNR32'?3:2));
    tune(oscillators[2].frequency,f*(rotary?5:4)*1.005);
    tune(gains[0].gain,.085+.13*load);tune(gains[1].gain,.055+load*.095);
    tune(gains[2].gain,load*(rotary?.083:.042));
    tune(volume.gain,r.hit>.445?.39:r.skid?.28:r.speed*.00146);
    tune(rubber.frequency,r.hit>.445?211:r.skid?1110+r.speed*16:540);
  }
  return {update,dispose(){
    master.disconnect();oscillators.forEach(o=>o.stop());noise.stop();
  }};
}
export function engine(audio){
  let synth;
  function stop(){synth?.dispose();synth=null}
  return {stop,update(run){
    const bus=audio.getActionBus();
    if(!bus||audio.silent){stop();return}
    synth??=motor(bus);
    synth.update(run);
  }};
}
