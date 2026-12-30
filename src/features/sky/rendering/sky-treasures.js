import { performances } from '../../skills/rendering/martial/treasure-strokes.js';

// One scene owns one reusable renderer per active technique. A simultaneous
// second cast gets its own pose, but can share immutable geometry and shaders.
export function treasures(strokes) {
  const artists = new Map();
  function get(id) {
    let draw = artists.get(id);
    if (!draw) {
      draw = performances[id](strokes);
      artists.set(id, draw);
    }
    return draw;
  }
  return {
    cast(skill, from, to, cue, zones, links) {
      get(skill.id)(skill, from, to, cue, zones, links);
    },
    ward(at, time, remaining) {
      get('yun').ward(at, time, Math.min(1, remaining * 3.6), remaining);
    },
    dispose() { artists.clear(); },
  };
}
