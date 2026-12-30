// This check runs only in the extension's isolated frame. It compares
// the same pose before/after a temporary sharp turn and a full scene redraw.
// Reading pixels serializes WebGL and is never used during frame sampling.
function rideProof(optimized,render,renderer,sun,stats) {
  let remaining=0,next=0;
  const gl=renderer.getContext(),sm=renderer.shadowMap;
  const cases=window.rideProofCases=[];
  window.requestRideProof=()=>{cases.length=0;remaining=6;next=0};
  const read=()=>{
    const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    return new Uint32Array(pixels.buffer);
  };
  const diff=(a,b)=>{
    let count=0,max=0;
    for(let i=0;i<a.length;i++)if(a[i]!==b[i]){
      count++;
      for(let j=0;j<24;j+=8)max=Math.max(max,Math.abs(((a[i]>>>j)&255)-((b[i]>>>j)&255)));
    }
    return [count,max];
  };
  return function draw(group,t,local,radius){
    if(!remaining||t<next)return optimized(group,t,local,radius);
    const angle=group.rotation.y;
    const {full,region}=stats;
    const run=local=>{
      sm.needsUpdate=true;
      optimized(group,t,local,radius);
      return read();
    };
    // Initial colour, static shadow plus current pose.
    const first=run(false);
    // Paint a different silhouette then return, with no intervening world
    // update. The cached packed depth must be fully restored under its tail.
    let other;
    try{
      group.rotation.y+=(remaining%2?1:-1)*1.21;
      other=run(true);
    }finally{group.rotation.y=angle}
    const restored=run(true);
    // Render all original objects again without the local optimizations.
    sm.needsUpdate=true;
    render();
    const reference=read();
    cases.push({pixels:first.length,heading:angle,passes:[stats.full-full,stats.region-region],
      alternate:diff(first,other),residue:diff(first,restored),full:diff(reference,first),
      size:sun.shadow.map.width,error:gl.getError()});
    remaining--;next=t+.22;
  };
}
module.exports=function attach(html){
  const fs=require('node:fs');
  const needle='drawArena=()=>ridge(camera,drawField);';
  const source=fs.readFileSync('src/main.js','utf8');
  if(!source.includes(needle))throw Error('Ride draw setup was not found');
  delete require.cache[require.resolve('./water-section.cjs')];
  const sections=require('./water-section.cjs');
  const entry=source.replace(needle,()=>needle+'\n  drawRide=('+rideProof+')(drawRide,render,renderer,sun,vehicleShadows.stats);'+
    '\n  if(new URLSearchParams(location.search).get("qa")?.startsWith("section-"))window.waterSection=('+sections+')(scene,terrain);');
  const bundle=require('esbuild').buildSync({stdin:{contents:entry,resolveDir:require('node:path').resolve('src'),sourcefile:'src/main.js'},
    bundle:true,write:false,minify:true,target:'es2020'}).outputFiles[0].text;
  const start=html.lastIndexOf('<script>'),end=html.indexOf('</script>',start);
  if(start===-1||end<0)throw Error('Cannot find application bundle');
  return html.slice(0,start+8)+bundle.replace('__LUNAR_MAP__',()=>fs.readFileSync('assets/lroc_color_2k.jpg').toString('base64'))
    .replaceAll('</script','<\\/script')+html.slice(end);
};
