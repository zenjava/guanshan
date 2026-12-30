// Capture the live attributes on entry. A scene can pass directly to another
// one, so never assume the default label or that main was interactive.
export function claimSurface(className, canvas, label, main = document.querySelector('main'),
  classes = document.body.classList) {
  const inert = main?.inert, existing = classes.contains(className);
  const relabel = label !== undefined;
  const previous = relabel ? canvas.getAttribute('aria-label') : null;
  if (main) main.inert = true;
  classes.add(className);
  if (relabel) canvas.setAttribute('aria-label',label);
  let owned = true;
  return function restore() {
    if (!owned) return;
    owned = false;
    if (!existing) classes.remove(className);
    if (main) main.inert = inert;
    if (!relabel) return;
    if (previous === null) canvas.removeAttribute('aria-label');
    else canvas.setAttribute('aria-label',previous);
  };
}
