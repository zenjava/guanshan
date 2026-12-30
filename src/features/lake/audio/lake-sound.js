export function createLakeCues(audio){
  return function cue(name){
    const bus=audio.getActionBus();
    if(!bus)return;
    const {ctx,action}=bus;
    const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;
    const [a,b,d]=({cast:[187,445,.072],splash:[255,68,.21],bite:[891,560,.22],hook:[510,175,.1],
      lost:[242,83,.31],catch:[735,1290,.22],sonar:[480,393,.37]})[name]||[148,81,.22];
    osc.type='sine';osc.frequency.setValueAtTime(a,now);osc.frequency.exponentialRampToValueAtTime(b,now+d);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.124,now+.013);
    gain.gain.exponentialRampToValueAtTime(.0001,now+d);
    osc.connect(gain);gain.connect(action);osc.start(now);osc.stop(now+d+.01);
  }
}
