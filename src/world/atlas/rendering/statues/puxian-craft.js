// Local radial axes used for the four elephants and both sides of the
// figure. The surfaces are baked into the two meshes supplied by gold.js.
import {cloth} from './gold-fabric.js';
import {stroke,sin,cos,TAU,metal as g,sides} from './gold-craft.js';
export const gold={
  highlight:0xffe69a,incised:0xa36623,edge:0xffd673,middle:0xf0b03f,
  shaded:0xcc801f,satin:0xf5bd4c,flesh:0xffd278,
  stone:0xdec89c,base:0xad956d,sable:0x7c4516
};
export function radial(k,angle,detail){
  const a=sin(angle),b=cos(angle);
  const to=([x,y,z])=>[x*b+z*a,y,z*b-x*a];
  const oval=(x,y,z,rx,ry,rz,c,segments=8,yaw=0)=>{
    k.oval(...to([x,y,z]),rx,ry,rz,c,angle+yaw,segments);
  };
  // The kit's two extra grid indices are not sculpting offsets.
  const sheet=(nu,nv,fn,color,flip=false)=>k.sheet(nu,nv,(u,v)=>to(fn(u,v)),color,flip);
  const line=(points,r,color,ns=6,samples,aspect)=>stroke(k,points.map(to),r,color,ns,samples,aspect);
  const rotate=(rows,c,segments=18,fn=p=>p)=>k.revolve(rows,c,segments,(p,...q)=>to(fn(p,...q)));
  const fabric=(nu,nv,fn,color,flip=false)=>cloth(k,nu,nv,(u,v)=>to(fn(u,v)),
    ([x,y,z],u,v)=>{const p=fn(u,v);return to([p[0]*.88,p[1],p[2]-1.91])},
    color,flip,.08);
  return {detail,angle,to,oval,sheet,line,rotate,fabric};
}

// Rounded trefoil centre with two short side scrolls, as on the scepter.
export function cloud(u,v){
  const a=TAU*u;
  const h=1+.26*cos(3*a)-.05*cos(6*a);
  return [v*1.16*h*sin(a),v*h*cos(a)];
}
export function charm(r,x,y,z,size){
  const {sheet,line,oval}=r;
  sheet(24,5,(u,v)=>{
    const [a,b]=cloud(u,v);
    return [x+size*a,y+size*b,z+size*(.31-.28*v*v)];
  },g.hem);
  for(const q of [.75,1]){
    const pts=Array.from({length:19},(_,i)=>{
      const [a,b]=cloud(i/18,q);
      return [x+size*a,y+size*b,z+size*(.35-.28*q*q)];
    });
    line(pts,size*.058,q===1?g.sun:gold.incised,5,23);
  }
  oval(x,y+.1*size,z+.29*size,.21*size,.35*size,.11*size,g.sun,9);
  for(const d of sides){
    line([[x,y-size*.31,z+size*.32],[x+d*.4*size,y+.06*size,z+size*.3],
      [x+d*size*.52,y-.19*size,z+size*.26],[x+d*.32*size,y-.21*size,z+size*.27]],
    size*.062,g.raised,4,8);
  }
}
