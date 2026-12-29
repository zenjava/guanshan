import {mia,cma,monk} from './bronze-study.js';
import {L,S,smooth as G,profile,min,max,abs,clamp} from './gold-craft.js';

// A bicubic B-spline makes the rounded surfaces C² between measured sections.
// The head is cropped before the ears, and the far corner of each jaw is
// protected by a silhouette mask in fitSurface. No photograph is projected.
const int=Math.floor;
function b(a,b,c,d,t){
  const s=1-t,t2=t*t;
  return (s*s*s*a+(4+(3*t-6)*t2)*b+(1+3*t*(1+t*s))*c+t*t2*d)/6;
}
function relief(data,x,y){
  const ix=min(23,int(x)),iy=min(47,int(y)),k=iy*25+ix;
  const t=x-ix,f=y-iy;
  const base=ix>0?-1:1,tail=ix===23?1:2;
  const row=p=>b(data[p+base],data[p],data[p+1],data[p+tail],t);
  return .001*b(row(iy?k-25:k),row(k),row(k+25),row(iy===47?k+25:k+50),f);
}
const shaved=profile(monk);
export function cranialSection(kind,y,ring){
  if(kind!==2||y<=8||y>=13.5)return ring;
  const [,r,d,z]=shaved(y),weight=.88*S(y,8,9.125)*(1-S(y,13.13,13.5));
  return [y,L(ring[1],r,weight),L(ring[2],d,weight),L(ring[3],z,weight)];
}
// Local X and Y are registered to eyelid, lip, chin and alar landmarks.
// Apply broad planes first. The smaller folds, inlays, urna and upper/lower
// eyelid margins remain independent of both ancient wooden reference heads.
export function fitSurface(kind,x,y,c,body){
  if(y<.32||y>9.08||x>=4.76||c<=.43)return body;
  const edge=S(c,.43,.815)*(1-S(x,3.44,4.76))*S(y,.32,1.63)*(1-S(y,7.48,9.08));
  const radial=G(y,4.3,1.9);
  const X=min(24,5*x*(1+[.023,-.007,-.061,.01][kind]*radial));
  const Y=5*y;
  const value=relief(mia,X,Y)-.82*S(y,2.81,5.37)-.19*S(x,2.1,4.5);
  const xi=relief(cma,X,Y)+.144*G(y,2.2,1.39)-.217*S(x,1.25,3.69);
  const influence=L(value,xi,[.16,.49,.31,.24][kind]);
  const weight=[.314,.248,.209,.334][kind];
  const cheek=G(x,3.06,1.21)*G(y,4.27,1.98);
  const shift=.98*Math.tanh((influence-body)/.98);
  return body+edge*(clamp(weight+.276*cheek,.174,.667)*shift+.079*cheek);
}
