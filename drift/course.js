// Metres, seconds and radians. +X is vehicle right at heading zero, -Z is forward.
export const HALF = 5.9;
export const STEP = 2;
export const clamp = (x,l,h)=>Math.max(l,Math.min(x,h));
const pi = Math.PI;
export function random(seed) {
  let n=seed|0;
  return ()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296;
}

// Switchbacks share the same centreline in both directions. Integrating the
// tangent gives a uniform horizontal arc-length grid, even on the tight turns.
export function course() {
  const rows=[], turns=[], rng=random(7621);
  let x=0,y=178,z=0,heading=pi/2,slope=.075;
  const append=(a)=>{
    const s=rows.length*STEP;
    const grade=clamp(.067+.029*Math.sin(s*.019)+.018*Math.cos(s*.037)+.010*Math.sin(s*.061),.022,.125);
    if (s) {
      const mid=(a+heading)*.5;
      x+=STEP*Math.sin(mid); z-=STEP*Math.cos(mid); y+=STEP*(grade+slope)*.5;
    }
    rows.push({s,x,y,z,a,g:grade,k:0,rx:Math.cos(a),rz:Math.sin(a)});
    slope=grade;heading=a;
  };
  const bend=(n,func)=>{for(let j=1;j<=n;j++)append(func(j/n))};
  append(heading);
  for(let pass=0;pass<26;pass++){
    const side=pass%2?-1:1, straight=side*pi*.5;
    const line=()=>straight;
    bend(pass===0?45:10,line);
    for(let j=0;j<3;j++) {
      const span=72+Math.floor(rng()*35),amp=(.42+rng()*.38)*(j%2===0?side:-side);
      const start=rows.length*STEP;
      // Smoothly unwind the wheel before the next complex. The positive and
      // negative halves have equal area, keeping adjacent slopes separated.
      bend(span,t=>straight+amp*Math.sin(2*pi*t)*Math.sin(pi*t));
      turns.push({s:start+span*.24,side:Math.sign(amp),hairpin:false},
        {s:start+span*.78,side:-Math.sign(amp),hairpin:false},
        {s:start+span*1.5,side:Math.sign(amp),hairpin:false});
      bend(6+Math.floor(rng()*10),line);
    }
    bend(pass===25?45:16,line);
    if(pass===25)break;
    const radius=23+rng()*13,n=Math.round(pi*radius/(STEP*.8));
    const start=rows.length*STEP;
    // The first step is already on the curvature ramp. Keep both exact
    // endpoints so downhill arrows, speed advice and roadside marks agree.
    const enter=start-STEP,end=enter+n*STEP;
    turns.push({s:start+5,side:-side,hairpin:true,enter,end,
      speed:Math.round(3.6*Math.sqrt(9.4*(end-enter)*.8/pi))});
    // Linear ramps in curvature at both ends of the 180 degree bend.
    bend(n,t=>straight-side*pi*(t<.2?t*t/.32:t>.8?1-(1-t)**2/.32:(t-.1)/.8));
  }
  const length=rows.at(-1).s;
  for(let i=1;i<rows.length-1;i++)rows[i].k=(rows[i+1].a-rows[i-1].a)/(2*STEP);
  // Build the approach hints once. Each side faces traffic arriving from
  // that end, and both directions use the same worn line through the apex.
  for(const turn of turns)if(turn.hairpin){
    for(let s=turn.enter-126;s<=turn.end+126;s+=STEP){
      const row=rows[s/STEP],distance=Math.max(turn.enter-s,s-turn.end);
      row.hairpin=turn;
      if(distance===80||distance===40)row.marker={distance,dir:s<turn.enter?1:-1};
      if(distance<=24){
        const t=clamp((s-turn.enter)/(turn.end-turn.enter),0,1);
        const wear=clamp(1-Math.max(0,distance)/24,0,1);
        row.rubber={
          centre:turn.side*(1.18-2.29*Math.cos(2*pi*t)),
          fade:wear*(.36+.1*Math.sin(s*.195)+.049*Math.cos(s*.391))
        };
      }
    }
  }

  function sample(s,dir=1,out={}) {
    const u=clamp((dir>0?s:length-s)/STEP,0,rows.length-1);
    const i=Math.min(Math.floor(u),rows.length-2),t=u-i,l=rows[i],r=rows[i+1];
    out.s=l.s+(r.s-l.s)*t;
    out.x=l.x+(r.x-l.x)*t;out.y=l.y+(r.y-l.y)*t;out.z=l.z+(r.z-l.z)*t;
    out.a=l.a+(r.a-l.a)*t+(dir<0?pi:0);
    out.g=(l.g+(r.g-l.g)*t)*dir;out.k=(l.k+(r.k-l.k)*t)*dir;
    out.rx=Math.cos(out.a);out.rz=Math.sin(out.a);
    return out;
  }
  return {sample,length,turns,rows};
}
