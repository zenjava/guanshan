// Original short foley only. The AudioContext starts after a gesture.
export function readPref(k,def){
 try{return localStorage.getItem('guguchick.'+k)??def}catch{return def}
}
export function savePref(k,v){
 try{localStorage.setItem('guguchick.'+k,String(v));return true}catch{return false}
}
export class Sound {
 enabled=readPref('sound','1')!=='0';
 init(){
  if(!this.enabled)return;
  try{
   if(!this.ac){
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)return;
    const ac=this.ac=new AC();
    this.out=ac.createGain();this.out.gain.value=.55;this.out.connect(ac.destination);
    this.rustle=ac.createBuffer(1,Math.floor(ac.sampleRate*.59),ac.sampleRate);
    const a=this.rustle.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
   }
   if(this.ac.state==='suspended')this.ac.resume().catch(()=>{});
  }catch{}
 }
 toggle(){
  this.enabled=!this.enabled;savePref('sound',this.enabled?1:0);
  if(this.enabled)this.init();
  if(this.out)this.out.gain.setTargetAtTime(this.enabled?.55:0,this.ac.currentTime,.008);
  if(this.enabled)this.play('tap');
 }
 tone(a,b,dur,volume,delay=0,shape='sine'){
  const ac=this.ac,start=ac.currentTime+delay,env=ac.createGain(),osc=ac.createOscillator();
  osc.type=shape;osc.frequency.setValueAtTime(a,start);
  osc.frequency.exponentialRampToValueAtTime(b,start+dur*.82);
  env.gain.setValueAtTime(.0001,start);env.gain.exponentialRampToValueAtTime(volume,start+.007);
  env.gain.exponentialRampToValueAtTime(.0001,start+dur);
  osc.connect(env).connect(this.out);osc.start(start);osc.stop(start+dur+.01);
 }
 noise(hz,dur,level,delay=0){
  const ac=this.ac,start=ac.currentTime+delay,src=ac.createBufferSource(),env=ac.createGain(),filter=ac.createBiquadFilter();
  src.buffer=this.rustle;filter.type='bandpass';filter.frequency.setValueAtTime(hz,start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(110,hz*.32),start+dur);
  filter.Q.value=.66;
  env.gain.setValueAtTime(.0001,start);env.gain.exponentialRampToValueAtTime(level,start+.01);env.gain.exponentialRampToValueAtTime(.0001,start+dur);
  src.connect(filter).connect(env).connect(this.out);src.start(start);src.stop(start+dur);
 }
 play(name,v={}){
  if(!this.ac||!this.enabled)return;
  switch(name){
   case 'pickup':
    if(v.id==='bolt'){this.noise(2600,.18,.12);this.tone(266,1130,.27,.13,0,'triangle')}
    else{this.tone(488,1132,.17,.18);this.tone(1040,1470,.13,.102,.086)}
    break;
   case 'bounce':this.tone(149,752,.3,.27,0,'triangle');this.tone(347,230,.09,.156,.13);break;
   case 'tap': this.tone(580,327,.084,.23);break;
   case 'pull': this.tone(210+v.power*166,364+v.power*286,.082,.102,0,'triangle');break;
   case 'launch':this.tone(520,133,.24,.36,0,'triangle');this.noise(3300,.35,.143,.03);this.tone(1154,1422,.129,.115,.085);break;
   case 'impact':
    if((this.lastHit??-1)+.065>this.ac.currentTime)return;this.lastHit=this.ac.currentTime;
    if(v.kind==='paper'){this.noise(2900,.273,.36);this.noise(5600,.142,.193,.069);this.tone(171,59,.193,.27)}
    else if(v.kind==='wood'){this.tone(244,183,.2,.23);this.tone(107,66,.124,.285,.016)}
    break;
   case 'split':this.tone(590,1290,.135,.126);this.tone(770,1750,.148,.105,.046);break;
   case 'pierce':this.noise(4700,.152,.24);this.tone(1520,316,.164,.114,0,'triangle');break;
   case 'blast':this.tone(203,36,.35,.26);this.noise(970,.4,.37);this.tone(530,181,.176,.11,.052);break;
   case 'burst':if((this.lastTear??-1)+.064>this.ac.currentTime)return;this.lastTear=this.ac.currentTime;this.noise(1200,.32,.42);this.noise(3400,.39,.28,.098);this.tone(156,57,.39,.28);break;
   case 'land':this.tone(247,84,.183,.33);this.noise(752,.23,.26);break;
   case 'get':this.tone(592,1672,.22,.18);this.tone(1548,2023,.176,.108,.058);break;
   case 'won':this.tone(1026,1886,.164,.16);this.tone(1071,1538,.226,.135,.176);break;
   case 'lost':this.tone(348,188,.25,.156);break;
  }
 }
}

