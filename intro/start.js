// This tiny script runs before the inline fonts, photos, textures or WebGL bundle.
// The overlay owns its lifetime, including the fallback when a transition is skipped.
(() => {
  const screen = document.getElementById('loading');
  const message = screen.querySelector('[role=status]');
  const target = /^#snow(?:-|$)/.test(location.hash) ? '正在前往霁雪岭'
    : location.hash === '#jet' ? '正在准备战机' : '';
  if (target) message.textContent = target;
  screen.stage = (fraction, name) => {
    screen.style.setProperty('--fraction', fraction);
    if (name && !target) message.textContent = name;
  };
  // Give the compositor a frame before a large synchronous scene-building step.
  // Hidden tabs and minimized windows must be able to finish without an RAF.
  screen.paint = (fraction, name) => {
    screen.stage(fraction, name);
    if (document.hidden) return;
    return new Promise(resolve => {
      const frame = requestAnimationFrame(() => {
        clearTimeout(fallback);
        setTimeout(resolve, 0);
      });
      const fallback = setTimeout(() => {
        cancelAnimationFrame(frame);
        resolve();
      }, 90);
    });
  };
  screen.finish = () => {
    screen.stage(1);
    if (document.hidden || matchMedia('(prefers-reduced-motion:reduce)').matches) {
      screen.remove();
      return;
    }
    const cleanup = () => {
      clearTimeout(fallback);
      screen.remove();
    };
    const fallback = setTimeout(cleanup, 730);
    screen.addEventListener('transitionend', e => {
      if (e.target === screen && e.propertyName === 'opacity') cleanup();
    });
    screen.classList.add('gs-depart');
  };
  screen.fail = error => {
    screen.classList.add('gs-error');
    message.textContent = /WebGL|context/i.test(error?.message || '')
      ? '请开启浏览器硬件加速以使用 WebGL 2'
      : '村庄加载失败，请重新载入';
    const retry = screen.querySelector('.gs-retry');
    retry.hidden = false;
    retry.onclick = () => location.reload();
  };
})();
