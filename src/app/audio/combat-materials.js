// Short contact impulses, filtered friction and pieces of the village recordings.
// All voices share the mixer's action bus. No transport or second audio device.
const { abs, cos, sin, min, max, exp, PI } = Math;
const clampPan = value => max(-.94, min(.94, value));
const materials = {
  // Frequency ratio, amplitude and decay relative to the longest mode.
  wood: [[1,1,.42],[2.69,.5,.28],[4.84,.34,.22],[6.27,.17,.18],[9.31,.15,.13]],
  skin: [[1,1,.41],[1.35,.46,.32],[2.43,.36,.23],[4.9,.14,.19],[6.32,.11,.13]],
  shard: [[1,.41,.89],[1.39,.57,1],[1.87,.75,.57],[2.33,.42,.6],[3.46,.35,.51],[4.81,.15,.41]],
  metal: [[1,.41,.47],[1.39,.39,.91],[2.22,.73,.8],[2.73,.62,.95],[3.66,.51,.46],[5.47,.41,.71],[7.13,.24,.26],[8.67,.17,.21]],
};

export function randomSource(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}

function vibration(ctx, kind, hz, duration) {
  const rate = ctx.sampleRate, attack = Math.round(rate * .0015);
  const buffer = ctx.createBuffer(1, Math.ceil(rate * duration), rate);
  const samples = buffer.getChannelData(0);
  const random = randomSource(Math.round(hz * 1031));
  // The first 1.5 ms excites a bank of independently damped flexural modes.
  for (const [ratio, level, length] of materials[kind]) {
    const frequency = hz * ratio * (.985 + .032 * random());
    if (frequency >= rate * .44) continue;
    const decay = exp(-(kind === 'metal' || kind === 'shard' ? 5.85 : 6.81) / (rate * length * duration));
    const angle = 2 * PI * frequency / rate;
    const impulse = sin(angle), a = 2 * decay * cos(angle), b = -decay * decay;
    let y1 = 0, y2 = 0;
    for (let i = 0, n = Math.ceil(samples.length * length); i < n; i++) {
      const energy = i < attack ? (random() - .5) * (1 - i / attack) : 0;
      const y = energy * impulse + a * y1 + b * y2;
      y2 = y1;
      y1 = y;
      samples[i] += y * level;
    }
  }
  let peak = .0001;
  for (const value of samples) peak = max(peak, abs(value));
  for (let i = 0; i < samples.length; i++) samples[i] /= peak;
  return buffer;
}

function courtyard(ctx, random) {
  // Convolution requires the impulse to match the actual device sample rate.
  const rate = ctx.sampleRate;
  const room = ctx.createBuffer(2, Math.ceil(.893 * rate), rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = room.getChannelData(ch);
    let smoothed = 0;
    for (let i = Math.floor(rate * .026); i < data.length; i++) {
      const t = i / rate;
      smoothed = .51 * smoothed + .49 * (2 * random() - 1);
      data[i] = .109 * smoothed * exp(-7.6 * t) * min(1, (t - .026) * 53);
    }
    // Early reflections by path length in metres, followed by a diffuse tail.
    for (const [j, path] of [5.4,12.9,16.5,24.3,31.1].entries()) {
      const delay = (path + (random() - .5) * 1.25) / 343;
      data[Math.round(delay * rate)] += (j % 2 ? -.76 : 1) / (1 + j * .36);
    }
  }
  return room;
}

