import {openAudio} from './audio-context.js';

const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function createMixer(canPlay){
 const ctx=openAudio({latencyHint:'interactive'});
 const loops={},samples={},trim={},voices=new Set(),scheduled=new Set(),levels=new Float32Array(256);
 const master=ctx.createGain(),environment=ctx.createGain(),action=ctx.createGain();
 const analyser=ctx.createAnalyser();analyser.fftSize=256;const limiter=ctx.createDynamicsCompressor();
 limiter.threshold.value=-12;limiter.knee.value=9;limiter.ratio.value=8;limiter.attack.value=.004;limiter.release.value=.22;
 master.gain.value=0;
 environment.connect(limiter);action.connect(limiter);limiter.connect(master).connect(analyser).connect(ctx.destination);
 function seam(buffer){
   const fade=Math.round(.61*buffer.sampleRate),length=buffer.length-fade;
   const out=ctx.createBuffer(buffer.numberOfChannels,length,buffer.sampleRate);
   for(let j=0;j<buffer.numberOfChannels;j++){
     const src=buffer.getChannelData(j),dst=out.getChannelData(j);
     dst.set(src.subarray(fade));
     for(let n=0;n<fade;n++){
       const a=n/(fade-1)*Math.PI*.5;
       dst[length-fade+n]=src[length+n]*Math.cos(a)+src[n]*Math.sin(a);
     }
   }
   return out;
 }
 function graph(name,bus,repeat=false){
   const source=ctx.createBufferSource(),gain=ctx.createGain(),panner=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
   source.buffer=samples[name];source.loop=repeat;
   filter.type='lowpass';filter.Q.value=.48;filter.frequency.value=15800;
   gain.gain.value=0;
   source.connect(filter).connect(panner).connect(gain).connect(bus);
   return {source,gain:gain.gain,pan:panner.pan,cut:filter.frequency,filter};
 }
 function setLoop(name,level,pan=0,cut=13500,rate=1,decay=.25){
   const n=loops[name],t=ctx.currentTime;
   n.gain.setTargetAtTime(level,t,decay);
   n.pan.setTargetAtTime(clamp(pan,-1,1),t,.17);
   n.cut.setTargetAtTime(clamp(cut,160,17000),t,.19);
   n.source.playbackRate.setTargetAtTime(rate,t,.16);
 }
 function play(name,bus,level,pan=0,rate=1,cut=14500,start=0,length,wait=0){
   if(voices.size>=24||level<=.001||!canPlay())return;
   const node=graph(name,bus),a=ctx.currentTime+wait;
   const dur=Math.min(length||Infinity,node.source.buffer.duration-start);
   if(dur<=.02)return;
   node.source.playbackRate.value=rate;
   node.pan.value=clamp(pan,-1,1);node.cut.value=cut;
   node.gain.setValueAtTime(0,a);
   node.gain.linearRampToValueAtTime(level,a+Math.min(.009,.1*dur));
   node.gain.setValueAtTime(level,a+dur*.82/rate);
   node.gain.linearRampToValueAtTime(0,a+dur/rate);
   node.source.onended=()=>{voices.delete(node);scheduled.delete(node);node.source.disconnect()};
   voices.add(node);
   node.source.start(a,start,dur);
   node.at=a;
   if(wait>0)scheduled.add(node);
   return node;
 }
 function mix(values,off){
   const t=ctx.currentTime;
   master.gain.setTargetAtTime(off?0:(values[0]/100)**1.5,t,.018);
   environment.gain.setTargetAtTime(values[1]/100,t,.035);
   action.gain.setTargetAtTime(values[2]/100,t,.035);
 }
 async function decode(name,bytes,loopable){
   const buffer=await ctx.decodeAudioData(bytes.buffer);
   samples[name]=loopable?seam(buffer):buffer;
   trim[name]=buffer.duration-samples[name].duration;
 }
 // Read a decoded recording at its original time, accounting for the loop seam.
 function sample(name,offset=0){
   const buffer=samples[name];
   if(buffer)return {buffer,offset:Math.max(0,offset-trim[name])};
 }
 function repeat(id,key,bus,bandpass=false,offset=0){
   const n=loops[id]=graph(key,bus,true);
   if(bandpass){n.filter.type='bandpass';n.filter.Q.value=.67}
   n.source.start(0,offset);
 }
 function updateScheduled(keep){
   for(const node of scheduled){
     if(ctx.currentTime>=node.at)scheduled.delete(node);
     else if(!keep){node.source.stop();scheduled.delete(node)}
   }
 }
 return {ctx,action,environment,mix,decode,sample,repeat,play,setLoop,updateScheduled,
   has:name=>!!samples[name], silenceLoops(){for(const id in loops)setLoop(id,0,0,450,1,.055)},
   stopVoices(){for(const node of voices)node.source.stop()},
   resume(){if(ctx.state!=='running')ctx.resume().catch(()=>{})},
   suspend(){ctx.suspend().catch(()=>{})},
   get count(){return Object.keys(loops).length},
   rms(){
     analyser.getFloatTimeDomainData(levels);
     return Math.sqrt(levels.reduce((a,x)=>a+x*x,0)/levels.length);
   }
 };
}
