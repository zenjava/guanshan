// Camera motion lives on the village's render clock. In particular we do not
// allocate a renderer, request another frame or read depth per pointer event.
const length = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const ease = t => t*t*(3-2*t);
const mix = (a,b,t) => a+(b-a)*t;
const deg = Math.PI/360;
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));

function orbit({eye,target,fov}) {
  const r=length(eye,target);
  return {target,r,yaw:Math.atan2(eye[0]-target[0],eye[2]-target[2]),
    pitch:Math.asin(clamp((eye[1]-target[1])/r,-1,1)),size:Math.tan(fov*deg)};
}

function passage(start,end) {
  const a=orbit(start),b=orbit(end);
  const angle=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
  // Stay in the same clear corridor. For a large change of viewpoint
  // (flower to aerial, for instance), avoid passing through the canopy.
  if (Math.abs(angle)>.65||Math.abs(b.pitch-a.pitch)>.62||
      length(start.target,end.target)>.38*Math.max(a.r,b.r)||
      length(start.eye,end.eye)>6.5) return null;
  const eye=[0,0,0],target=[0,0,0],factor=b.r/a.r;
  return t => {
    const r=a.r*factor**t,yaw=a.yaw+angle*t,pitch=mix(a.pitch,b.pitch,t);
    for(let i=0;i<3;i++)target[i]=mix(a.target[i],b.target[i],t);
    eye[0]=target[0]+r*Math.sin(yaw)*Math.cos(pitch);
    eye[1]=target[1]+r*Math.sin(pitch);
    eye[2]=target[2]+r*Math.cos(yaw)*Math.cos(pitch);
    return {eye,target,fov:Math.atan(mix(a.size,b.size,t))/deg};
  };
}

export function plantCamera(focus,dolly,read) {
  let current,motion,veil,remaining=0,x=0,y=0;
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
  function cancel() {
    remaining=0;
    current=motion=null;
    if(veil)veil.hidden=true;
  }
  function apply(view,intermediate=false) {
    current=view;
    focus(view.eye,view.target,view.fov,intermediate);
  }
  function frame(view,transition,shutter) {
    const start=current||(transition&&read?.());
    cancel();
    veil=shutter;
    if(!transition||!start||start===view||reduce.matches)return apply(view);
    const path=passage(start,view);
    motion={start,end:view,path,elapsed:0,duration:path ? .48 : .33};
  }
  function zoom(factor,u,v) {
    if(!Number.isFinite(factor)||factor<=0||factor===1)return;
    if(motion)cancel();
    current=null;
    if(reduce.matches)return dolly(factor,u,v);
    const delta=Math.log(factor);
    // Keep a single depth pick as the fingers drift a few pixels. A real
    // change of pointer target or direction starts a fresh gesture.
    if(!remaining||delta*remaining<0||(x-u)**2+(y-v)**2>22**2){
      x=u;y=v;remaining=0;
    }
    remaining=clamp(remaining+delta,-2.15,2.15);
  }
  function update(dt) {
    if(motion){
      const m=motion;
      const t=(m.elapsed+=dt)/m.duration;
      if(t>=1){
        cancel();
        return apply(m.end);
      }
      if(m.path)return apply(m.path(ease(t)),true);
      // A short optical pull and dip to green separate distant sites. Move
      // only the lens on each side of the cut; never traverse hidden geometry.
      const lift=ease(Math.min(1,2.5*Math.min(t,1-t)));
      veil.hidden=false;
      veil.style.opacity=String(lift);
      const v=t<.5?m.start:m.end;
      apply({eye:v.eye,target:v.target,fov:v.fov*(1+lift*.095)},true);
    }else if(remaining){
      const amount=remaining*(1-Math.exp(-dt/.066));
      const step=Math.abs(remaining-amount)<.0008?remaining:amount;
      remaining-=step;
      if(step)dolly(Math.exp(step),x,y);
    }
  }
  return {frame,zoom,update,cancel};
}
