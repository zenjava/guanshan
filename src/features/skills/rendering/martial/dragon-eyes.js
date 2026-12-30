// In the socket frame x points to the ear, y follows the brow, z is depth.
// The eyelids have their own surfaces; the shutter never scales the eyeball.
const {cos, sin, sqrt, PI, max} = Math;
const n=80, tx=.76/Math.hypot(.76,.65),tz=-.65/Math.hypot(.76,.65);
const norm=Math.hypot(.65,.76,.06),nx=.65/norm,ny=.06/norm,nz=.76/norm;
const len=Math.hypot(.76,.65);
const mix=(a,b,u)=>a+(b-a)*u;
function lens(x,y){
  const pupil=max(0,1-((x+.05)/.061)**2-((y+.012)/.06)**2);
  return .07+.137*(sqrt(max(0,1-(x/.164)**2-(y/.147)**2))-1)
    +(.01-.096*(x+.05))*pupil*pupil;
}
// Continuous corneal margin. At full closure both free edges pass the
// same line a little below centre. A narrow dark wet seam remains visible.
function margin(c,s){
  return .024*c-.004+(s>0?.050:.056)*s*(1-.26*c*c)*(1+.11*c);
}
const folds=[
  [0,0,'#190d09','#35140a'],[.023,.006,'#26130c','#5d2d0c'],
  [.058,.010,'#35150b','#d89538'],[.132,.011,'#8b3e10','#9a4b16'],
  [.201,.009,'#7a3108','#54210b'],[.28,.006,'#321200','#431a03'],
  [.35,.008,'#873404','#a7480a'],[.50,.017,'#ffb743','#e78c16'],
  [.61,.018,'#ffe296','#ffda86'],[.715,.014,'#c15c05','#dd6b17'],
  [.82,.009,'#823103','#97410d'],[.912,.001,'#4a1b03','#491402'],
  [1,-.035,'#331304','#260b05']
];
export function sculptEyes(g){
  for(const side of [-1,1]){
    const point=(x,y,z)=>[
      side*(.322+tx*x-nx*.06/len*y+nx*z),
      .148+len/norm*y+ny*z,
      .344+tz*x-nz*.06/len*y+nz*z
    ];
    // Cosine samples concentrate vertices at both tear ducts. The iris and
    // highlights are evaluated in optical space, independent of tessellation.
    g.grid(n,26,(u,v)=>{
      const c=-cos(u*PI),s=sin(u*PI),x=.1185*c;
      const y=mix(margin(c,-s),margin(c,s),v);
      return point(x,y,lens(x,y));
    },'#783414',{metal:0,rough:.19,glow:0,detail:6*side});
    for(const upper of [1,-1]){
      // Closed shape key. The vertex program slides this along the curved
      // glass, keeping the free edge inside the fixed outer orbital ridge.
      g.grid(n,14,(u,v)=>{
        const c=-cos(PI*u),s=upper*sin(PI*u),x=.1185*c,y=margin(c,s);
        return point(x,y,lens(x,y)+.0014);
      },(u,v)=>v<.068?'#210b07':v<.138?'#8d410f':v<.214?'#ffca67':
        v<.36?'#da7c1b':upper>0?'#ae570d':'#ce741a',
      {detail:upper*7,metal:.55,rough:.39,glow:0});
      g.grid(n,folds.length-1,(u,v)=>{
        const c=-cos(u*PI),s=upper*sin(u*PI),x=.1185*c,y=margin(c,s);
        const [w,d]=folds[Math.round(v*(folds.length-1))];
        return point(mix(x,.146*c,w),mix(y,.018*c+.094*s,w),
          lens(x,y)*(1-.985*w**2.3)+d*(1+.14*s));
      },(u,v)=>folds[Math.round(v*(folds.length-1))][upper>0?2:3],
      {metal:(u,v)=>v<.33?.13:.65,rough:.38,glow:0});
    }
  }
}
