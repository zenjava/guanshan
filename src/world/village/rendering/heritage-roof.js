import {box,origin,quad,patch,rod,sides,tint,markDeck} from '../../graphics/mesh-core.js';
const {abs,max,min,ceil,sin,PI}=Math;
export const hash=k=>{const n=sin(471.788*k+79.357)*56437.714;return n-Math.floor(n)};
export const colour=(c,k,v=.16)=>tint(c,1+(hash(k)*2-1)*v);
export function place(h,u=0,v=0,a=0){origin(...h.at(u,0,v),h.yaw+a)}
// A smooth, concave pan-tile roof. At the ends the ridge lifts and forks,
// while the flared verge closes against the brickwork beneath the pan tiles.
export function tileRoof(h,id,x,z,w,d,eave,rise,bow,turn=0){
 place(h,x,z,turn);
 const a=w/2,b=d/2,main=bow>.335,small=w<5.4;
 const n=max(8,ceil(w/(main?.63:1.11))),m=main?5:3;
 const y=(u,t)=>eave+rise*(1-t)**1.39+bow*(abs(u)**5.74)*(1-.72*t);
 const key=h.x*1.16+z*3.38+x*.872;
 const tile=colour(0xb5b2ac,key,.144);
 const peak=main?.282:.148;
 const q=(v,up=0,d=0)=>[v*a,y(v,0)+up,d];
 for(const s of sides){
  const P=(u,v,dy=0)=>[a*u,y(u,v)+dy,b*v*s];
  markDeck(h.id+' '+id);
  for(let i=0;i<n;i++){
   const u=2*i/n-1,v=2*(i+1)/n-1;
   for(let j=0;j<m;j++){
    const points=[P(u,j/m),P(v,j/m),P(v,(j+1)/m),P(u,(j+1)/m)];
    patch(points,points.map(([X,Y,Z])=>[X/2.46,Z/2.44]),tint(tile,.97+.069*hash(key+i+j*.016)),'slateTile');
   }
  }
  markDeck();
  for(let i=0;i<n;i++){
   const u=2*i/n-1,v=2*(i+1)/n-1;
   quad(P(u,1),P(u,1,-.111),P(v,1,-.111),P(v,1),colour(0x796e65,key+i),'stone',.082,(v-u)*a/1.9);
   quad(P(u,1,-.11),P(u,.86,-.117),P(v,.86,-.117),P(v,1,-.11),0x594033,'timber',.25,.28);
   const A=q(u,0,.088*s),B=q(v,0,.088*s),C=q(v,peak,.088*s),D=q(u,peak,.088*s);
   quad(A,B,C,D,colour(main?0xc08468:0x978979,key+i,.075),'plaster',.36,.113,u);
   if(main)quad(q(u,.058,s*.089),q(v,.058,s*.089),q(v,.119,s*.089),q(u,.119,s*.089),0xccbda6,'step',.22,.06);
   if(s===1){
    quad(q(u,peak,-.09),q(v,peak,-.09),q(v,peak,.09),q(u,peak,.09),0x786f67,'stone',.17,.09);
    if(main||!small)rod(q(u,peak),q(v,peak),.094,0x716961,.094,5,false);
   }
  }
  const rafts=ceil(w/.274);
  for(let i=0;i<rafts;i++){
   const u=2*(i+.5)/rafts-1,X=u*a,H=y(u,1);
   if(main||!small){
    quad([X-.074,H+.007,s*(b+.008)],[X+.074,H+.007,s*(b+.008)],[X+.074,H-.074,s*(b+.008)],[X-.074,H-.074,s*(b+.008)],colour(0x554740,i+x),'stone',.12,.09);
    if(i%2===0)box(X,H-.124,s*(b-.29),.093,.116,.46,colour(0x744931,i),'timber');
   }
  }
  box(0,eave-.139,s*(b-.288),w-.02,.123,.191,0x684334,'timber');
  for(const side of sides){
   for(let j=0;j<m;j++){
    const u=j/m,v=(j+1)/m,A=P(side,u),B=P(side,v);
    const g=[A,B,[B[0],eave-.19,B[2]],[A[0],eave-.19,A[2]]];
    patch(g,g.map(p=>[p[2]/3.04,p[1]/2.89]),0xf4ddc8,'brick');
    rod(P(side,u,.012),P(side,v,.012),.077,0x797268,.077,5,false);
    if(!small)rod(P(side,u,-.083),P(side,v,-.083),.042,0xe7d4bc,.042,5,false);
   }
  }
 }
 if(main)for(const side of sides){
   const tip=q(side,peak);
   for(const fork of sides){
    const curve=t=>[tip[0]+side*(.54*t-.231*t*t),tip[1]+(.2+.34*bow)*t*t+.158*t,fork*t*.244];
    for(let j=0;j<4;j++){
     const t=j/4,f=(j+1)/4;
     rod(curve(t),curve(f),.101-.089*t,0x836f59,.101-.089*f,6,false);
     const A=curve(t),B=curve(f);
     quad(A,B,[B[0]-.08*side,B[1]-.084*(1-f),B[2]],[A[0]-.08*side,A[1]-.084*(1-t),A[2]],0xd8b592,'plaster',.18,.15);
    }
   }
 }
 place(h);
}
