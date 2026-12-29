// This code only runs in the same-origin, throttled preview iframe. The
// preview server serializes the two functions independently with toString().
module.exports = function floraChecks() {
  if (!new URLSearchParams(location.search).has('botany')) return;
  const w = document.querySelector('iframe').contentWindow;
  const places = [
    ['tea', '茶树'], ['pine', '松针'], ['canola-air', '油菜梯田'],
    ['peach-flower', '桃花'], ['sakura-flower', '樱花'],
    ['bamboo-air', '竹海'], ['lily', '睡莲'],
  ];
  const bar = document.createElement('div');
  bar.style.cssText = 'padding:4px 8px;display:flex;align-items:center;flex-wrap:wrap;gap:5px;font:13px system-ui';
  const status = document.createElement('span');
  status.id = 'flora-status';
  status.setAttribute('role', 'status');
  const output = document.createElement('pre');
  output.id = 'flora-report';
  output.style.cssText = 'margin:3px 9px;font-size:12px;line-height:1.5';
  document.querySelector('nav').hidden = true;
  document.body.prepend(bar, output);
  const warmup = 4, count = 12;
  let busy = false, stopped = false;
  function ready() {
    const url = new URL(w.location.href);
    if (url.origin !== location.origin || url.pathname !== '/scene' || !url.searchParams.has('eco'))
      throw Error('需要本地低负载预览');
    if (!w.floraMeter) throw Error('等待植物探针初始化');
    if (!w.villageStatus?.() || !w.worldFrames) throw Error('等待村庄画面');
    if (w.sceneErrors?.length) throw Error(w.sceneErrors[0].slice(0, 160));
    if (w.document.hidden || stopped) throw Error('已暂停');
  }
  function button(title, action, canStop = false) {
    const b = document.createElement('button');
    b.textContent = title;
    bar.append(b);
    b.onclick = async () => {
      if (canStop) return action();
      if (busy) return;
      busy = true;
      stopped = false;
      try {
        ready();
        await action();
      } catch (error) {
        status.textContent = stopped ? '已停止' : '未通过 · ' + error.message;
      } finally {
        busy = false;
      }
    };
  }
  async function choose(id) {
    if (w.location.hash !== '#' + id) {
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          w.removeEventListener('hashchange', done);
          reject(Error('切换机位超时 ' + id));
        }, 8000);
        function done() {
          clearTimeout(timer);
          resolve();
        }
        w.addEventListener('hashchange', done, { once: true });
        w.location.hash = id;
      });
    }
    ready();
    if (w.villageStatus().site !== id.replace(/-air$/, '') || w.location.hash !== '#' + id)
      throw Error('机位未就绪，请从 ?view=tea&botany=1 进入');
    w.wakeFrames(5);
  }
  function measureContext() {
    const gl = w.document.querySelector('body > canvas')?.getContext('webgl2');
    if (!gl || gl.isContextLost()) throw Error('WebGL 上下文不可用');
    const code = gl.getError();
    if (code) throw Error('WebGL 0x' + code.toString(16));
    return gl.drawingBufferWidth + '×' + gl.drawingBufferHeight;
  }
  const format = (rows, key, peak) => {
    const sorted = rows.map(row => row[key]).sort((a, b) => a - b);
    const n = sorted.length;
    const median = (sorted[(n - 1) >> 1] + sorted[n >> 1]) / 2;
    const high = sorted[Math.ceil(n * peak) - 1];
    return key === 'ms' ? median.toFixed(2) + '/' + high.toFixed(2) : median + '/' + high;
  };
  async function run(list) {
    output.textContent =
      '预热 4 帧 · 每景采样 12 帧 · CPU 提交毫秒 P50/P95（不含节流，非 FPS） · 调用、三角形为整帧中位/峰值\n';
    for (const [i, id] of list.entries()) {
      status.textContent = '采样 ' + (i + 1) + '/' + list.length + '  ' + id;
      if (id) await choose(id);
      const route = w.location.hash;
      const state = w.villageStatus();
      const size = measureContext();
      const rows = await w.floraMeter.capture(warmup, count);
      ready();
      if (w.location.hash !== route || w.villageStatus().site !== state.site || measureContext() !== size)
        throw Error('采样时镜头或画布已变更，请重测');
      output.textContent += [
        route, size, rows.length + ' 帧', 'CPU ' + format(rows, 'ms', .95),
        '调用 ' + format(rows, 'calls', 1), '三角形 ' + format(rows, 'triangles', 1),
        'GL 0 · 异常 0',
      ].join('  ') + '\n';
    }
    status.textContent = '测评完成 ' + list.length + ' 景，实测 ' + list.length * count + ' 帧';
  }
  button('七景测评', () => run(places.map(([id]) => id)));
  button('测当前', () => run(['']));
  button('停止', () => {
    stopped = true;
    w.floraMeter?.stop();
  }, true);
  for (const [id, name] of places) button(name, async () => {
    await choose(id);
    status.textContent = '已切换 ' + name;
  });
  bar.append(status);
};

// Install after world-panel.observe and before the game. Count the original
// WebGL submissions of the callback that actually resolves the main screen.
// renderer.info only exposes the final compositing pass when autoReset is on.
module.exports.probe = function floraProbe() {
  if (!new URLSearchParams(location.search).has('botany') || !window.wakeFrames) return;
  const gl = WebGL2RenderingContext.prototype;
  let sampling = false, calls = 0, triangles = 0, job = null;
  function intercept(name, sizeIndex, instanceIndex) {
    const original = gl[name];
    gl[name] = function (mode) {
      if (sampling) {
        calls++;
        const n = arguments[sizeIndex];
        const instances = instanceIndex ? arguments[instanceIndex] : 1;
        if (mode === 4) triangles += Math.floor(n / 3) * instances;
        else if (mode === 5 || mode === 6) triangles += Math.max(0, n - 2) * instances;
      }
      return original.apply(this, arguments);
    };
  }
  intercept('drawArrays', 2);
  intercept('drawElements', 1);
  intercept('drawRangeElements', 3);
  intercept('drawArraysInstanced', 2, 3);
  intercept('drawElementsInstanced', 1, 4);

  const request = window.requestAnimationFrame.bind(window);
  function finish(error) {
    if (!job) return;
    const current = job;
    job = null;
    clearTimeout(current.timeout);
    if (error) current.reject(error);
    else current.resolve(current.rows);
  }
  window.requestAnimationFrame = fn => request(stamp => {
    if (!job) return fn(stamp);
    const before = window.worldFrames;
    const start = performance.now();
    sampling = true;
    calls = triangles = 0;
    try {
      fn(stamp);
    } catch (error) {
      finish(error);
      throw error;
    } finally {
      sampling = false;
    }
    const ms = performance.now() - start;
    if (!job || window.worldFrames === before) return;
    if (job.warmup > 0) { job.warmup--; return; }
    if (calls < 2 || !triangles) return finish(Error('未检测到完整三维画面'));
    job.rows.push({ ms, calls, triangles });
    if (job.rows.length === job.count) finish();
  });
  window.floraMeter = {
    capture(warmup, count) {
      return new Promise((resolve, reject) => {
        if (job) return reject(Error('正在采样'));
        const timeout = setTimeout(() => finish(Error('采样超时，请保持页面前台')), 30000);
        job = { warmup, count, rows: [], resolve, reject, timeout };
        window.wakeFrames(warmup + count);
      });
    },
    stop() { finish(Error('测评中止')); },
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish(Error('切换到后台，已停止采样'));
  });
};
