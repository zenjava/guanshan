// This tiny script runs before the inline fonts, photos, textures or WebGL bundle.
// The overlay owns its lifetime, including the fallback when a transition is skipped.
(() => {
  const screen = document.getElementById('loading');
  const message = screen.querySelector('[role=status]');
  const retry = screen.querySelector('.gs-retry');
  const mark = id => performance.mark('guanshan:' + id);
  mark('intro');
  const target = /^#snow(?:-|$)/.test(location.hash) ? '正在前往霁雪岭'
    : location.hash === '#jet' ? '正在准备战机' : '';
  if (target) message.textContent = target;
  let timer, completed = false, stageName = message.textContent;
  retry.onclick = () => location.reload();
  // A truncated document or an interrupted script can fail before the
  // world's start().catch() even exists. Leave a way back on that path.
  const onError = event => {
    if (event.target === window && event.error && screen.isConnected) screen.fail(event.error);
  };
  function detach() {
    clearTimeout(timer);
    window.removeEventListener('error', onError);
  }
  window.addEventListener('error', onError);
  function watch() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!screen.isConnected) return detach();
      // A slow transfer or shader compile may still finish. Never
      // auto-refresh a large download or discard work on a timer.
      screen.classList.add('gs-lag');
      message.textContent = stageName + '，可继续等待';
      retry.hidden = false;
    }, 15000);
  }
  watch();
  screen.stage = (fraction, name) => {
    if (completed) return;
    screen.style.setProperty('--fraction', fraction);
    if (name && !target) stageName = name;
    if (stageName !== message.textContent) message.textContent = stageName;
    screen.classList.remove('gs-lag');
    retry.hidden = true;
    watch();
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
  // An appearance failure should not discard the already built landscape.
  screen.retryAppearance = () => new Promise((resolve, reject) => {
    clearTimeout(timer);
    const original = retry.onclick, label = retry.textContent;
    function leave() {
      window.removeEventListener('guanshan:failed', interrupt);
      retry.onclick = original;
      retry.textContent = label;
      delete screen.dataset.awaiting;
    }
    function interrupt() {
      leave();
      reject(new Error('角色准备已中断'));
    }
    if (completed) return interrupt();
    window.addEventListener('guanshan:failed', interrupt, { once: true });
    screen.dataset.awaiting = 'retry';
    message.textContent = '人物外观加载失败，场景已保留';
    retry.hidden = false;
    retry.textContent = '重试加载';
    retry.onclick = () => {
      leave();
      retry.hidden = true;
      resolve();
    };
  });
  screen.finish = () => {
    if (completed) return;
    screen.stage(1);
    completed = true;
    detach();
    mark('ready');
    window.dispatchEvent(new Event('guanshan:ready'));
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
    if (completed || !screen.isConnected) return;
    completed = true;
    detach();
    mark('failed');
    screen.classList.add('gs-error');
    message.textContent = /context lost/i.test(error?.message || '')
      ? '图形连接已中断，请关闭闲置的三维页面后重试'
      : /WebGL|context/i.test(error?.message || '')
      ? '请开启浏览器硬件加速以使用 WebGL 2'
      : '村庄加载失败，请重新载入';
    retry.hidden = false;
    window.dispatchEvent(new Event('guanshan:failed'));
  };
})();
