// Browser-only bench. Bundling serves source modules, no simulation runs in Node.
const {buildSync}=require('esbuild');
exports.bench=(name)=>{
  const motion=name==='motion';
  const bundle=buildSync({entryPoints:['tools/snow-'+name+'-cases.js'],bundle:true,write:false,
    format:'iife',globalName:'snowQA',platform:'browser',target:'es2020',minify:true}).outputFiles[0].text;
  const buttons=motion?[
    ['旗门与雪包',{park:true}],['低负载全线',{park:true,full:true}],
    ['高速陡槽',{speed:true}],
    ['直坡与制动',{terrain:false}],['交互校准',{terrain:false,interaction:true}],['主线',{}],['双板五趟',{repeats:5,boards:['ski'],plans:['main']}],
    ['单板五趟',{repeats:5,boards:['snowboard'],plans:['main']}],
    ['双板分支',{boards:['ski'],plans:['black','blue','both']}],
    ['单板分支',{boards:['snowboard'],plans:['black','blue','both']}]
  ]:[['测量雪道',{}],['全程索道',{lifts:true}]];
  function view(spec,entry){
    const output=document.querySelector('pre'),h=document.querySelector('output');
    for(const [label,config] of spec){
      const b=document.createElement('button');b.textContent=label;
      b.onclick=()=>{
        h.textContent='执行中';output.textContent='';
        requestAnimationFrame(()=>setTimeout(async()=>{
          try{
            const t=performance.now();
            const report=await snowQA[entry](config);
            output.textContent=JSON.stringify(report,null,2);
            h.textContent='完成 '+label+' · '+Math.round(performance.now()-t)+' ms';
          }catch(e){output.textContent=String(e.stack||e);h.textContent='故障'}
        },0));
      };
      document.querySelector('div').appendChild(b);
    }
  }
  return '<!doctype html><meta charset="utf-8"><title>霁雪岭 · 浏览器校准</title><style>body{background:#ecf3f9;color:#103747;font:16px system-ui;margin:28px}button{padding:9px;margin:0 10px 14px 0}pre{white-space:pre-wrap}</style><h2>霁雪岭　浏览器校准</h2><div></div><output>就绪</output><pre></pre><script>'+
    bundle.replace(/<\/script/gi,'<\\/script')+';('+view+')('+JSON.stringify(buttons)+',"'+(motion?'runMotionCases':'run')+'")</script>';
};
