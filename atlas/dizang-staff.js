import {CatmullRomCurve3,Vector3} from 'three';
import {sides,cos,sin,PI,metal as m} from './gold-craft.js';
import {cast} from './gold-fabric.js';
import {tint} from './mesh.js';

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
// H051 and H054 show flat pierced straps. Keep the broad faces coplanar
// through a curl, with a small bevel where the strap turns into its edge.
function strap(k,at,points,detail,steps){
  const axis=new CatmullRomCurve3(points.map(([r,h,w])=>new Vector3(r,h,w)));
  const count=detail?steps:points.length*2;
  const path=axis.getPoints(count);
  const frame=path.map(({x,y,z},i)=>{
    const p=path[Math.max(i-1,0)],q=path[Math.min(count,i+1)];
    const dr=q.x-p.x,dy=q.y-p.y,length=Math.hypot(dr,dy);
    return {x,y,w:z,u:dy/length,v:-dr/length};
  });
  const rounded=x=>Math.sign(x)*Math.abs(x)**.462;
  cast(k,detail?12:6,count,(a,t,j,i)=>{
    const {x,y,w,u,v}=frame[i];
    const f=-w*rounded(sin(a));
    return at(x+u*f,y+v*f,.249*rounded(cos(a)));
  },(a,t)=>tint(m.raised,.761+.239*Math.abs(cos(a))-.115*Math.cos(2*PI*t)));
}
function carveStaff(base,detail){
  const {x,z}=grip;
  const spin=(rows,tone,n=detail?32:10)=>
    base.revolve(rows.map(([y,r])=>[y+floor,r,r,x,z]),tone,n);
  // Low bell at the end of the pole, narrow unadorned taper to the hand.
  spin([[-.88,1.51],[.15,1.52],[.4,1.41],[.71,1.44],[.84,1.25],
    [1.2,1.36],[1.31,1.21],[1.82,1.15],[2.46,1.21],[2.62,1],
    [4,.969],[6.73,.935],[12,.872],[54,.81],[94,.795],[96,.84],[97.1,.89]],m.hem);
  spin([[96.43,.85],[96.81,1.21],[97.54,1.29],[98.24,1.41],[99.21,1.18],[99.82,1.14],
    [100.62,1.07],[101.43,1.075],[103.01,1.215],[103.31,1.539],[103.92,1.766],
    [104.38,1.699],[104.82,1.393],[105.19,1.721],[105.73,1.945],[106.26,1.954],
    [106.82,1.719],[107.49,1.206],[108.17,1.033],[110.63,.986],[111.56,1.25],
    [112.58,1.52],[113.57,1.456],[114.37,.986],[114.98,.81],
    [115.36,.91],[115.57,1.31],[116.19,1.09],[116.86,.47],[117.26,.04]],m.silk);
  for(const [h,r,b] of [[.55,1.46,.14],[1.73,1.33,.13],[2.33,1.2,.135],
    [96.87,1.18,.16],[97.97,1.34,.13],[98.49,1.38,.152],[99.9,1.13,.17],
    [100.45,1.105,.163],[101,1.084,.173],[101.61,1.093,.178],[102.79,1.201,.143],
    [104.82,1.421,.12],[107.92,1.147,.141],[108.52,1.111,.175],[109.14,1.083,.169],
    [109.76,1.106,.184],[110.38,1.116,.174],[114.93,.936,.132],[115.61,1.29,.16]]){
    if(detail||b>=.18)base.ring(x,h+floor,z,r,b,m.raised,[PI/2,0,0],detail?27:9,detail?6:4);
  }
  // Four broad beaten-metal bands curl into two tiers of heart-shaped
  // openings around the spindle. The hanging loose rings sit ON the eyes.
  for(const sign of sides)for(const side of sides){
    const a=sign*(PI*.5+side*.617);
    const at=(r,h,s=0)=>[x+r*sin(a)+s*cos(a),floor+h,z+r*cos(a)-s*sin(a)];
    strap(base,at,[[1.24,98.44,.31],[2.53,98.07,.41],[3.99,98.92,.4],
      [4.37,100.08,.394],[4.045,101.51,.374],[2.94,102.45,.361],[1.07,102.61,.39]],detail,27);
    strap(base,at,[[1.043,102.48,.453],[2.721,102.98,.46],[4.403,104.806,.418],
      [5.496,107.566,.452],[5.579,109.32,.47],[4.794,110.891,.567],
      [3.432,111.26,.564],[2.663,110.52,.491],[2.898,109.632,.459],
      [3.59,109.894,.407]],detail,39);
    strap(base,at,[[4.35,111.02,.47],[4.019,112.836,.466],[3.121,114.083,.431],
      [2.223,114.389,.445],[1.126,113.731,.436]],detail,16);
    for(const j of detail?[-1,0,1]:[0]){
      const [X,Y,Z]=at(2.65+j*.307,96.72+j*.066);
      const turn=a+PI*.5+.131*j;
      base.ring(X,Y,Z,1.42,detail?.165:.42,j===0?m.silk:m.raised,
        [0,turn,0],detail?23:8,detail?6:4);
    }
  }
}
