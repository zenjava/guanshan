import {mouth,outlet} from '../watershed.js';
import {inletSpeed,toe} from './channel.js';

// A depth-integrated streamfunction across the mixing layer. F(-1)=0,
// F(+1)=1. The travelling vortex term vanishes at both edges, so integrating
// the axial flux always gives Q and d(qs)/ds + d(qn)/dn = 0.
// Width and mixing depth grow independently downstream. The return to
// still water beyond the local patch is a submerging current.
const {x:tx,z:tz,half,flare,entrain}=outlet;
const {sin,cos,min,max,abs,exp}=Math;
const spread=flare/half,mid=.5*(spread+entrain),cubic=spread*entrain/3;
const base=inletSpeed(),k=1.24;
const amplitude=.108;
export function jetAt(s,n,time,scale,out){
  const b=half+flare*max(0,s),v=n/b;
  out.u=out.v=out.height=0;
  if(s< -8||s>=94||abs(v)>=1)return out;
  const depth=1+entrain*max(0,s);
  const area=b*depth/half;
  const clock=base*time;
  const r=max(0,s),travel=r*(1+mid*r+cubic*r*r);
  const phi=k*(travel-clock);
  const edge=1-v*v;
  const a=amplitude/(area*area);
  const shift=sin(phi),advect=.75*edge-4*a*shift*v*edge;
  const rise=2*a*(flare/b+entrain/depth);
  const loss=min(1,(94-s)/30),f=loss*loss*(3-2*loss);
  const speed=2*base*scale*f/area;
  out.u=speed*advect;
  out.v=speed*(v*flare*advect-b*edge*edge*(a*cos(phi)*k*area-rise*shift));
  out.height=toe.conjugate*depth*scale**1.5;
  return out;
}
const jet={};
export function inflowAt(x,z,depth,clock,speed,out){
  const u=x-mouth.x,v=z-mouth.z;
  out.x=out.z=0;
  if(u< -14||u>102||abs(v)>48||depth>22)return out;
  const along=u*tx+v*tz,cross=v*tx-u*tz;
  jetAt(along,cross,clock,speed,jet);
  if(jet.height>0){
    const decay=exp(-max(0,depth)/jet.height);
    out.x=decay*(tx*jet.u-tz*jet.v);
    out.z=decay*(tz*jet.u+tx*jet.v);
  }
  return out;
}

// In the shader, the same primitive of area gives travel time. A mark
// covers less ground each second as the plume fans out in the basin.
export const mixingGLSL=`
  vec4 mixingLayer(float s,float n,float clock){
    float r=max(0.,s);
    float w=${half}+${flare}*r,v=n/w;
    float distanceTime=r*(1.+${mid}*r+${cubic}*r*r);
    float area=w/${half}*(1.+${entrain}*r);
    float time=distanceTime-${base}*clock;
    float roll=sin(${k}*time)*${amplitude}/(area*area);
    float shape=max(0.,1.-v*v);
    float psi=.75*v-.25*v*v*v+roll*shape*shape;
    return vec4(time,psi*3.84,shape/area,smoothstep(-3.8,.0,s)*(1.-smoothstep(36.,72.,s)));
  }
`;

