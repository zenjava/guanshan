// Runs inside the streamed HTML while the loading illustration is visible.
module.exports=function open(targets){
  const screen=document.getElementById('loading');
  const studio=new URLSearchParams(location.search).get('portraits')==='1';
  const [url,integrity]=targets[+studio];
  screen.stage(.1,studio?'正在准备四山造像':'正在载入村庄');
  function load(attempt){
    const script=document.createElement('script');
    script.src=url+(attempt?(url.includes('?')?'&':'?')+'retry='+attempt:'');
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
  if(studio)return;
  const {terrain}=JSON.parse(document.getElementById('materials').textContent);
  // Hint only a few large initial requests. Asset reads use the same URL,
  // CORS mode and credentials so the browser can coalesce the responses.
  for(const [href] of terrain.slice(0,3)){
    const hint=document.createElement('link');
    hint.rel='preload';hint.as='fetch';hint.crossOrigin='anonymous';hint.href=href;
    document.head.append(hint);
  }
};
