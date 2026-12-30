// Centreline, width and bed datum through the surveyed village reach.
// Both extension meshes evaluate the very same endpoints.
import {MathUtils} from 'three';
const {hypot,sin,min,max}=Math;
const {lerp,clamp}=MathUtils;
export const upperJoin=-70,lowerJoin=67;
const knots=[[-96,25.4],[-70,33.1],[-54,39.2],[-48,39.5],[-42,37.7],[-37,39.2],[-31.25,42.4],[-27.8,43.27],[-21.6,42.82],[-13.6,46.82],[-3.7,54.1],[8,62],[16.9,69.9],[23.4,75.9],[30,83.4],[43,92.6],[65,107.5],[91,109.1]];
export function channel(x){
 let j=1;while(j<knots.length-1&&x>knots[j][0])j++;
 const a=knots[j-1],b=knots[j],p=knots[max(0,j-2)],q=knots[min(j+1,knots.length-1)];
 const len=b[0]-a[0],t=clamp((x-a[0])/len,0,1);
 const m0=(b[1]-p[1])/(b[0]-p[0])*len,m1=(q[1]-a[1])/(q[0]-a[0])*len;
 return lerp(a[1],b[1],t*t*(3-2*t))+t*(1-t)*(m0*(1-t)-m1*t);
}
const span=x=>2.05+.36*sin(.36*x+1.2)+.29*sin(.74*x-.8)+.16*sin(1.7*x)+1.14*Math.exp(-(((x+26)*.16)**2));
export const brook=x=>-9.57-.0042*(x+30);
export const grade=x=>hypot(1,(channel(x+.4)-channel(x-.4))*1.25);
export const width=x=>span(x)*grade(x);
