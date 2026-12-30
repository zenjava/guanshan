import {PerspectiveCamera} from 'three';
import {browserTasks} from '../../engine/platform/browser/timing.js';
import {createStartupScheduler} from '../../engine/runtime/startup-scheduler.js';
import {createWarmup} from '../../engine/rendering/warmup.js';

// Village-specific startup policy. The task scheduler does not know about
// WebGL, the loading element, route names or material readiness.
export function startup(screen) {
  const tasks = browserTasks();
  let gl, prime;
  function guard() {
    if (gl?.isContextLost()) throw new Error('WebGL context lost');
    if (screen.classList.contains('gs-error')) throw new Error('Initialization interrupted');
  }
  function finishWarmup() {
    prime?.dispose();
    prime = null;
  }
  function checkpoint(id) {
    performance.mark('guanshan:' + id);
    if (!prime) return;
    if (id === 'events') return finishWarmup();
    // Geometry joined to the valley still has temporary materials.
    if (id === 'hillside' || id.startsWith('court-') || id.startsWith('valley-')) {
      prime.upload();
    } else {
      prime.submit(id === 'house');
      performance.mark('guanshan:warm-' + id);
    }
  }
  const scheduler = createStartupScheduler(tasks, {
    guard, checkpoint, progress:(fraction, label) => screen.stage(fraction, label),
  });
  return {
    step:scheduler.step, guard,
    connect(renderer) { gl = renderer.getContext() },
    prepare(renderer, scene) {
      const camera = landingCamera();
      if (camera) prime = createWarmup(renderer, scene, camera, tasks.now);
    },
    close() {
      finishWarmup();
      scheduler.close();
    },
  };
}

// The two landing views face the south façade. Precompile only materials in
// that corridor as each section arrives, in parallel with the next section's
// CPU work. Visibility here is a hint, never a live rendering/LOD decision.
function landingCamera(){
  if(!['','#orbit','#person','#guide'].includes(location.hash))return;
  const walking=location.hash==='#person',aspect=innerWidth/Math.max(1,innerHeight);
  const camera=new PerspectiveCamera(walking?62:Math.min(108,42*Math.max(1,1.37/aspect)),aspect,.055,7200);
  if(walking){
    camera.position.set(0,1.84,15.07);
    camera.lookAt(0,1.41,10.77);
  }else{
    camera.position.set(-16.46,9.91,33.86);
    camera.lookAt(-1.97,4.35,1.15);
  }
  camera.updateMatrixWorld();
  return camera;
}
