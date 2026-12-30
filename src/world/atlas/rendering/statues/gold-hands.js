import {V,tint} from './mesh.js';
import {metal as g,stroke,mix,move,span,PI,TAU,cos,sin,L,S} from './gold-craft.js';
import {vessel,willow,lotus,staff,flamingSword,pearl,scripture} from './gold-symbols.js';

function basis(origin,direction,normal,sign){
  const y=V(...direction).normalize();
  const x=V().crossVectors(y,V(...normal)).normalize();
  const z=V().crossVectors(x,y).normalize();
  x.multiplyScalar(sign);
  return (a,b,c)=>[origin[0]+a*x.x+b*y.x+c*z.x,origin[1]+a*x.y+b*y.y+c*z.y,origin[2]+a*x.z+b*y.z+c*z.z];
}
function hand(k,w,s,mode,detail){
  const closed=mode==='grip',pinch=mode==='pinch';
  const p=closed?basis(w,[s,.21,.09],[0,0,1],-s):
    pinch?basis(w,[.09,1,.17],[.1,-.04,1],-s):basis(w,[-s,.105,.46],[0,1,0],-s);
  const palm=(u,v)=>{
    const a=u*TAU;
    const r=1.35+.59*S(v,0,.76)-1.32*S(v,.8,1);
    return p(sin(a)*r,v*3.91-.42,.94*cos(a)*(1-.41*v**4));
  };
  k.sheet(detail?12:7,detail?8:3,palm,g.skin);
  k.sheet(detail?12:7,1,(u,v)=>mix(palm(u,1),p(0,3.6,0),v),g.skin);
  for(let j=0;j<4;j++){
    const a=1.27-.837*j;
    const t=[6.64,6.93,6.63,6.11][j];
    let pts;
    if(closed)pts=[[a,2.69,-.21],[a,3.91,.221],[a,4.21,1.26],[a,3.82,2.09],[a,2.98,2.19]];
    else if(pinch&&j===0)pts=[[a,2.6,0],[1.42,4.56,.35],[1.29,5.25,1.32],[.92,5.21,2.12],[.68,4.98,2.27]];
    else pts=[[a,2.8,.02],[a*1.049,4.15,.084],[a*1.16,t-.94,pinch?.31:.74],[a*1.19,t-.19,pinch?.68:1.25],
      [a*1.21,t,pinch?.82:1.38]];
    const start=.48-.023*j;
    if(detail)stroke(k,pts.map(a=>p(...a)),[start,start-.04,start-.079,start-.128,.047],g.skin,8,11);
    else if(j===0||j===2)stroke(k,pts.map(a=>p(...a)),[.89,.69,.25],g.skin,4,4);
  }
  const thumb=closed?[[1,1,.34],[1.58,1.37,1.01],[1.73,1.88,1.96],[1.21,2.49,2.18],[.66,3.09,2.43]]:
    pinch?[[1.27,1,.19],[1.8,2.26,.91],[1.85,3.51,1.81],[1.38,4.23,2.38],[.76,4.94,2.37]]:
    [[1.21,.84,.05],[1.67,1.99,.51],[2.08,2.74,1.21],[2.27,3.55,1.57],[2.13,4.28,1.74]];
  stroke(k,thumb.map(a=>p(...a)),[.74,.63,.494,.43,.13],g.skin,detail?8:4,detail?11:4);
  return closed?p(0,3.09,1.28):pinch?p(.72,4.94,2.31):p(.02,3.24,.92);
}
function sleeve(k,w,el,s,kind,detail){
  const dye=kind===2&&s>0?g.brass:kind===0?g.silk:g.robe;
  const shoulder=[s*8,70.39,.14];
  const upper=(u,v)=>{
    const a=TAU*(u-.5),start=mix(el,shoulder,v);
    const r=4.57+.77*sin(PI*v)+.39*cos(7*a+v*12);
    const width=r*(.34+.66*S(v,0,.18)-.31*S(v,.88,1));
    return move(start,width*sin(a)+s*1.44*sin(v*PI),L(-4.87,3.18,v),1.16*width*cos(a));
  };
  k.sheet(detail?23:10,detail?21:7,upper,dye);
  k.sheet(detail?23:10,detail?4:2,(u,v)=>{
    const end=move(shoulder,-1.26*s,3.24,0);
    return move(mix(upper(u,1),end,v),0,.73*sin(PI*v),0);
  },dye);
  const normal=V(...w).sub(V(...el)).normalize(),offset=V(normal.z,0,-normal.x).normalize();
  const rise=normal.clone().cross(offset);
  const end=mix(el,w,.71);
  const fold=(u,v)=>{
    const a=TAU*(u-.5),h=sin(a);
    const point=mix(el,end,v);
    const r=4.12+.46*cos(7*a-4*v)+.38*sin(PI*v)+.12*sin(v*16);
    const ax=r*cos(a),up=r*h;
    const drop=(1-h)**2*(1.43+1.05*v+1.31*sin(v*PI)+.29*sin(a*8+2*v));
    return move(point,ax*offset.x+up*rise.x,-drop+up*rise.y,ax*offset.z+up*rise.z);
  };
  k.sheet(detail?32:10,detail?15:4,fold,(u,v)=>tint(dye,.89+.11*sin(6.91*u+1.46*v)));
  // The back of the sleeve closes around the bent elbow, including the
  // underside visible to visitors standing at the base of the figure.
  k.sheet(detail?32:10,detail?5:2,(u,v)=>mix(fold(u,0),
    move(el,-2.16*normal.x,-4.1,-2.16*normal.z),v),dye,true);
  const cuff=(u,v)=>mix(fold(u,1),mix(el,w,.61),v);
  k.sheet(detail?32:10,2,cuff,g.old);
  if(detail){
    for(const v of [1,.935,.87])
      stroke(k,span(32,t=>fold(t,v)),v===1?.329:.135,g.raised,6,43);
    for(const v of [.22,.56,.8])
      stroke(k,span(22,t=>upper(t,v)),.137,g.hem,5,27);
  }
  stroke(k,[mix(el,w,.31),mix(el,w,.65),mix(el,w,.9),w],[2.73,1.86,1.27,1.29],g.skin,detail?12:6,detail?7:3);
  for(const t of detail?[.78,.84,.92]:[.8]){
    const c=mix(el,w,t),r=L(1.81,1.36,(t-.78)/.14);
    const bracelet=u=>{
      const x=r*cos(TAU*u),y=r*sin(TAU*u);
      return move(c,x*offset.x+y*rise.x,y*rise.y,x*offset.z+y*rise.z);
    };
    stroke(k,span(12,bracelet),.239,g.raised,detail?6:4,detail?19:8);
  }
}
// Positions describe wrists and elbows, not floating prop pivots. Each
// symbol anchors at the palm or between the fingertips of the gesture.
export function attributes(k,kind,detail){
  function pose(s,el,w,mode,prop){
    sleeve(k,w,el,s,kind,detail);
    prop(k,hand(k,w,s,mode,detail),detail);
  }
  if(kind===0){
    pose(-1,[-14,49.2,3.85],[-9.39,60,9.31],'pinch',willow);
    pose(1,[14.4,47.8,2.1],[10.46,44.45,9.16],'open',vessel);
  }else if(kind===1){
    pose(-1,[-13.41,49.1,3.67],[-6.93,52.84,10.43],'open',()=>{});
    pose(1,[14.65,49.63,2.89],[9.18,56.42,8.42],'grip',lotus);
  }else if(kind===2){
    pose(-1,[-14.62,49.62,3.12],[-14.11,56.9,8.55],'grip',staff);
    pose(1,[14.02,50.1,3.3],[8.35,55.82,10.34],'open',pearl);
  }else{
    pose(-1,[-14.5,49.3,3.57],[-12.56,59.75,8.55],'grip',flamingSword);
    pose(1,[14.11,48.45,2.98],[9.91,49.82,9.37],'open',scripture);
  }
}

