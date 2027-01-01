const TAU = Math.PI * 2;

// Continuous filtered noise provides the water texture. Independent envelopes
// model swell, breaking crests and the longer wash from receding foam.
export function createSurfAudio(context,environment) {
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(environment);

  const length = 8 * context.sampleRate;
  const noise = context.createBuffer(2, length, context.sampleRate);
  let seed = 314159;
  for (let channel = 0; channel < noise.numberOfChannels; channel++) {
    const samples = noise.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      samples[i] = 2 * (seed / 4294967296) - 1;
    }
  }
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const createBand = (type, frequency, quality) => {
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = quality;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
    return gain.gain;
  };
  const swell = createBand('lowpass', 245, 0.52);
  const wash = createBand('bandpass', 880, 0.55);
  const foam = createBand('bandpass', 3350, 0.62);
  source.start();
  const smooth = (param, value, timeConstant) => {
    param.setTargetAtTime(value, context.currentTime, timeConstant);
  };

  return {
    setAudible(on) {
      smooth(output.gain, on ? 1 : 0, 0.065);
    },
    update(height, wavePhase, distance, submerged) {
      const strength = Math.min(1, Math.sqrt(height / 20));
      const near = (submerged ? .45 : 1) / (1 + Math.max(0, distance - 3) / 45);
      const drift = 0.47 * Math.sin(wavePhase * 0.17) + 0.22 * Math.sin(wavePhase * 0.41);
      const first = 0.5 + 0.5 * Math.sin(TAU * wavePhase + drift);
      const second = 0.5 + 0.5 * Math.sin(TAU * wavePhase * 1.61 + 1.5);
      const crest = 0.68 * first ** 5 + 0.32 * second ** 9;
      const backwash = 0.5 + 0.5 * Math.sin(TAU * wavePhase - 1.25 + drift);
      const breaking = Math.min(1, height / 3);
      smooth(swell, strength * near * (0.16 + 0.48 * first ** 2), 0.09);
      smooth(wash, strength * near * (0.025 + 0.22 * backwash + 0.78 * breaking * crest), 0.065);
      smooth(foam, strength * near * (submerged ? .13 : 1) * (0.006 + 0.08 * backwash + 0.35 * breaking * crest), 0.05);
    },
  };
}
