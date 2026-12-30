// All ornamental and gesture work shares the bronze casting, with subtle
// tonal changes for chased edges, satin cloth and deep warm recesses.
import {tint} from './mesh.js';
import {SphereGeometry} from 'three';
import {stroke,span,sin,cos,PI,TAU} from './gold-craft.js';
export const alloy={
 skin:0xffd682, mantle:0xf8bc5e, skirt:0xe7a64b, facing:0xffce6c, hair:0xb47233,
 relief:0xffdd8b, edge:0xffe59e, die:0xbd792c, deep:0x91501c, ground:0xd99a49
};

const bead=new SphereGeometry(1,6,4);
export function cast(k,close){
  const line=(points,r,tone=alloy.relief,n=5,steps=0,ratio=1)=>{
    stroke(k,points,r,tone,close?n:4,close?(steps||points.length*2):Math.max(4,points.length-1),ratio);
  };
  const trim=(fn,r=.14,tone=alloy.relief,n=18,segments=5)=>{
    line(span(close?n:Math.max(4,Math.floor(n/3)),fn),r,tone,segments,Math.ceil(1.3*n));
  };
  const pearl=(p,r,shade=alloy.relief)=>k.add(bead,...p,r,r,r,shade);
  // The petal rosette is embossed on the band itself. Its lobed profile
  // reads against a narrow rim even in raking, low-angle light.
  const blossom=(at,r,petals=7)=>{
    const shape=(u,v)=>{
      const a=u*TAU,w=v*r*(.83+.17*cos(petals*a));
      return at(sin(a)*w,cos(a)*w,r*(.41+.22*sin(PI*v)-.31*v+.12*cos(petals*a)));
    };
    k.sheet(close?petals*4:petals*2,close?4:2,shape,
      (u,v)=>tint(alloy.facing,.65+.25*v+.184*cos(petals*u*TAU)));
    if(close)pearl(at(0,0,.5*r),r*.28,alloy.edge);
  };
  return {line,trim,pearl,blossom};
}
