import { Color, Vector3 } from 'three';
import { profile } from '../strokes.js';

const { PI, cos, sin, min, max, exp, atan2 } = Math;
const tau = 2 * PI;
const V = (x, y, z) => new Vector3(x, y, z);
const C = s => new Color(s);
const sat = x => min(1, max(0, x));
function smooth(x) {
  x = sat(x);
  return x * x * (3 - 2 * x);
}
const gold = C('#ffba41'), fire = C('#ff7731'), ivory = C('#fff4b8');
const red = C('#d52613'), ink = C('#56202a');

// Four hand-cut glyphs in the order of a square seal, right column first.
// Looking up at the die reverses them. The same punches print right-reading
// on the ground, with no font lookup or texture allocation during a cast.
const glyphs = [
  // 打
  [[1,3,4.6,3],[2.8,1,2.8,9,1.4,9],[1,6.8,4.4,5.1],[5,1.6,9.6,1.6],[7.5,1.6,7.5,9,5.3,9]],
  // 神
  [[1.7,.5,2.6,1.5],[.6,2.6,3.8,2.6,2,5.2,.4,6.6],[2.3,5,2.3,9.6],[2.4,5,3.8,6.4],
    [4.8,2.4,9.3,2.4,9.3,7.4,4.8,7.4,4.8,2.4],[4.8,4.9,9.3,4.9],[7,.4,7,9.6]],
  // 金
  [[.6,3.5,5,.6,9.4,3.5],[2.8,3.7,7.2,3.7],[1,5.5,9,5.5],[.6,9,9.4,9],[5,3.7,5,9],
    [1.8,6.7,2.9,8],[8.2,6.7,7.1,8]],
  // 印
  [[4.3,.8,1,1.8,1,7.9,4.3,7.1],[1,4.6,4,4.6],[5.6,9.5,5.6,1.5,9,1.5,9,7.5,7.6,7.5]],
];
function carve() {
  const cuts = [];
  function cut(x, z, u, v, half) {
    const scale = half / Math.hypot(u - x, v - z);
    const dx = (u - x) * scale, dz = (v - z) * scale;
    cuts.push([x-dx-dz,z-dz+dx, x-dx+dz,z-dz-dx, u+dx+dz,v+dz-dx, u+dx-dz,v+dz+dx]);
  }
  for (const r of [1.035, .967]) {
    const w = r > 1 ? .025 : .013;
    for (const k of [-1, 1]) {
      cut(-r,k*r,r,k*r,w);
      cut(k*r,-r,k*r,r,w);
    }
  }
  cut(-.94,0,.94,0,.014);
  cut(0,-.94,0,.94,.014);
  glyphs.forEach((paths, i) => {
    const ox = i < 2 ? .036 : -.925, oz = i % 2 ? .036 : -.925;
    for (const p of paths) for (let j=2; j<p.length; j+=2) {
      cut(ox+p[j-2]*.089,oz+p[j-1]*.089,ox+p[j]*.089,oz+p[j+1]*.089,.034);
    }
  });
  return cuts;
}

