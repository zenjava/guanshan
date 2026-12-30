import * as T from 'three';
import {randomStream} from '../domain/spring-blossom-plots.js';

const {sin,cos,PI,abs,pow}=Math,tau=2*PI;
const v=(...xyz)=>new T.Vector3(...xyz),up=v(0,1,0);
const pigment=(color,k=1)=>new T.Color(color).multiplyScalar(k);

// Reuse the two pale vascular fans of the existing Prunus atlas. The
// vascular skeleton is shared, the pigment wash is different for sakura.
// Map in physical rather than rectangular coordinates: a narrower claw
// samples only the centre of the vein fan. Keep UV 0,0 for unprinted wood.
export function cherryUV(t,w,variant){
  const flip=variant%2?-1:1;
  const shift=.019*sin(variant*2.33)*sin(t*PI);
  const u=.25+flip*.217*Math.max(-1,Math.min(1,w))+shift;
  const y=.023+.453*Math.max(0,Math.min(1,t));
  return variant%3===0?[u+.5,y]:[u,y+.5];
}

// A small cluster hangs on separate pedicels from one node of an existing
// flowering branch. Everything is in metres and shares the tree's wind.
export function cherrySpecimen(buf,close){
  const r=randomStream(353921);
  function tube(path,radii,color,end=color,edges=close?7:4){
    const side=v(0,1,0),u=v(),tangent=v(),q=v();
    const a=pigment(color),b=pigment(end);
    for(let i=0;i<path.length;i++){
      const t=i/(path.length-1);
      tangent.subVectors(path[Math.min(i+1,path.length-1)],path[Math.max(i-1,0)]).normalize();
      if(abs(side.dot(tangent))>.97)side.set(1,0,0);
      u.crossVectors(tangent,side).normalize();
      side.crossVectors(u,tangent).normalize();
      for(let j=0;j<edges;j++){
        const rad=tau*j/edges;
        q.copy(path[i]).addScaledVector(side,radii[i]*cos(rad)).addScaledVector(u,radii[i]*sin(rad));
        const k=buf.put(q,a.clone().lerp(b,t).multiplyScalar(.84+.21*cos(rad)));
        if(i){
          const l=j?k-1:k+edges-1;
          buf.index.push(l-edges,k-edges,k,l-edges,k,l);
        }
      }
    }
  }
  const tip=v(.191,-.049,.197);
  tube([v(),v(.033,.01,.061),v(.061,.002,.085),v(.099,-.024,.146),v(.164,-.036,.179),tip,
    v(.222,-.039,.214),v(.279,-.023,.235)],
    [.0059,.0053,.0043,.0041,.0036,.004,.0025,.0011],0x63342b,0x7e4838,close?11:5);
  let anchor;
  function bloom(origin,normal,rad,turn,index){
    const c=normal.clone().normalize(),a=up.clone().cross(c).normalize(),b=c.clone().cross(a);
    const point=(angle,x,y,z)=>origin.clone().addScaledVector(a,rad*(x*cos(angle)-y*sin(angle)))
      .addScaledVector(b,rad*(x*sin(angle)+y*cos(angle))).addScaledVector(c,rad*z);
    const heel=point(0,0,0,-.32),joint=tip.clone().lerp(heel,.55);
    joint.y-=.009;joint.z-=.004;
    tube([tip,tip.clone().lerp(joint,.52).add(v(.002,.0003,0)),joint,heel],
      [.00109,.00073,.00061,.0009],0x6f762b,0xb15a46);
    tube([heel,point(0,0,0,-.18),origin],[.001,.00215,.0034],0x8f3335,0xc55267);
    if(!index)anchor=point(0,0,0,.18);
    const cols=close&&!index?16:close?10:4,rows=close&&!index?16:close?8:4;
    for(let j=0;j<5;j++){
      const phi=turn+j*tau/5+r(-.072,.072),span=r(.436,.521);
      const curl=r(.23,.38),lean=r(-.092,.09),l=r(.91,1.04);
      const edge=pigment(j%2?0xfffdf7:0xfff7fa);
      const throat=pigment(index===1?0xa22b52:0xc5415f);
      const phase=phi*5.17+index;
      const scale=phi+.54;
      const s=buf.put(point(scale,.04,0,-.25),pigment(0x84312f));
      buf.put(point(scale,.21,-.091,-.11),pigment(0x952d38));
      buf.put(point(scale,.4,0,-.093),pigment(0x668039));
      buf.put(point(scale,.21,.091,-.11),pigment(0xb14f4d));
      buf.index.push(s,s+1,s+2,s,s+2,s+3);
      for(let u=0;u<=rows;u++){
        // More samples at the outer lip so that the two rounded lobes and
        // their small cleft also read from the back or against the sky.
        const f=.5-.5*cos(PI*u/rows);
        for(let k=0;k<=cols;k++){
          const w=k*2/cols-1, lip=f*f*f;
          const cleft=(.092+.024*sin(phase))*Math.exp(-39*(w+.033*cos(phase))**2);
          const scallop=.011*sin(8.9*w+phase)+.008*cos(13*w+phase*.7);
          const reach=l*f*(1.-.127*pow(abs(w),2.6)-cleft*lip+scallop*f+.023*w*sin(phase));
          const half=span*(.049+.956*pow(sin(f*2.64),1.21))*(1.+.055*sin(phase+3.6*f)*w);
          const pleat=.009*sin(w*13.+2.1*f+j)*(.3+.7*f);
          const rim=(.041*sin(w*4.82+phase)+.012*sin(w*10.+phi))*lip;
          const z=curl*(.55*f+.45*f*f)+half*w*w*.27+lean*w*f+pleat+rim+.031*sin(3.*f);
          const tint=throat.clone().lerp(edge,1.-Math.exp(-6.7*f));
          tint.multiplyScalar(.896+.108*f+.023*cos(15*w+f*2+phase)-.08*abs(w)*(1.-f));
          const h=buf.put(point(phi,reach,half*w+.034*f*f*cos(phi),z),tint,
            ...cherryUV(f,w*half/span,j+index));
          if(k&&u)buf.index.push(h-cols-2,h-1,h,h-cols-2,h,h-cols-1);
        }
      }
    }
    const n=close?27:13;
    // Use a separate stream so the other flowers remain fixed when detail
    // changes. Filaments curve outwards, anthers have two rounded lobes.
    const stamen=randomStream(487+index*97);
    for(let j=0;j<n;j++){
      const a=turn+2.4*j+.076*sin(j*3.8),ring=stamen(.179,.393),h=stamen(.242,.484);
      const end=point(a,ring,0,h);
      const form=close?(index?4:5):3;
      tube([point(a,.077,0,.014),point(a,.093,.026*sin(j*3.8),h*.48),end],[.00015,.000096,.000074],0xd74166,0xfff2e6,form);
      for(const side of [-1,1]){
        const l=end.clone().addScaledVector(c,side*.000163);
        const d=point(a,ring+.008*cos(j),.024,h+.009*sin(3*a)).sub(end);
        tube([l.clone().sub(d),l,l.clone().add(d)],[.000083,.000223,.000078],
          j%4?0xd4871b:0xbe6421,j%3?0xffce5b:0xf7b331,form);
      }
    }
    tube([origin,point(0,.027,0,.24),point(0,.058,0,.47),point(0,.058,0,.5),point(0,.058,0,.524)],
      [.00065,.00031,.00021,.00049,.0001],0x898e41,0xe0d663);
  }
  bloom(tip.clone().add(v(.008,-.026,.038)),v(.16,-.059,1),.018,.27,0);
  bloom(tip.clone().add(v(-.026,-.034,.018)),v(-.55,-.47,.74),.016,.17,1);
  bloom(tip.clone().add(v(.037,-.012,.024)),v(.84,.28,.61),.016,.5,2);
  for(let k=0;k<4;k++){
    const phase=k*2.41;
    const shoot=tip.clone().add(v(.022*cos(phase),-.018,.021*sin(phase)));
    tube([tip,shoot],[.00098,.00054],0x875327,0x80973b);
    const dir=shoot.clone().sub(tip).normalize(),at=l=>shoot.clone().addScaledVector(dir,l);
    if(!close){
      tube([shoot,at(.0043),at(.0082),at(.011),at(.0116)],
        [.0014,.0037,.004,.0021,.00019],0xae384d,0xf9b3c8,6);
      continue;
    }
    // Five imbricate blades roll around a tapered core. Offset each blade
    // along the axis so the fold line stays visible without z fighting.
    const u=up.clone().cross(dir).normalize(),w=dir.clone().cross(u);
    const length=.01165+.0015*cos(phase);
    const polar=(t,a,d)=>at(length*t).addScaledVector(u,d*sin(a)).addScaledVector(w,d*cos(a));
    tube([shoot,at(.0028),at(.0068),at(length*.92)],
      [.00078,.0024,.0031,.00052],0x787634,0xc55160,7);
    for(let i=0;i<5;i++){
      const az=phase+i*tau/5;
      for(let row=0;row<7;row++){
        const t=.5-.5*cos(PI*row/7);
        for(let col=0;col<=3;col++){
          const q=2*col/3-1, edge=sin(PI*t);
          const thickness=.00395*pow(edge,.57)*(.81+.32*t)+.00092*(1.-t)**3;
          const d=thickness*(1.+.066*q+.046*sin(az))+.00009;
          const z=t+(.043*sin(az)-.037*q*q)*t*edge;
          const p=polar(z,az+.49*t+q*(.7+.059*edge),d);
          const shade=pigment(0xc44161).lerp(pigment(0xffc3cd),Math.sqrt(t)).multiplyScalar(.90+.065*q);
          const h=buf.put(p,shade,...cherryUV(.15+.73*t,q*.66,i));
          if(row&&col)buf.index.push(h-5,h-4,h,h-5,h,h-1);
        }
      }
      // Close the rolled tip at a shared physical point. Each blade
      // keeps its own vein fan, without degenerate last-row quads.
      const tipVertex=buf.put(at(length),pigment(0xfebac8),...cherryUV(.88,0,i));
      for(let j=tipVertex-4;j<tipVertex-1;j++)buf.index.push(j,j+1,tipVertex);
      const h=buf.put(polar(.045,az,.00078),pigment(0x735036));
      buf.put(polar(.26,az-.53,.00349),pigment(0x8a4833));
      buf.put(polar(.595+.086*sin(az),az+.12,.00465),pigment(0x8f8b38));
      buf.put(polar(.28,az+.51,.00351),pigment(0xac5c48));
      buf.put(polar(.31,az,.00411),pigment(0xad754b));
      for(let j=0;j<4;j++)buf.index.push(h+4,h+j,h+(j+1)%4);
    }
  }
  return {anchor,eye:anchor.clone().add(v(.028,.016,.127))};
}
