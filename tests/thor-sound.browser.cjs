// Exercise the shipped graph with decoded project recordings, without changing
// the system output device. Inspect the onset and the first 120 ms of energy.
const {chromium} = require('playwright-core');
const {readFileSync} = require('node:fs');
const assert = require('node:assert/strict');
const {outputFiles} = require('esbuild').buildSync({
  entryPoints:['src/features/characters/audio/storm-sound.js'],
  bundle:true, write:false, format:'iife', globalName:'effects',
});
async function run(){
  const browser=await chromium.launch({args:['--mute-audio']});
  try {
    const page=await browser.newPage();
    await page.context().setOffline(true);
    await page.addScriptTag({content:outputFiles[0].text});
    const bytes=Object.fromEntries(['thunder','rain','wind'].map(key=>[
      key,readFileSync('assets/sound/'+key+'.mp3').toString('base64'),
    ]));
    const results=await page.evaluate(async bytes=>{
      const rate=44100;
      const measurements=[];
      for (const [distance,pan,thor] of [[12,-.78,'charge'],[180,.78,'cloud'],[12,-.78,'clear']]) {
        const ctx=new OfflineAudioContext(2,rate*4,rate);
        const samples={};
        for(const [key,data] of Object.entries(bytes)){
          samples[key]=await ctx.decodeAudioData(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
        }
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-12;limiter.knee.value=9;limiter.ratio.value=8;
        limiter.attack.value=.004;limiter.release.value=.22;
        limiter.connect(ctx.destination);
        const fx=effects.createStormSound({ctx,action:limiter,environment:limiter,sample:key=>({buffer:samples[key],offset:0})});
        const delay=distance/343;
        fx.strike({thor,distance,pan,delay});
        for(let i=0;i<30;i++)fx.strike({thor:'hit',distance,pan,delay});
        const voices=fx.voices;
        if(thor==='clear')fx.clear();
        const result=await ctx.startRendering();
        let first=Infinity,peak=0;
        const energy=[0,0];
        for(let c=0;c<2;c++){
          const data=result.getChannelData(c);
          for(let i=0;i<data.length;i++){
            const y=Math.abs(data[i]);
            peak=Math.max(peak,y);
            if(y>.0004)first=Math.min(first,i);
            if(i>=first && i<first+rate*.12)energy[c]+=y*y;
          }
        }
        measurements.push({distance,delay,energy,first:first/rate,peak,voices});
      }
      return measurements;
    },bytes);
    for(let i=0;i<2;i++){
      const r=results[i];
      assert(r.voices>=8 && r.voices<=12);
      assert(r.peak<.995 && r.peak>.01);
      assert(Math.abs(r.first-r.delay)<.025);
      assert(r.energy[i]>r.energy[1-i]*2);
    }
    assert(results[0].peak>results[1].peak);
    assert.equal(results[2].peak,0);
    console.log(JSON.stringify(results));
  } finally {
    await browser.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
