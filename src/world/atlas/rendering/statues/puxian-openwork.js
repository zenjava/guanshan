// H077 in docs/han-photo-study.md. The lower tier has an open ruyi crown,
// while H076 shows a different, embossed casting on the upper tiers.
import {PI,TAU,cos,sin,L,S,sides,stroke,profile,span,smooth as G} from './gold-craft.js';
import {tint} from './mesh.js';
import {gold as c} from './puxian-craft.js';

// Fill the space between the facing heads with a swept wave of engraved
// hair. Its ridges turn inward towards the join of each pair of faces.
export function sweptTemple(k,{y,s,R,N,az},detail){
  const quad=N===4;
  const a0=PI/N;
  const pose=(a,h,z)=>[s*z*sin(a),y+s*h,s*z*cos(a)];
  for(let i=0;i<N;i++){
    const base=az+i*2*a0;
    const Rad=R/s;
    const front=quad?Rad+6.49:Rad+5.86;
    const corner=quad?Rad+3.615:5.81;
    // The comb lines and the cast relief follow a single wave on either
    // side of the parting. A half-wave reaches the ear on both the
    // four-sided lower crowns and the wider back-to-back upper pair.
    const arch=w=>.28*sin(.5*PI*w)**2+.72*S(w,.128,1);
    const flow=(w,v)=>w*1.074+S(w,0,.49)*(.134*sin(v*PI)-.194*v);
    const groove=(t,v)=>{
      const H=Math.abs(t),bend=S(H,.48,.971);
      const low=(quad?8.863:9.124)-.203*H-3.03*bend+.051*cos(12.56*t);
      const height=L(low,10.197-.387*H,v);
      const alignment=flow(H,v);
      const comb=detail?.036*cos(TAU*13*alignment):0;
      const r=L(front,corner,arch(H))+
        (.053+.427*sin(v*PI))+.119*cos(PI*alignment*8.1)+comb;
      return pose(base+a0*t,height,r);
    };
    k.sheet(detail?99:14,detail?14:4,(u,v)=>groove(2*u-1,v),(u,v)=>
      tint(c.satin,.714+.243*v+.129*cos(TAU*13*flow(Math.abs(2*u-1),v))));
    if(!detail)continue;
    for(const sign of sides){
      const band=(w,row=0)=>{
        const bend=S(w,.456,.988);
        const h=9.026-3.391*bend+.057*cos(w*12.56)-row*.421;
        const radius=L(front,corner+.244,arch(w))+.163-.157*row;
        return pose(base+sign*a0*w,h,radius);
      };
      stroke(k,span(25,t=>band(t)),s*.152,c.middle,6,25);
      if(sign===1){
        // Meet the curved chain at the hairline on the shared lobe.
        const seam=base+a0,r=quad?8.477:5.52;
        const drop=t=>pose(seam,5.682-3.755*t,L(corner+.403,r,S(t,0,.97))+.143*sin(t*PI));
        stroke(k,span(12,drop),s*.089,c.satin,5,13);
        for(const t of [.048,.58,.718,.856])k.oval(...drop(t),.206*s,.219*s,.21*s,c.highlight,0,7);
      }
      // H077. Two pearl rows follow the forehead and turn as a pair
      // at the temples. The back halves sit inside the chased fillet.
      const count=s>.8?24:17;
      const rows=s>.8?2:1;
      for(let row=0;row<rows;row++){
        if(row)stroke(k,span(23,t=>band(t,row)),s*.118,c.middle,5,23);
        for(let z=0;z<count;z++){
          const t=(z+.5)/count,a=base+sign*a0*t;
          const [x,h,b]=band(t,row),r=s*(row?.196:.214);
          k.sheet(7,3,(u,v)=>{
            const ang=TAU*u,phi=1.626-.5*PI*v;
            const w=r*sin(phi)*sin(ang),d=r*cos(phi);
            return [x+w*cos(a)+d*sin(a),h+r*sin(phi)*cos(ang),b-w*sin(a)+d*cos(a)];
          },c.highlight,true);
        }
      }
    }
  }
}

