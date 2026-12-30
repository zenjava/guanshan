// Six unilateral contacts per ski/board. The boots drive the waist, while the
// nose and tail are sprung independently in bending and torsion. All the
// contact arrays stay private so the render state remains cheap to interpolate.
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const mass = 78, gravity = 9.80665;

function newBlade(single) {
  const rows = single ? [.655, 0, -.655] : [.757, 0, -.687];
  const widths = single ? [.151, .132, .15] : [.066, .046, .06];
  return {
    shape: rows.map((along, i) => ({
      along, half: widths[i], bend: 0, bendRate: 0, twist: 0, twistRate: 0,
    })),
    points: Array.from({ length: 6 }, () => ({ depth: 0, load: 0 })),
    board: {
      x: 0, y: 0, z: 0, yaw: 0, slope: 0, edge: 0, roll: 0, pressure: 0, flex: 0, grounded: false,
      front: 0, rear: 0, tipFlex: 0, tailFlex: 0, tipTwist: 0, tailTwist: 0,
    },
  };
}

// Solve the unknown boot height against the prescribed leg load. For each
// active point N = k*d + c*(d - dPrev)/dt. Removing a tensile point can only
// raise the equilibrium height, so each contact is removed at most once.
function support(points, required) {
  let total = 0, stiffness = 0;
  for (let i = 0; i < 6; i++) {
    const p = points[i];
    total += p.k * p.top;
    stiffness += p.k;
    p.active = true;
  }
  let level;
  for (;;) {
    level = (total - required) / stiffness;
    let balanced = true;
    for (let i = 0; i < 6; i++) {
      const p = points[i];
      if (p.active && level > p.top) {
        total -= p.k * p.top;
        stiffness -= p.k;
        p.active = balanced = false;
      }
    }
    if (balanced || stiffness <= 0) break;
  }
  return level;
}

function flexRow(row, other, pressure, torque, single, dt) {
  const freedom = single ? .024 : .032;
  const bend = clamp(freedom * pressure + .12 * other.bend, 0, .038);
  const twist = clamp((single ? -.12 : -.16) * torque + .14 * other.twist, -.095, .095);
  // The waist is the fixed boundary. Adjacent sections transmit part of a
  // moment through the waist even if the other end has just unloaded.
  row.bendRate += ((bend - row.bend) * 1024 - 53 * row.bendRate) * dt;
  row.bend += row.bendRate * dt;
  row.twistRate += ((twist - row.twist) * 1444 - 59 * row.twistRate) * dt;
  row.twist += row.twistRate * dt;
}

