const shortcuts = new Set(['KeyV', 'KeyJ', 'KeyM', 'KeyB', 'KeyR', 'KeyH', 'Digit6']);
const movement = /^(Key[WASDVCZRKQEX]|Digit[0-5]|Arrow(Up|Down|Left|Right)|Space)$/;

// Capture only shortcuts owned by the arena. The first movement may request
// pointer lock but must still reach the player without replaying the event.
export function arenaKey(e, duel, equipment, notice, walkKey = () => '') {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape' || e.key === 'Escape') {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) duel.pause(true);
    return;
  }
  if (duel.frozen) {
    e.stopImmediatePropagation();
    if (e.code === 'Space') e.preventDefault();
    return;
  }
  const boundMovement = walkKey(e);
  if ((duel.mounted || !boundMovement) && duel.key(e)) return;
  if (e.isTrusted && !e.repeat && (movement.test(e.code) || boundMovement)) equipment.engageMouse();
  if (!shortcuts.has(e.code) || boundMovement) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.code === 'KeyV' || e.code === 'KeyR') {
    if (!e.repeat) duel.changeView(e.code);
    return;
  }
  if (!e.repeat && !duel.frozen && !equipment.open) notice('对战中 · 退出对战后可使用村庄功能');
}
