import { courtToWorld } from '../domain/court-layout.js';

const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));

// Short, inharmonic impulse responses. A decaying two-pole resonator models
// one mode of the ball, board or steel. The noise bands supply skin, palm
// and cord contact. No samples, loops, persistent oscillators or audio clock.
function transient(ctx, type, power, seed) {
  const rate = Math.min(ctx.sampleRate, 32000);
  const length = type === 'rimHit' ? .45 : type === 'handContact' ? .112 :
    type === 'hoopPassed' ? .28 : .25;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate);
  const wave = buffer.getChannelData(0);
  const rad = 2 * Math.PI / rate;

  function mode(hz, gain, decay, delay = 0) {
    const r = Math.exp(-1 / (decay * rate));
    const a = 2 * r * Math.cos(rad * hz), b = r * r;
    let y = gain * Math.sin(rad * hz), prev = 0;
    for (let i = Math.round(rate * delay); i < wave.length; i++) {
      wave[i] += y;
      const next = a * y - b * prev;
      prev = y;
      y = next;
    }
  }

  function noise(low, high, gain, attack, decay, delay = 0) {
    const a = 1 - Math.exp(-rad * low), b = 1 - Math.exp(-rad * high);
    const onset = Math.exp(-1 / (attack * rate)), fade = Math.exp(-1 / (decay * rate));
    let slow = 0, fast = 0, rise = 1, fall = gain;
    for (let i = Math.round(rate * delay); i < wave.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      slow += a * (white - slow);
      fast += b * (white - fast);
      wave[i] += (fast - slow) * (1 - rise) * fall;
      rise *= onset;
      fall *= fade;
    }
  }

  if (type === 'hoopPassed') {
    // Stagger the front cords, lower mesh, then the light trailing flick.
    noise(510, 2600, .52, .014, .058);
    noise(1500, 6800, .89, .010, .046, .018);
    noise(2350, 8300, .54, .004, .022, .059);
    noise(920, 4200, .36, .006, .040, .086);
  } else if (type === 'handContact') {
    mode(176, .32, .014);
    mode(392, .17, .010);
    noise(320, 3050, 1.1, .0007, .013);
    noise(1150, 6300, .48, .0005, .008, .007);
  } else {
    // The same inflated shell responds on each hard surface.
    mode(165, .39, .032);
    mode(304, .18, .019, .001);
    noise(490, 4350, .41 + .42 * power, .0005, .009);
    if (type === 'floorHit') {
      mode(94, .72, .044, .0018);
      mode(226, .28, .026);
      mode(432, .11, .016);
      noise(100, 850, .62, .002, .024);
    } else if (type === 'boardHit') {
      mode(119, .47, .038);
      mode(281, .54, .036, .0018);
      mode(547, .26, .023);
      mode(1284, .105, .017);
      noise(920, 5050, .69, .0004, .012, .002);
    } else {
      mode(482, .36, .073);
      mode(891, .27, .090, .001);
      mode(1438, .19, .052);
      mode(2731, .12, .039);
      noise(1650, 8600, .91, .00035, .008);
    }
  }
  let peak = .001;
  for (let i = 0; i < wave.length; i++) peak = Math.max(peak, Math.abs(wave[i]));
  const scale = .94 / peak;
  for (let i = 0; i < wave.length; i++) {
    wave[i] *= scale * Math.min(1, i / (rate * .00022), (wave.length - 1 - i) / (rate * .008));
  }
  return buffer;
}

export function createCourtSound(ctx, action, camera) {
  const active = new Set(), recent = new Map();

  function play(event, ball) {
    const { type, point, p, tick, seq, matchId, possessionNo } = event;
    if (active.size >= 6) return false;
    const location = point || p || ball?.p;
    const velocity = event.v || ball?.v;
    if (!location || !velocity) return false;
    let energy, level;
    switch (type) {
      case 'floorHit': energy = event.strength / 5.6; level = .62; break;
      case 'boardHit': energy = event.strength / 4.3; level = .60; break;
      case 'rimHit': energy = event.strength / 3.3; level = .47; break;
      case 'shotBlocked':
      case 'ballStolen':
        energy = .55 + Math.min(.75, (event.strength || 0) / 8);
        level = type === 'shotBlocked' ? .62 : .47;
        break;
      case 'handContact':
        energy = Math.abs(event.normal ? velocity.dot(event.normal) : velocity.y) / 1.65;
        level = .29;
        break;
      case 'hoopPassed': energy = Math.abs(velocity.y) / 4.6; level = .59; break;
      default: return false;
    }
    if (!Number.isFinite(energy) || energy < .032) return false;
    // Ignore adjacent rim segments in a single chatter burst but keep the
    // second bounce of a rattling shot. Use physical time, not render FPS.
    const stamp = tick + (event.subTick || 0), last = recent.get(type);
    if (last && last.matchId === matchId && last.possessionNo === possessionNo &&
        stamp - last.stamp < (type === 'rimHit' ? 2.4 : 1.5)) return false;
    const relative = courtToWorld(location).sub(camera.position);
    const distance = relative.length(), right = camera.matrixWorld.elements;
    const pan = (relative.x * right[0] + relative.y * right[1] + relative.z * right[2]) / Math.max(1, distance);
    const power = clamp(energy, 0, 1.35);
    const amplitude = level * power ** .67 / (1 + (distance / 9.5) ** 1.35);
    if (!(amplitude > .002)) return false;
    const seed = Math.imul(tick, 4099) ^ Math.imul(seq, 13291);
    const buffer = transient(ctx, type === 'shotBlocked' || type === 'ballStolen' ? 'handContact' : type, power, seed);
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    const filter = ctx.createBiquadFilter(), stereo = ctx.createStereoPanner();
    source.buffer = buffer;
    source.playbackRate.value = .965 + .045 * power + (seed & 31) * .001;
    filter.type = 'lowpass';
    filter.Q.value = .5;
    filter.frequency.value = clamp((7900 + 4100 * power) / (1 + .038 * distance), 950, .48 * ctx.sampleRate);
    stereo.pan.value = clamp(pan * 1.17, -.94, .94);
    gain.gain.value = amplitude;
    source.connect(filter).connect(stereo).connect(gain).connect(action);
    const dispose = () => {
      source.onended = null;
      source.disconnect();
      filter.disconnect();
      stereo.disconnect();
      gain.disconnect();
      active.delete(stop);
    };
    const stop = () => {
      source.stop();
      dispose();
    };
    source.onended = dispose;
    source.start(ctx.currentTime + Math.min(.075, distance / 343));
    active.add(stop);
    recent.set(type, { matchId, possessionNo, stamp });
    return true;
  }

  function clear() {
    for (const stop of active) stop();
    recent.clear();
  }
  return { play, clear };
}
