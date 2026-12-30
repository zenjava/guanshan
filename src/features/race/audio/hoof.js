// Four landing phases match the canter clip sampled from ride-horse.js.
// The short, damped impact reuses the village effects bus and mute state.
const contacts=[.069,.214,.588,.727];
export function hoofbeats(audio){
  let impact,context;
  const voices=new Set();
  function sample(ctx){
    const b=ctx.createBuffer(1,Math.round(.135*ctx.sampleRate),ctx.sampleRate);
    const a=b.getChannelData(0);
    let state=97,rumble=0;
    for(let i=0;i<a.length;i++){
      const t=i/ctx.sampleRate;
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      rumble+=(state/2147483648-1-rumble)*.13;
      const thud=Math.sin(6.283*(141-283*t)*t)*.55*Math.exp(-38*t);
      a[i]=Math.min(1,t*1800)*(thud+rumble*1.51*Math.exp(-45*t));
    }
    return b;
  }
  function hit(before,h){
    if(h.speed<2||h.finish||audio.silent)return;
    const bus=audio.getActionBus?.();
    if(!bus)return;
    const {ctx,action}=bus;
    for(let foot=0;foot<contacts.length;foot++){
      const t=contacts[foot];
      const crossed=h.phase>=before?t>before&&t<=h.phase:t>before||t<=h.phase;
      if(!crossed||voices.size>=4)continue;
      if(context!==ctx){context=ctx;impact=sample(ctx)}
      const node=ctx.createBufferSource(),v=ctx.createGain();
      node.buffer=impact;node.playbackRate.value=(foot<2?1.05:.91)+.04*Math.sin(h.s);
      v.gain.value=(.06+h.speed*.005)*(foot%2?.76:1);
      node.connect(v).connect(action);voices.add(node);
      node.onended=()=>{node.disconnect();v.disconnect();voices.delete(node)};
      node.start();
    }
  }
  return {hit,stop(){for(const node of voices)node.stop();voices.clear()}};
}
