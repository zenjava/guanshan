// Original, non-looping effects. The village supplies the FX bus, limiter,
// camera-relative pan and mute controls. No timers or audio work per frame.
const clamp = (x, lo=0, hi=1) => Math.max(lo,Math.min(hi,x));
const tau = Math.PI*2;

export function fireworkSound(ctx,bus,camera) {
  const hz = Math.min(ctx.sampleRate,24000);
  const samples = new Map(), voices = new Set();
  // Keep the sound independent of the flight paths and pattern generator.
  let seed = 3465295;
  const noise = () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/2147483648)-1;
  const buffer = (seconds,channels=1) => ctx.createBuffer(channels,Math.ceil(seconds*hz),hz);
  const pole = cutoff => 1-Math.exp(-tau*cutoff/hz);

  // Difference of two low passes. Every spark can have its own attack,
  // bandwidth and decay, but even a whole shower only needs one source.
  function puff(data,at,low,high,level,attack,decay) {
    const a = pole(low), b = pole(high);
    const rise = Math.exp(-1/(attack*hz)), fall = Math.exp(-1/(decay*hz));
    const first = Math.round(at*hz), end = Math.min(data.length,first+Math.ceil(decay*hz*6));
    let slow=0, fast=0, onset=1;
    for (let i=first; i<end; i++) {
      const white = noise();
      slow += a*(white-slow);
      fast += b*(white-fast);
      data[i] += (fast-slow)*level*(1-onset);
      onset *= rise;
      level *= fall;
    }
  }

  function finish(sound) {
    // One scale for both channels preserves the position of individual taps.
    let peak = .001;
    for (let c=0; c<sound.numberOfChannels; c++) {
      const data = sound.getChannelData(c);
      for (let i=0; i<data.length; i++) peak = Math.max(peak,Math.abs(data[i]));
    }
    const scale = .91/peak;
    for (let c=0; c<sound.numberOfChannels; c++) {
      const data = sound.getChannelData(c);
      for (let i=0; i<data.length; i++) {
        data[i] *= scale*Math.min(1,i/(hz*.00025),(data.length-1-i)/(hz*.023));
      }
    }
    return sound;
  }

  function lift() {
    const sound = buffer(1.56), wave = sound.getChannelData(0);
    puff(wave,0,75,1190,2.8,.0008,.064);
    puff(wave,.004,39,235,4.6,.003,.085);
    puff(wave,.036,280,3380,.67,.043,.38);
    puff(wave,.16,1450,7800,.24,.159,.53);
    // A moving band of turbulent air follows the rocket. The pressure
    // fluctuates as the shell accelerates and the plume thins near the apex.
    let low=0, band=0, drift=0, f=0, level=0;
    const climb = 1020+noise()*175;
    for (let i=0; i<wave.length; i++) {
      if (i%32===0) {
        const t = i/wave.length;
        drift = .92*drift+noise()*14;
        f = 2*Math.sin(Math.PI*(510+climb*t*(2-t)+drift)/hz);
        level = .13*clamp((t-.04)*6)*clamp((.98-t)*2.1);
      }
      low += f*band;
      band += f*(noise()-low-.096*band);
      wave[i] += level*band;
    }
    return finish(sound);
  }

  function report() {
    const sound = buffer(.88), wave = sound.getChannelData(0);
    // Brittle leading crack, pressure front and a short rolling low end.
    puff(wave,0,750,9100,1.55,.00028,.019);
    puff(wave,.002,115,2110,3.24,.0006,.082);
    puff(wave,.007,38,306,6.7,.003,.149);
    puff(wave,.032,29,122,6.1,.015,.236);
    for (let i=0; i<6; i++) {
      puff(wave,.028+i*.018+.008*noise(),310,4600,.45+.2*noise(),.0006,.018);
    }
    return finish(sound);
  }

  function valley(dry) {
    const sound = buffer(2.53,2), front = dry.getChannelData(0);
    const left = sound.getChannelData(0), right = sound.getChannelData(1);
    // Unequal return paths across the valley. Each ridge reflects the actual
    // pressure front with progressively less high-frequency energy.
    function ridge(delay,cut,west,east) {
      const start = Math.round((delay+.019*noise())*hz);
      const k = pole(cut);
      let v = 0;
      for (let i=0; i<front.length; i++) {
        v += k*(front[i]-v);
        left[start+i] += v*west;
        right[start+i] += v*east;
      }
    }
    ridge(.157,2200,1,.31);
    ridge(.263,1560,.24,.86);
    ridge(.472,820,.48,.21);
    ridge(.754,540,.16,.37);
    for (const side of [left,right]) {
      puff(side,.21,52,480,.50,.045,.35);
      puff(side,.39,33,235,.85,.11,.61);
      puff(side,.86,28,144,.56,.13,.45);
    }
    return finish(sound);
  }

  function embers() {
    const sound = buffer(2.09,2);
    const left = sound.getChannelData(0), right = sound.getChannelData(1);
    // A branch sheds a cluster, then a few weaker fragments break below it.
    for (let i=0; i<15; i++) {
      const t = .02+1.75*((i+.45+.44*noise())/15)**1.25;
      const side = noise()>0 ? left : right, count = 6+Math.round(noise()*3);
      const weight = (1-.38*t)*(.84+.24*noise());
      puff(side,t,160,2200,1.06*weight,.0007,.027);
      for (let j=0; j<count; j++) {
        const at = t+.002+.14*((noise()+1)*.5)**2;
        puff(side,at,730,6200+1600*noise(),weight*(.62+.37*noise()),.0004,.008+.005*noise());
      }
    }
    // Keep both ears inside the shower, even for isolated fragments.
    for (let i=0; i<left.length; i++) {
      const middle = .37*(left[i]+right[i]);
      left[i] = .63*left[i]+middle;
      right[i] = .63*right[i]+middle;
    }
    return finish(sound);
  }

  // Build at most two variations of each cue, lazily. At 24 kHz the full
  // bank occupies about 2.2 MiB. Vary pitch and spatial controls on playback.
  function sample(type) {
    let bank = samples.get(type);
    if (!bank) { bank = []; samples.set(type,bank); }
    if (bank.length<2) {
      const dry = type==='launch' ? lift() : type==='burst' ? report() : embers();
      bank.push({dry,echo:type==='burst' ? valley(dry) : null});
      return bank[bank.length-1];
    }
    return bank[noise()>0 ? 1 : 0];
  }

  function emit(type,sound,at,rate,gain,pan,cutoff) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    const stereo = ctx.createStereoPanner(), volume = ctx.createGain();
    source.buffer = sound;
    source.playbackRate.value = rate;
    filter.type = 'lowpass';
    filter.Q.value = -.8;
    filter.frequency.value = Math.min(.46*ctx.sampleRate,cutoff);
    stereo.pan.value = clamp(pan,-.96,.96);
    volume.gain.value = gain;
    if (type==='launch') {
      filter.frequency.setTargetAtTime(filter.frequency.value*.51,at+.22,.68);
      stereo.pan.setTargetAtTime(clamp(pan*1.15+.046*noise(),-.96,.96),at+.08,.58);
    }
    source.connect(filter).connect(stereo).connect(volume).connect(bus);
    const voice = {type,at,source,volume,dispose};
    function dispose() {
      source.onended = null;
      source.disconnect();
      filter.disconnect();
      stereo.disconnect();
      volume.disconnect();
      voices.delete(voice);
    }
    source.onended = dispose;
    source.start(at);
    voices.add(voice);
  }

  function play(type,power,p,pan=0) {
    if (type!=='launch' && type!=='burst' && type!=='crackle') return;
    const burst = type==='burst', launch = type==='launch';
    // Reserve the last slots for the next break in a rapid volley.
    if (voices.size>=(burst ? 18 : 15) || !(power>0) || !Number.isFinite(power)) return;
    const distance = p.distanceTo(camera.position);
    if (!Number.isFinite(distance) || !Number.isFinite(pan)) return;
    const at = ctx.currentTime+distance/343;
    const air = distance/(distance+270);
    const level = burst ? .84 : launch ? .53 : .42;
    let coincident = 0;
    for (const voice of voices) {
      if (voice.type!=='echo' && Math.abs(voice.at-at)<.105) coincident++;
    }
    const amplitude = level*clamp(power)/((.94+distance/390)*Math.sqrt(1+.55*coincident));
    const rate = 1+.073*noise()+(launch ? .09 : .12)*(.7-clamp(power));
    const {dry,echo} = sample(type);
    emit(type,dry,at,rate,amplitude,pan*(1-.21*air),12500/(1+distance/194));
    if (echo && voices.size<15) {
      // The further the listener, the greater the reflected/direct ratio.
      emit('echo',echo,at,1+.055*noise(),amplitude*(.155+.24*air),-.24*pan,3100-2120*air);
    }
  }

  function clear() {
    const now = ctx.currentTime;
    for (const voice of voices) {
      const {source,volume,at} = voice;
      if (at>=now || ctx.state!=='running') {
        source.stop();
        voice.dispose();
      } else {
        // De-click sounds already in the speaker. All future arrivals,
        // including the reflected ones, are cancelled on this same call.
        volume.gain.setValueAtTime(volume.gain.value,now);
        volume.gain.linearRampToValueAtTime(0,now+.004);
        source.stop(now+.004);
        voices.delete(voice);
      }
    }
  }
  return {play,clear};
}