export function createEdgeSolver(route, surface) {
  const terrain = {}, trace = {};
  let blades, single;

  function configure(state) {
    single = state.board === 'snowboard';
    blades = single ? [newBlade(true)] : [newBlade(false), newBlade(false)];
    state.boards = blades.map(blade => blade.board);
  }

  function solve(state, n, dt) {
    const baseSin = Math.sin(state.boardYaw), baseCos = Math.cos(state.boardYaw);
    const transfer = clamp(.46 * Math.sin(state.lean) + .17 * Math.sin(state.edge), -.38, .38);
    // Widen the heel stance while ploughing so the shovels cannot cross.
    const separation = .38 + .065 * Math.abs(state.edge) + .12 * state.wedge + .085 * state.brake;
    let left = 0, right = 0, grip = 0, drag = 0, flex = 0, height = 0, yawMoment = 0;
    for (let i = 0; i < blades.length; i++) {
      const { board, shape, points } = blades[i];
      const side = single ? 0 : i === 0 ? -1 : 1;
      const late = !single && state.touchdownDelay > 0 && state.lateSki === side;
      const share = single || state.touchdownDelay > 0 ? 1 : .5 - side * transfer;
      const stagger = -side * .074 * Math.sin(state.edge);
      board.x = state.x + baseCos * side * separation * .5 + baseSin * stagger;
      board.z = state.z + baseSin * side * separation * .5 - baseCos * stagger;
      board.yaw = state.boardYaw - side * state.wedge + side * .011 * state.edge;
      const sx = Math.sin(board.yaw), cz = Math.cos(board.yaw);
      const downhill = n.x * sx - n.z * cz, cross = n.x * cz + n.z * sx;
      const onSnow = !late && state.grounded && state.normalLoad > .0001;
      board.slope = onSnow ? Math.atan2(downhill, n.y) : state.airPitch;
      const cosPitch = Math.cos(board.slope), sinPitch = Math.sin(board.slope);
      const baseRoll = Math.atan2(cross, downhill * sinPitch + n.y * cosPitch);
      const roll = state.edge * (1 - .085 * side * Math.sign(state.edge)) - side * state.wedge * 1.35;
      board.roll = roll;
      board.edge = onSnow ? baseRoll + roll : state.airRoll + roll * .35;
      board.grounded = onSnow;
      board.pressure = board.front = board.rear = 0;
      if (!onSnow) {
        board.y = state.y - side * separation * .5 * Math.sin(board.edge) - stagger * sinPitch;
        if (late && state.grounded) {
          const slopeHeight = n.x * (board.x - state.x) + n.z * (board.z - state.z);
          board.y = state.surfaceY + (state.touchdownDelay * state.landingSpeed - slopeHeight) / n.y;
          height += board.y;
        }
        for (let j = 0; j < 6; j++) points[j].depth = points[j].load = 0;
      } else {
        // Work with local differences around the centre height to retain
        // millimetre accuracy at summit elevation.
        const required = mass * gravity * state.normalLoad * share;
        const pitchBias = .009 * state.drive - .006 * state.brake;
        for (let j = 0; j < 3; j++) {
          const row = shape[j], roll = board.edge + row.twist;
          const right = row.half * Math.cos(roll), tilt = row.half * Math.sin(roll);
          for (let k = 0; k < 2; k++) {
            const sign = k ? 1 : -1, p = points[j * 2 + k];
            const run = row.along * cosPitch - sign * tilt * sinPitch;
            const x = board.x + sx * run + sign * cz * right;
            const z = board.z - cz * run + sign * sx * right;
            const dy = row.bend - row.along * (sinPitch + pitchBias) - sign * tilt * cosPitch;
            const q = route.sample(x, z, state.plan, terrain);
            const old = surface?.sample(x, z, trace);
            const packed = clamp(q.packed + (old?.packed || 0));
            const loose = clamp(q.depth / .14) * (1 - packed);
            // A stiffer old track supports the same weight at less intrusion.
            const spring = (single ? 2 : 1) * (3400 + 14500 * packed + 2700 * (1 - loose));
            const damping = .011 * spring / dt;
            p.k = spring + damping;
            p.h = (q.y - state.surfaceY + (old?.offset || 0) - dy) * n.y;
            p.top = p.h - damping / p.k * p.depth;
            p.loose = loose;
            p.packed = packed;
          }
        }
        const level = support(points, required);
        // The elastic part springs back beneath the base. Only a fraction
        // of the solved intrusion remains visible in addition to old tracks.
        let sink = 0;
        for (let j = 0; j < 6; j++) {
          const p = points[j];
          p.depth = clamp(p.h - level, 0, .105);
          p.load = Math.max(0, (p.top - level) * p.k) / (mass * gravity);
          const frac = p.load / state.normalLoad;
          sink += p.depth * p.load;
          board.pressure += p.load;
          board.front += p.load * (j < 2 ? 1 : j < 4 ? .5 : 0);
          if (single ? (j & 1) === 0 : i === 0) left += p.load;
          else right += p.load;
          // Old ice has less available shear strength. Loose snow is
          // displaced across the board and costs additional work to plough.
          const ice = clamp((p.packed - .89) * 9);
          grip += frac * (.86 + .16 * p.packed - .29 * ice + .12 * clamp(p.depth * 65));
          drag += frac * (.006 * (1 - p.packed) + p.loose * (single ? .045 : .054));
        }
        board.rear = board.pressure - board.front;
        board.y = state.surfaceY + (level + .76 * sink / Math.max(.0001, board.pressure)) / n.y;
        height += board.y;
        yawMoment += (board.front - board.rear) * Math.sin(roll);
      }
      const scale = 1 / Math.max(.28, board.pressure);
      const nose = shape[0], tail = shape[2];
      flexRow(nose, tail, (points[0].load + points[1].load) * scale,
        (points[1].load - points[0].load) * scale, single, dt);
      flexRow(tail, nose, (points[4].load + points[5].load) * scale,
        (points[5].load - points[4].load) * scale, single, dt);
      board.tipFlex = nose.bend;
      board.tailFlex = tail.bend;
      board.tipTwist = nose.twist;
      board.tailTwist = tail.twist;
      board.flex = .5 * (nose.bend + tail.bend);
      flex += board.flex * board.pressure;
    }
    state.pressureL = left;
    state.pressureR = right;
    state.grip = grip;
    state.snowDrag = drag;
    state.bend = flex / Math.max(.2, state.normalLoad);
    state.yawMoment = yawMoment;
    if (state.grounded && state.normalLoad > .0001) state.y = height / blades.length;
  }
  return { configure, solve };
}