const outline=profile([
  [0,7.19],[.102,6.482],[.207,6.086],[.315,5.328],
  [.384,4.805],[.443,5.182],[.53,4.65],[.62,4.105],
  [.68,3.872],[.773,4.211],[.866,3.727],[.931,4.148],[1,4.95]
]);
export function lace(k,tier,shell,sweep){
  const {az,N,s}=tier;
  const base=[
    [-.082,-.335,c.incised],[-.111,.068,c.middle],[.027,.23,c.edge],[.137,.195,c.satin],
    [.247,.063,c.middle],[.94,.073,c.satin],[1.106,.215,c.edge],[1.209,.154,c.satin],
    [1.304,.058,c.middle],[1.296,-.318,c.incised],[-.082,-.335,c.shaded]
  ];
  sweep(base.length-1,(a,v,j)=>shell(a,base[j][0],base[j][1]),(u,v)=>base[Math.round(v*(base.length-1))][2]);
  // Recess the inner cap. The outer filigree really has holes, including
  // through the backs of the side leaves.
  sweep(5,(a,v)=>{
    const [x,h,z]=shell(a,1.242,-.28);
    return [x*(1-v),h+1.41*sin(v*PI*.51),z*(1-v)];
  },c.shaded);
  sweep(1,(a,v)=>{
    const [x,h,z]=shell(a,0,-.09);
    return [x*(1-.62*v),h+1.56*v,z*(1-.62*v)];
  },c.satin,true);
  const scale=PI/40;
  const point=(phi,t,h,r)=>shell(phi+scale*t,h,r);
  for(let j=0;j<N;j++){
    const phi=az+j*TAU/N;
    const at=(t,h,r=0)=>point(phi,t,h,r);
    function line(path,width,d=.141,steps=19,tone=c.edge){
      const pos=path.map(([x,y,z=0])=>at(x,y,d+z));
      stroke(k,pos,typeof width==='number'?s*width:t=>s*width(t),tone,6,steps,1.07);
    }
    for(const side of sides){
      const strokeSide=(path,width,d,n,color)=>line(path.map(([x,h,z])=>[side*x,h,z||0]),width,d,n,color);
      line(span(30,t=>[side*t*10,outline(t)[1]]),.108,.225,40,c.highlight);
      strokeSide([[.09,7.12],[.156,6.506],[.601,5.634],[1.351,5.013],[1.445,4.497],[.938,4.06],
        [.444,4.385],[.59,4.857],[.87,4.704]],t=>.137+.082*sin(t*PI),.153,25);
      strokeSide([[.078,5.486],[.631,5.24],[1.012,4.125],[1.829,3.257],[1.721,2.151],[.778,1.282]],
        t=>.092+.137*sin(t*PI),.056,24,c.satin);
      strokeSide([[1.127,6.403],[2.098,5.487],[2.614,4.593],[2.413,3.961],[1.91,4.079],
        [1.858,4.634],[2.25,4.613]],.137,.242);
      strokeSide([[2.799,1.09],[3.01,1.864],[3.058,2.979],[3.842,3.717],[4.664,3.541],
        [4.746,2.862],[4.247,2.673],[4.004,2.941],[4.15,3.114]],.163,.081);
      strokeSide([[4.657,1.193],[5.398,2.173],[5.585,3.199],[5.129,4.494],[4.372,5.04],
        [3.645,4.475],[3.117,3.691],[2.369,3.188],[2.424,2.395],[2.91,2.323]],.155,.161,25,c.edge);
      strokeSide([[3.11,5.332],[3.735,4.535],[4.514,4.324],[4.746,3.66]],.124,.056,12);
      strokeSide([[6.672,1.17],[6.122,2.43],[6.391,3.952],[7.181,4.014],[7.48,3.029],[6.989,2.878],[6.96,3.34]],.133,.138);
      strokeSide([[6.505,1.235],[7.523,1.872],[8.304,2.808],[9.001,4.028],[9.657,4.661],[9.42,3.356],
        [8.796,2.56],[8.111,1.129]],.17,.151,22,c.satin);
      strokeSide([[9.94,1.156],[9.69,2.209],[9.169,2.867],[8.846,2.633],[8.89,2.211]],.111,.155,13);
    }
    // H077. Both pearl courses dip over the swept hair before coming
    // back up to the shared ear. Their wires sit inside the pearls.
    for(let layer=0;layer<2;layer++){
      const strand=t=>{
        const w=Math.abs(t);
        const dip=w<6.36?0:sin(PI*(w-6.36)/3.64)**2;
        return [t,.363+layer*.462-(layer?.544:.702)*dip,.128+.544*dip];
      };
      for(const side of sides)
        line(span(14,v=>strand(side*(6.36+3.64*v))),.061,0,14,c.satin);
      for(let i=-22;i<22;i++){
        const t=(i+.5)*10/22;
        k.oval(...at(...strand(t)),s*.211,s*.208,s*.214,c.edge,phi+t*scale,7);
      }
    }
    line(span(20,t=>[1.18*sin(TAU*t),2.667+1.263*cos(TAU*t)]),.182,.189,23,c.edge);
    line([[0,3.62],[0,4.126],[0,5.469]],.128,.128,7);
    k.oval(...at(0,2.7,.161),.91*s,.962*s,.328*s,c.satin,phi,16);
    for(let i=0;i<9;i++){
      const a=i*TAU/9;
      k.oval(...at(.542*sin(a),2.7+.624*cos(a),.478),.188*s,.357*s,.174*s,c.edge,[0,phi,-a],7);
    }
    k.oval(...at(0,2.72,.557),.359*s,.421*s,.238*s,c.highlight,phi,10);
    k.oval(...at(0,5.268,.151),.386*s,.478*s,.298*s,c.highlight,phi,9);
  }
}
