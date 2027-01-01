// Keep release and every contact tied to the move in progress, including
// combo steps that share an equipment id but have different hit frames.
export function formCue(move) {
  return {
    form:move.id, formSound:move.skill.sound, basic:!!move.isBasic, heavy:!!move.heavy,
    delay:move.seconds * (move.impact + move.skill.pulses[0].offset),
    pulses:move.skill.pulses.length,
  };
}

export function contactCue(cast, hit) {
  return {name:'weapon-impact', ...formCue(cast.form), pulse:cast.next - 1, hit};
}
