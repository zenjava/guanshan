// Injected by the loopback preview only. Navigation on completion releases
// the WebGL workload, including when a slow run reaches its time limit.
(() => {
  const version = location.pathname.split('/')[2];
  const intervals = [];
  let previous = 0, warm = 0, size;
  function finish(result) {
    location.replace('/frame-report#' + encodeURIComponent('Frame report: ' + version + ' ' + result));
  }
  const timer = setTimeout(() => finish('time limit ' + intervals.length), 22000);
  function stats(data) {
    const mean=data.reduce((sum,x)=>sum+x,0)/data.length;
    data.sort((a,b)=>a-b);
    const percentile=p=>data[Math.floor(p*data.length)];
    return [mean,percentile(.5),percentile(.95)].map(x=>x.toFixed(2)).join('/')+
      ' (>50ms '+data.filter(x=>x>50).length+')';
  }
  function sample(t) {
    const main = document.querySelector('main');
    if (document.hidden) return finish('interrupted');
    if (main && !main.hidden) {
      const canvas = document.querySelector('canvas');
      if (!canvas) return finish('no canvas');
      const current = canvas.width + 'x' + canvas.height;
      if (warm++ >= 12) {
        if (size && current !== size) return finish('resized');
        size = current;
        intervals.push(t-previous);
      }
      previous=t;
    }
    if (intervals.length < 144) return requestAnimationFrame(sample);
    clearTimeout(timer);
    finish(size+' mean/p50/p95 ms first48 '+stats(intervals.slice(0,48))+
      ' next96 '+stats(intervals.slice(48)));
  }
  requestAnimationFrame(sample);
})();
