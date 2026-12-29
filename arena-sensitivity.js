// Arena-only mouse/touch gain. Discrete actions, notably R's half turn,
// never pass through this conversion.
const key = 'guanshan-arena-sensitivity-v1';
const defaultLevel = 60;
export let arenaSensitivity = defaultLevel / 100;

export function setupSensitivity(root) {
  const slider = root.querySelector('#arena-sensitivity');
  const value = root.querySelector('#arena-rate');
  const remember = !new URLSearchParams(location.search).has('inspect');
  function apply(level, save = false) {
    if (!Number.isFinite(level)) level = defaultLevel;
    slider.value = String(level);
    arenaSensitivity = slider.valueAsNumber / 100;
    value.textContent = slider.value + '%';
    slider.setAttribute('aria-valuetext', value.textContent);
    if (save && remember) {
      try { localStorage.setItem(key, slider.value); } catch { /* Private window */ }
    }
  }
  let level = defaultLevel;
  if (remember) {
    try {
      const saved = Number(localStorage.getItem(key));
      if (saved >= +slider.min && saved <= +slider.max) level = saved;
    } catch { /* Storage is optional. */ }
  }
  apply(level);
  slider.oninput = () => apply(slider.valueAsNumber, true);
  root.querySelector('#arena-default').onclick = () => apply(defaultLevel, true);
}
