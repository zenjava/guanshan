import {sides,stroke,cos,sin,PI,metal as m} from './gold-craft.js';

// The hand wraps the same axle as the long shaft. Heights below are in the
// statue's local frame. The shaft and its openwork head overhang the scalp,
// so they live in the unscaled pedestal mesh rather than the figure bounds.
export const grip={x:-10.24,y:60.12,z:13.2};
const floor=12;
export function staff(base,detail){
  // The bronze staff leans 3.6 degrees in the Jiuhua photographs. Apply
  // one rotation to the foot, turned shaft, openwork and loose rings.
  base.rotateZ(grip.x,floor+grip.y,PI/50,()=>carveStaff(base,detail));
}
function carveStaff(base,detail){
  const {x,z}=grip;
  const spin=(rows,tone,n=detail?32:10)=>
    base.revolve(rows.map(([y,r])=>[y+floor,r,r,x,z]),tone,n);
  // Low bell at the end of the pole, narrow unadorned taper to the hand.
  spin([[-.88,1.51],[.15,1.52],[.4,1.41],[.71,1.44],[.84,1.25],
    [1.2,1.36],[1.31,1.21],[1.82,1.15],[2.46,1.21],[2.62,1],
    [4,.969],[6.73,.935],[12,.872],[54,.81],[94,.795],[96,.84],[97.1,.89]],m.hem);
  spin([[96.43,.85],[96.81,1.41],[97.54,1.46],[98.24,1.61],[99.21,1.32],[99.82,1.55],
    [100.62,1.68],[101.43,1.3],[103.62,1.11],[104.06,1.66],[104.66,1.84],[105.62,1.46],
    [106.01,1.36],[107.29,1.12],[108.7,1.22],[109.71,1.67],[110.39,1.59],
    [111.2,1.21],[113.31,.77],[115.36,.91],[115.57,1.31],[116.19,1.09],[116.86,.47],[117.26,.04]],m.silk);
  for(const [h,r,b] of [[.55,1.46,.14],[1.73,1.33,.13],[2.33,1.2,.135],
    [96.87,1.36,.19],[97.97,1.54,.13],[98.49,1.53,.17],[99.9,1.5,.19],
    [100.34,1.66,.124],[101.19,1.63,.137],[101.53,1.52,.193],
    [103.48,1.33,.18],[104.51,1.84,.163],[104.99,1.78,.172],[106.15,1.39,.144],
    [106.7,1.31,.157],[107.25,1.24,.14],[109.64,1.63,.22],[110.46,1.58,.137],[115.61,1.29,.16]]){
    if(detail||b>=.18)base.ring(x,h+floor,z,r,b,m.raised,[PI/2,0,0],detail?27:9,detail?6:4);
  }
  // Four broad beaten-metal bands curl into two tiers of heart-shaped
  // openings around the spindle. The hanging loose rings sit ON the eyes.
  for(const sign of sides)for(const side of sides){
    const a=sign*(PI*.5+side*.617);
    const at=(r,h,s=0)=>[x+r*sin(a)+s*cos(a),floor+h,z+r*cos(a)-s*sin(a)];
    const vine=[[1.456,98.31],[2.52,98.02],[3.78,99.28],[4.43,101.16],
      [4.32,102.67],[2.85,105.12],[1.93,108.48],[2.16,111.31],[3.36,113.32],
      [3.46,114.42],[2.49,114.89],[1.36,114.26],[.66,113.01]];
    const leaf=[[1.49,100.69],[3.16,100.94],[4.31,102.43],[4.26,104.02],
      [3.39,105.47],[2.48,105.79],[2.04,105.17],[2.29,104.38],[2.97,104.51]];
    const band=[[1.03,108.19],[2.38,107.76],[3.7,109.67],[4.38,112.46],
      [3.88,113.98],[2.53,114.32],[1.32,113.51]];
    const strand=(pts,r,tone,steps)=>stroke(base,pts.map(([r,h])=>at(r,h)),r,tone,
      detail?9:5,detail?steps:pts.length,1.38);
    strand(vine,[.34,.326,.27,.33,.37,.232],m.raised,38);
    strand(leaf,[.34,.284,.24,.15],m.silk,22);
    strand(band,[.315,.278,.24,.31],m.hem,20);
    for(const j of detail?[-1,0,1]:[0]){
      const [X,Y,Z]=at(2.65+j*.307,96.72+j*.066);
      const turn=a+PI*.5+.131*j;
      base.ring(X,Y,Z,1.42,detail?.165:.42,j===0?m.silk:m.raised,
        [0,turn,0],detail?23:8,detail?6:4);
    }
  }
  if(detail){
    for(let i=0;i<12;i++){
      const a=i*PI/6;
      base.oval(x+.926*sin(a),floor+111.94,z+.926*cos(a),.312,1.29,.281,m.raised,a,8);
    }
  }
}