// The freeform knob needs visibility sorting. The stepped plinth is convex
// per tier, so its repoussé and enamel can be drawn in their authored order.
function sculpt() {
  const base = [], handle = [];
  const metal = ['#491e0e','#9a4812','#db7d1e','#fbb635','#ffdf72','#fff5bf'];
  const jade = ['#121525','#143135','#145354','#308779','#93f7bc','#e1fff4'];
  const ruby = ['#350e1b','#661219','#a01b10','#ed341e','#ff853f','#ffefaa'];
  const palettes = [metal,jade,ruby].map(colors => {
    const paint = colors.map(C);
    return Array.from({length:96}, (_,i) => {
      const f = i * 4.999 / 95, j = Math.floor(f);
      return paint[j].clone().lerp(paint[j+1],f-j);
    });
  });
  function plate(list,a,b,c,d,mat=0,polish=0) {
    const n = V().subVectors(c,a).cross(V().subVectors(d,b)).normalize();
    const mid = V().copy(a).add(b).add(c).add(d).multiplyScalar(.25);
    list.push({a,b,c,d,n,mid,palette:palettes[mat],polish});
  }
  // Flared foot, stepped mouldings, dark peacock enamel and a chased lip.
  const rows = [
    // y, half-width, metal of the lower band, exposure
    [0,1.09],[.048,1.148,2,.04],[.081,1.17,0,.22],[.139,1.17,0,.03],
    [.176,1.108,0,.11],[.205,1.11,0,-.15],[.23,1.13,0,.18],[.257,1.102,0,-.1],
    [.565,1.102,1,-.02],[.596,1.142,0,-.16],[.63,1.154,0,.17],
    [.682,1.154,0,.02],[.71,1.126,0,.21],[.721,1.075,0,-.12],
    [.755,1.031,0,.02],[.81,.835,0,.08],[.815,.78,1,-.12],[.85,.743,0,.17],[.852,0,0,-.09],
  ];
  for (let face=0; face<4; face++) {
    const th = face * PI/2, co = cos(th), si = sin(th);
    const point = (x,y,z) => V(co*x+si*z,y,co*z-si*x);
    function row(y,w) {
      const r = w * .112, s = w-r;
      const out = [point(-s,y,w)];
      for(let i=0; i<=3; i++) out.push(point(s+r*sin(i*PI/6),y,s+r*cos(i*PI/6)));
      return out;
    }
    let low = row(rows[0][0], rows[0][1]);
    for(let j=1;j<rows.length;j++) {
      const [y,w,mat,shine] = rows[j], high=row(y,w);
      for(let k=0;k<4;k++) plate(base,low[k],low[k+1],high[k+1],high[k],mat,shine);
      low=high;
    }
    // A pair of opposed hooked clouds around the red lozenge on each side.
    // The gold arrises and dark lower cuts are actual raised profile strips.
    for (const k of [-1,1]) {
      const path = [.175,.41, .305,.295, .875,.295, .955,.371, .955,.52,
        .662,.52, .662,.399, .817,.399, .817,.448];
      const path2 = [.636,.369, .43,.369, .43,.471, .537,.471, .537,.521, .31,.521, .219,.45];
      for(const p of [path,path2]) for(let j=2;j<p.length;j+=2) {
        const x=k*p[j-2], y=p[j-1], u=k*p[j], v=p[j+1];
        const t=.021/Math.hypot(u-x,v-y), dx=(u-x)*t, dy=(v-y)*t;
        const a=point(x-dx,y-dy,1.134), b=point(u+dx,v+dy,1.134);
        plate(base,a,b,point(u+dx-dy,v+dy+dx,1.103),point(x-dx-dy,y-dy+dx,1.103),0,.12);
        plate(base,b,a,point(x-dx+dy,y-dy-dx,1.103),point(u+dx+dy,v+dy-dx,1.103),0,.02);
      }
      for(let j=0;j<7;j++) {
        const x=k*(.116+j*.129);
        plate(base,point(x-.054,.756,1.031),point(x+.054,.756,1.031),
          point(.79*x,.807,.85),point(.79*x,.807,.85),0,-.15);
      }
    }
    const center = point(0,.41,1.207);
    for(let j=0;j<8;j++) {
      const lo=tau*j/8, hi=tau*(j+1)/8;
      const stone=(a,r,h)=>point(.18*r*cos(a),.41+.147*r*sin(a),h);
      const a=stone(lo,.74,1.164), b=stone(hi,.74,1.164);
      plate(base,stone(lo,1,1.11),stone(hi,1,1.11),b,a,0,.18);
      plate(base,a,b,center,center,2,.07);
    }
  }
  function surface(m,n,at,material,gloss) {
    let prev;
    for(let i=0;i<=m;i++) {
      const row=[];
      for(let j=0;j<=n;j++) {
        row.push(at(i/m,j*tau/n));
        if(i && j) plate(handle,prev[j-1],prev[j],row[j],row[j-1],material,gloss(i,j));
      }
      prev=row;
    }
  }
  function orb(x,y,z,rx,ry,rz,mat=0,m=5,n=8,shine=0) {
    surface(m,n,(t,a)=>{
      const phi=PI*(t-.5);
      return V(x+rx*cos(phi)*sin(a),y+ry*sin(phi),z+rz*cos(phi)*cos(a));
    },mat,()=>shine);
  }
  // Two opposing coiled dragons form a hollow bridge. The ring sections
  // swell at the collar and narrow beneath the jaws. No screen-facing art.
  for(const k of [-1,1]) {
    surface(15,12,(t,a)=>{
      const angle=.08+t*1.052;
      const r=.168+.034*cos(t*PI*3)+.018*cos(10*PI*t);
      return V(k*cos(angle)*(.662+r*cos(a)),.803+sin(angle)*(.76+r*cos(a)),-k*.91*r*sin(a));
    },0,(i,j)=>i%3===2 ? -.11 : j===1||j===12 ? .12 : .035);
    for(let i=0;i<5;i++) {
      const f=.111+i*.186, x=k*.799*cos(f), y=.809+.895*sin(f);
      orb(x,y,0,.069,.079,.089,1,4,6,.08);
    }
    orb(.422*k,1.532,0,.245,.203,.239,0,7,12);
    orb(.26*k,1.492,0,.155,.093,.171,0,5,10,.09);
    orb(.25*k,1.387,0,.14,.046,.148,0,4,8,-.06);
    for(const sign of [-1,1]) {
      orb(.341*k,1.59,.205*sign,.065,.061,.035,1,4,8,-.09);
      orb(.329*k,1.596,.23*sign,.029,.029,.018,2,4,6,.22);
      orb(.396*k,1.662,.168*sign,.136,.043,.058,0,4,8,.1);
      surface(6,6,(t,a)=>{
        const r=.073*(1-t*t);
        return V(k*(.49+.29*t+r*sin(a)),1.632+.26*t-.086*sin(PI*t),
          sign*(.089+.07*t)+r*cos(a)*k);
      },0,()=>.105);
    }
  }
  orb(0,1.499,0,.141,.141,.141,2,7,12,.14);
  return { base, handle, cuts:carve() };
}

