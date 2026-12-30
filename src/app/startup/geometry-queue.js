import {stride} from '../../world/terrain/domain/elevation-grid.js';
import {workerChannel} from '../../engine/platform/browser/worker-channel.js';
import {createBackgroundJobs} from '../../engine/runtime/background-jobs.js';

export function queueGeometry(screen) {
  const worker = screen.geometryWorker;
  if (!worker) return;
  const jobs = createBackgroundJobs(workerChannel(worker),
    (kind, state) => performance.mark('guanshan:' + kind + '-' + state));
  jobs.submit('courts');
  return {
    terrain:buffer => jobs.submit('terrain', buffer),
    field:elevation => jobs.submit('field', elevation.buffer.slice(0)),
    survey:buffer => jobs.submit('survey', buffer.slice(0, stride * stride * 2)),
    take:jobs.take,
    close() {
      jobs.close();
      if (screen.geometryWorker === worker) screen.geometryWorker = null;
    },
  };
}
