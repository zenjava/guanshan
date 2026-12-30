import { spellPulses } from '../storage/sky-skills.js';

// Times are in simulation seconds. A cue is allocated once per cast, never
// per frame. It owns only the choreography, not an extra damage clock.
const clamp = t => Math.max(0, Math.min(1, t));
function smooth(t) {
  t = clamp(t);
  return t*t*(3 - 2*t);
}

function cueFor(id, pulses, duration, hostile) {
  const delay = pulses[0].delay, last = pulses[pulses.length-1].delay;
  // A long cast needs a readable hold before its release. An instant ward
  // starts at the impact, and short shots still leave room for travel.
  const release = Math.min(.29, delay * (id === 'rulai' ? .47 : .34));
  return sampleCue({
    id, pulses, delay, last, duration, release, hostile,
    age: 0, phase: '', charge: 0, travel: 0, impact: 0, fade: 1, pulseIndex: -1,
  }, 0);
}

export function spellCue(skill, delay = skill.delay, hostile = false) {
  // A teacher's warning zones resolve together, even when the book taught
  // to the player has multiple independent hits.
  const pulses = hostile || skill.shield
    ? [{ index: 0, delay, radius: skill.radius ?? 1.16 }]
    : spellPulses(skill);
  return cueFor(skill.id, pulses, pulses[pulses.length-1].delay + .66, hostile);
}

export function bladeCue(index, hit, end) {
  return cueFor('sword-' + index, [{ index: 0, delay: hit }], end, false);
}

export function sampleCue(cue, age) {
  const { delay, release, last, duration, pulses } = cue;
  cue.age = age;
  cue.charge = release ? smooth(age / release) : 1;
  cue.travel = delay ? clamp((age - release) / (delay - release)) : 1;
  let i = pulses.length - 1;
  while (i >= 0 && pulses[i].delay > age + 1e-8) i--;
  cue.pulseIndex = i;
  const since = i < 0 ? Infinity : age - pulses[i].delay;
  // The leading edge is exactly at contact. The fast decay lets even the
  // five stones, only 115 ms apart, read as separate strikes.
  const decay = i >= 0 && i + 1 < pulses.length
    ? Math.min(.19, (pulses[i+1].delay - pulses[i].delay) * .94) : .19;
  cue.impact = (1 - clamp(since / decay)) ** 2;
  cue.fade = 1 - smooth((age - last) / (duration - last));
  cue.phase = age >= duration ? 'done'
    : age < release ? 'charge'
    : age < release + (delay - release) * .22 ? 'release'
    : cue.impact > .01 ? 'impact'
    : age < last ? 'travel' : 'afterglow';
  return cue;
}

export function cueSnapshot(cue) {
  if (!cue) return null;
  const { id, age, delay, last, duration, phase, charge, travel, impact, fade, pulseIndex } = cue;
  return { id, age, delay, last, duration, phase, charge, travel, impact, fade, pulseIndex };
}

// A spell can contain several artist-authored clips. Advance its cue once,
// before all its clips, even if one finished early or several overlap.
export function createTimeline() {
  const tracks = [];
  let recording = null, offset = 0;
  function add(duration, draw) {
    if (recording) {
      recording.clips.push({ duration, draw });
      recording.duration = Math.max(recording.duration, duration);
    } else tracks.push({ age: -offset, duration, draw });
  }
  function stage(cue, compose, accents) {
    const track = { age: -offset, duration: cue.duration, cue, clips: [], accents };
    recording = track;
    try { compose(); } finally { recording = null; }
    tracks.push(track);
  }
  function update(dt) {
    offset = 0;
    for (let i = tracks.length-1; i >= 0; i--) {
      const track = tracks[i];
      const age = track.age = Math.max(0, track.age + dt);
      if (age >= track.duration) {
        tracks.splice(i, 1);
      } else if (track.cue) {
        sampleCue(track.cue, age);
        for (let j = track.clips.length-1; j >= 0; j--) {
          const clip = track.clips[j];
          if (age < clip.duration) clip.draw(age / clip.duration);
        }
        if (age < track.cue.duration) track.accents(track.cue);
      } else track.draw(age / track.duration);
    }
  }
  return {
    add, stage, update,
    // A duel may simulate several steps before drawing once. A cast started
    // on step three must not be advanced by the earlier two.
    substep(elapsed) { offset = elapsed; },
    clear() { tracks.length = offset = 0; },
    get count() { return tracks.length; },
    get current() {
      for (let i = tracks.length-1; i >= 0; i--) {
        const cue = tracks[i].cue;
        if (cue) return cueSnapshot(cue);
      }
      return null;
    },
  };
}
