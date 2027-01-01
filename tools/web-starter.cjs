// Start transferring and decoding original assets as the program downloads.
// The application claims these same promises, including any retry or failure.
const {streamMaterials}=require('../src/world/graphics/scene-resources.js');
const screen=document.getElementById('loading');
const query=new URLSearchParams(location.search);
const studio=query.get('human')==='1'?2:Number(query.get('portraits')==='1');
const [url,integrity]=SCENE_TARGETS[+studio];
screen.stage(.1,studio===2?'正在装配数字人':studio?'正在准备四山造像':'正在载入村庄');
function load(attempt){
  const script=document.createElement('script');
  script.src=url+(attempt?'?retry='+attempt:'');
  script.integrity=integrity;
  script.fetchPriority='high';
  script.onerror=()=>{
    script.remove();
    if(attempt>=2)return screen.fail(new Error('主程序加载失败'));
    screen.stage(.13,'网络中断，正在重试');
    setTimeout(()=>load(attempt+1),attempt?1300:350);
  };
  document.head.append(script);
}
load(0);
if(!studio){
  const el=document.getElementById('materials');
  const {cloudSeed}=require('../src/world/weather/rendering/climate-cloud.js');
  screen.cloudSeed=cloudSeed;
  // Also release the helper when WebGL or the application fails before
  // the normal geometry job shutdown.
  const stop=()=>screen.geometryWorker?.terminate();
  window.addEventListener('guanshan:failed',stop,{once:true});
  window.addEventListener('guanshan:ready',()=>window.removeEventListener('guanshan:failed',stop),{once:true});
  try{
    const worker=new Worker(WORKER_URL);
    screen.geometryWorker=worker;
    worker.addEventListener('message',({data})=>{
      if(data.kind==='sky'){
        screen.cloudField=data;
        performance.mark('guanshan:clouds');
      }
    });
    worker.addEventListener('error',()=>{worker.terminate();screen.geometryWorker=null});
    worker.postMessage({kind:'sky',seed:cloudSeed});
    screen.earlyGeometry=require('../src/app/startup/geometry-queue.js').queueGeometry(screen);
  }catch{/* file, CSP or browser restrictions: use the in-thread path */}
  el.stream=streamMaterials(JSON.parse(el.textContent).terrain);
}