export function createCombatMaterials({ctx, action, sample}) {
  const rate = ctx.sampleRate;
  const random = randomSource(823);
  const noise = ctx.createBuffer(1, Math.ceil(2.3 * rate), rate);
  const wave = noise.getChannelData(0);
  for (let i = 0; i < wave.length; i++) wave[i] = random() * 2 - 1;
  const room = courtyard(ctx, random);
  const modes = new Map(), voices = new Set();
  let output, reverb;
  function connect() {
    output = ctx.createBiquadFilter();
    output.frequency.value = 37;
    output.type = 'highpass';
    output.Q.value = .57;
    output.connect(action);
    const wet = ctx.createGain();
    wet.gain.value = .87;
    reverb = ctx.createConvolver();
    reverb.buffer = room;
    reverb.connect(wet).connect(output);
  }
  function clear() {
    for (const voice of voices) voice.stop();
    voices.clear();
    output?.disconnect();
    reverb?.disconnect();
    output = reverb = null;
  }
  // A cue schedules just the short textures for the current animation event.
  // It never predicts a collision. Combat advances and cancels the next cue.
  function at(t0, volume, pan, rng) {
    if (!output) connect();
    function layer(src, t, duration, level, p, attack, release, stem, send, filter, offset = 0, endPan = p) {
      if (duration <= .001 || !level) return;
      // Leave space for the next attack under a dense spray of water or gravel.
      if (voices.size >= 96 && stem === 2) return;
      if (voices.size >= 112) {
        const first = voices.values().next().value;
        first.stop();
        voices.delete(first);
      }
      const front = ctx.createGain(), pos = ctx.createStereoPanner(), echo = ctx.createGain();
      const start = t0 + max(0,t), finish = start + duration;
      const peak = start + min(duration * .75, attack), fall = max(peak, finish - duration * release);
      const gain = level * volume * (stem === 0 ? 1.13 : stem === 2 ? .88 : 1);
      const env = front.gain;
      env.setValueAtTime(.000001, start);
      env.linearRampToValueAtTime(gain, peak);
      if (fall > peak + .0001) env.exponentialRampToValueAtTime(gain * .84, fall);
      env.exponentialRampToValueAtTime(max(.0000001, gain * .00067), finish);
      pos.pan.setValueAtTime(clampPan(p + pan), start);
      pos.pan.linearRampToValueAtTime(clampPan(endPan + pan), finish);
      if (filter) src.connect(filter).connect(front);
      else src.connect(front);
      front.connect(pos).connect(output);
      echo.gain.value = send;
      pos.connect(echo).connect(reverb);
      src.onended = () => {
        voices.delete(src);
        src.disconnect();
        filter?.disconnect();
        front.disconnect();
        pos.disconnect();
        echo.disconnect();
      };
      src.start(start, offset);
      src.stop(finish + .001);
      voices.add(src);
    }
    // Stem 0 is the approach, 1 is a close impact and 2 is the residual field.
    function real(name, t, d, level, p, speed = 1, off = 0, cut = 13500, stem = 1, attack = .003, release = .55, endPan = p) {
      // A confirmed hit can only start now. Trim the attack of its source
      // instead of delaying the audible transient by the trimmed pre-roll.
      const clip = sample(name, off + max(0,-t) * speed);
      if (!clip) return;
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      src.buffer = clip.buffer;
      src.playbackRate.value = speed;
      filter.frequency.value = cut;
      filter.Q.value = .44;
      layer(src,t,min(d,(src.buffer.duration - clip.offset) / speed),level,p,attack,release,stem,.49,filter,clip.offset,endPan);
    }
    function air(t, d, level, p, f0, f1, q = .88, attack = .018, release = .87, stem = 1, endPan = p) {
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      src.buffer = noise;
      src.loop = true;
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(f0, t0 + max(0,t));
      filter.frequency.exponentialRampToValueAtTime(f1, t0 + max(0,t) + d);
      layer(src,t,d,level,p,d * attack,release,stem,.39,filter,rng() * 1.83,endPan);
    }
    function body(t, hz, level, p, d, kind = 'metal', stem = 1) {
      const tone = Math.round(hz), key = kind + '/' + tone + '/' + d;
      let buffer = modes.get(key);
      if (!buffer) {
        buffer = vibration(ctx, kind, tone, d);
        if (modes.size >= 40) modes.delete(modes.keys().next().value);
        modes.set(key, buffer);
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      layer(src,t,d,level,p,.00083,.28,stem,.83);
    }
    return {real, air, body};
  }
  return {at, clear, get active() { return voices.size; }};
}