let die;
export default function ziya({add,beam,polar,tint,glow,camera,right,up}) {
  const A=V(), B=V(), D=V(), E=V(), P=V(), Q=V(), origin=V(), eye=V(), half=V();
  const light=V(-.48,.78,.39).normalize();
  let co, si, scale, heads, order;
  const world = (out,x,y,z) => out.set(origin.x+scale*(x*co+z*si),
    origin.y+scale*y,origin.z+scale*(z*co-x*si));
  const vertex = (out,p) => world(out,p.x,p.y,p.z);
  function project(center,yaw,y,size) {
    origin.copy(center);
    origin.y+=y;
    scale=size; co=cos(yaw); si=sin(yaw);
  }
  function drawFace(face,alpha,flash) {
    const {a,b,c,d,n,palette,polish}=face;
    const nx=n.x*co+n.z*si,nz=n.z*co-n.x*si;
    const ndl=nx*light.x+n.y*light.y+nz*light.z;
    const spec=max(0,nx*half.x+n.y*half.y+nz*half.z);
    const value=.36+.255*ndl+.095*n.y+polish+.33*spec**17+flash*.16;
    const j=Math.round(95*sat(value));
    // A slight gradient across even the flat faces keeps the sidewall
    // legible at distance. Only the narrow arrises turn white.
    tint.gouraud(vertex(A,a),vertex(B,b),vertex(D,c),vertex(E,d),
      palette[max(0,j-6)],palette[j],palette[min(95,j+6)],palette[j],alpha);
  }
  function print(opacity,ground) {
    const y=ground ? 0 : -.005;
    for(let i=0;i<die.cuts.length;i++){
      const s=die.cuts[i];
      world(A,s[0],y,s[1]); world(B,s[2],y,s[3]); world(D,s[4],y,s[5]); world(E,s[6],y,s[7]);
      tint.quad(A,B,D,E,i<8?ivory:gold,opacity);
      if(ground)glow.quad(A,B,D,E,fire,.26*opacity);
    }
  }
  function knob(alpha,impact) {
    const {handle}=die;
    if(eye.y < .02 && max(Math.abs(eye.x),Math.abs(eye.z)) < 1.2) return;
    // A bounded bucket pass replaces a full face sort and gives the open
    // arch a proper back/front order in the shared non-depth-writing stream.
    const inv = 53 / max(.001,eye.length());
    heads.fill(-1);
    for(let i=0;i<handle.length;i++){
      const f=handle[i];
      if(f.n.dot(eye)<=f.n.dot(f.mid)) continue;
      const bin=128+Math.round(f.mid.dot(eye)*inv);
      order[i]=heads[bin];heads[bin]=i;
    }
    for(let i=0;i<256;i++) for(let j=heads[i];j>=0;j=order[j]) drawFace(handle[j],alpha,impact);
  }
  function show(alpha,impact) {
    const x=(camera.position.x-origin.x)/scale, z=(camera.position.z-origin.z)/scale;
    eye.set(x*co-z*si,(camera.position.y-origin.y)/scale,x*si+z*co);
    half.subVectors(camera.position,origin).normalize().add(light).normalize();
    const {base}=die;
    // Put the arch behind the shoulders on a low-angle view. The projecting
    // vermilion face must occlude both the enamel and the knob from below.
    if(eye.y<.852) knob(alpha,impact);
    for(let i=0;i<base.length;i++) {
      const f=base[i];
      if(f.n.dot(eye)>f.n.dot(f.mid)) drawFace(f,alpha,impact);
    }
    if(eye.y>=.852) knob(alpha,impact);
    if(eye.y<0) {
      tint.gouraud(world(A,-1.09,0,-1.09),world(B,1.09,0,-1.09),
        world(D,1.09,0,1.09),world(E,-1.09,0,1.09),ink,red,ink,red,alpha);
      print(alpha,false);
    }
  }
  function card(pos,w,h,hue,fade,shape) {
    A.copy(pos).addScaledVector(right,-w).addScaledVector(up,-h);
    B.copy(pos).addScaledVector(right,w).addScaledVector(up,-h);
    D.copy(pos).addScaledVector(right,w).addScaledVector(up,h);
    E.copy(pos).addScaledVector(right,-w).addScaledVector(up,h);
    glow.quad(A,B,D,E,hue,fade,fade,shape);
  }
  function contact(at,yaw,radius,t,fade) {
    const run=sat(t/.31), front=1-(1-run)**3;
    // Cinnabar ink stays put while the pressure front passes the corners.
    project(at,yaw,.047,1+.055*smooth(t/.055));
    tint.gouraud(world(A,-1.09,0,-1.09),world(B,1.09,0,-1.09),
      world(D,1.09,0,1.09),world(E,-1.09,0,1.09),red,ink,red,ink,fade*.78);
    print(fade,true);
    for(let j=0;j<12;j++){
      const angle=yaw+j*tau/12+.094*sin(j*7.4);
      const end=radius*(.823+.176*cos(8.51*j));
      const start=1.13/max(Math.abs(cos(angle-yaw)),Math.abs(sin(angle-yaw)));
      const r=start+(end-start)*front;
      polar(P,at,angle,start,.05);
      for(let k=1;k<=4;k++) {
        const rr=start+(r-start)*k*.25;
        polar(Q,at,angle+.065*front*sin(7*k+j*11),rr,.061);
        beam(P,Q,.062-.011*k,k<3?fire:gold,fade*.85,fade*.56,false);
        P.copy(Q);
      }
      if(run<1){
        const ff=(1-run)*fade;
        polar(A,at,angle-.152,r,.055);
        polar(B,at,angle+.12,r,.059);
        polar(D,at,angle+.105,r-.14,.14+.28*ff);
        polar(E,at,angle-.12,r-.18,.12+.21*ff);
        tint.quad(A,B,D,E,gold,.48*ff,0);
        beam(A,B,.051,ivory,ff,.37*ff);
      }
    }
    // Dust is supplied by shared accents. These are independently spinning
    // splinters and gold filings, in metres under ordinary gravity.
    for(let i=0;i<38;i++){
      const s=t-(i%5)*.007;
      if(s<=0) continue;
      const angle=i*2.39996+yaw, lift=2.47+1.43*sin(47.6*i);
      const height=.064+lift*s-4.905*s*s;
      if(height<0)continue;
      const flight=sat((.34+lift/9.81)*1.23), speed=(radius-1.2)*(.55+.27*cos(14*i));
      const r=1.04+speed*(1-exp(-4.78*s));
      polar(P,at,angle,r,height);
      if(i%3){
        const dt=max(0,s-.043);
        polar(Q,at,angle,1.04+speed*(1-exp(-4.78*dt)),.064+lift*dt-4.905*dt*dt);
        beam(Q,P,.021+.017*flight,i%2?gold:ivory,0,fade);
      }else{
        const spin=16*s+i, size=(.053+.025*cos(i*15))*fade;
        polar(A,P,angle,size*cos(spin),size*sin(spin));
        polar(B,P,angle+1.57,size*.54,-size*.38);
        polar(D,P,angle,-size*cos(spin),-size*sin(spin));
        polar(E,P,angle-1.57,size*.48,size*.35);
        tint.gouraud(A,B,D,E,ivory,fire,ink,gold,fade);
      }
    }
  }
  return (skill,from,to,cue,zones) => {
    die ??= sculpt();
    heads ??= new Int16Array(256);
    order ??= new Int16Array(die.handle.length);
    const at=zones?.[0]?.origin??to, radius=zones?.[0]?.radius??skill.radius;
    const yaw=atan2(from.x-at.x,from.z-at.z);
    add(cue.duration,()=>{
      const {age,delay,charge,travel:u,fade,impact}=cue;
      const t=age-delay;
      if(t>=0) contact(at,yaw,radius,t,fade);
      const opacity=fade*smooth(age/.057)*(1-smooth((t-.092)/.218));
      if(opacity<.001)return;
      // The last point of the accelerating fall belongs to the real damage
      // pulse. A low, dissipative rebound cannot trigger a second strike.
      const bounce=sat(t/.145);
      const h=.059+(.84+.16*charge)*5.36*(1-u*u)+.32*bounce*(1-bounce);
      const turn=yaw+.54*(1-u)**2+.26*(1-charge);
      const size=.57+.43*charge;
      project(at,turn,h,size);
      const alpha=opacity*smooth((camera.position.distanceTo(origin)-.32)/1.47);
      if(alpha<.001)return;
      if(u<1) {
        for(let j=0;j<4;j++){
          const angle=turn+PI/4+j*PI/2;
          const r=1.47*size;
          polar(P,origin,angle,r,.13);
          polar(Q,origin,angle+.18,r*1.03,.86+u*2.27);
          beam(P,Q,.105,gold,alpha*(.24+.6*u),0);
          polar(P,origin,angle-.038,r+.059,.31);
          polar(Q,origin,angle+.132,r+.168,1.22+u*2.52);
          beam(P,Q,.027,ivory,alpha*(.34+.58*u),0,false);
        }
        if(!cue.hostile){
          const focus=.12+.55*u*u;
          const rad=1.64+1.25*(1-u)**2;
          for(let i=0;i<4;i++){
            const th=yaw+i*PI/2+PI/4;
            polar(P,at,th,rad,.04);
            polar(A,P,th+2.34,.42,.011);
            polar(B,P,th-2.34,.42,.011);
            beam(P,A,.052,gold,focus*alpha,0);
            beam(P,B,.052,gold,focus*alpha,0);
          }
        }
      }
      show(alpha,impact);
      const streak=alpha*(.33+.59*sin(age*13)**8);
      const pearlVisible=smooth((Math.hypot(eye.x,eye.z)*.61+eye.y-1.49)*2);
      if(pearlVisible>.01) {
        world(P,0,1.5,0);
        card(P,.36,.36,fire,.54*alpha*pearlVisible,profile.bloom);
        card(P,.47,.053,ivory,streak*pearlVisible,profile.glint);
      }
      world(P,-1.042,.67,1.114);
      card(P,.48,.064,ivory,streak,profile.glint);
    });
  };
}
