import * as T from 'three';
import {randomStream} from './spring-blossom-plots.js';

const {sin,cos,PI,abs,pow}=Math,tau=2*PI;
const v=(...xyz)=>new T.Vector3(...xyz),up=v(0,1,0);
const pigment=(color,k=1)=>new T.Color(color).multiplyScalar(k);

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
    const cols=close&&!index?12:close?8:4,rows=close&&!index?14:close?8:4;
    for(let j=0;j<5;j++){
      const phi=turn+j*tau/5+r(-.072,.072),span=r(.436,.521);
      const curl=r(.23,.38),lean=r(-.092,.09),l=r(.91,1.04);
      const edge=pigment(j%2?0xfffaf1:0xfff0f2);
      const throat=pigment(index===1?0xa83251:0xc8385b);
      const scale=phi+.54;
      const s=buf.put(point(scale,.04,0,-.25),pigment(0x84312f));
      buf.put(point(scale,.21,-.091,-.11),pigment(0x952d38));
      buf.put(point(scale,.4,0,-.093),pigment(0x668039));
      buf.put(point(scale,.21,.091,-.11),pigment(0xb14f4d));
      buf.index.push(s,s+1,s+2,s,s+2,s+3);
      for(let u=0;u<=rows;u++){
        const f=u/rows;
        for(let k=0;k<=cols;k++){
          const w=k*2/cols-1;
          const reach=l*f*(1.-.119*pow(abs(w),3)-.112*Math.exp(-68*w*w)*f*f);
          const half=span*(.038+.96*pow(sin(f*2.67),1.26));
          const pleat=.018*sin(w*18.+3.1*f+j)*(.3+.7*f);
          const rim=.042*sin(w*4.82+2*j)*f*f;
          const z=curl*(.46*f+.54*f*f)+half*w*w*.25+lean*w*f+pleat+rim+.034*sin(3.*f);
          const tint=throat.clone().lerp(edge,1.-Math.exp(-5.42*f));
          tint.multiplyScalar(.919+.093*f+.043*cos(18*w+f*2));
          const h=buf.put(point(phi,reach,half*w,z),tint,w*.42,f);
          if(k&&u)buf.index.push(h-cols-2,h-1,h,h-cols-2,h,h-cols-1);
        }
      }
    }
    const n=close?27:13;
    // Use a separate stream so the other flowers remain fixed when detail
    // changes. Filaments curve outwards, anthers have two rounded lobes.
    const stamen=randomStream(487+index*97);
    for(let j=0;j<n;j++){
      const a=turn+2.4*j,ring=stamen(.179,.393),h=stamen(.242,.484);
      const end=point(a,ring,0,h);
      tube([point(a,.077,0,.014),point(a,.093,0,h*.48),end],[.000171,.000106,.000087],0xdb5472,0xffecdd,close?5:3);
      for(const side of [-1,1]){
        const l=end.clone().addScaledVector(c,side*.000185);
        const d=point(a,ring,.024,h).sub(end);
        tube([l.clone().sub(d),l,l.clone().add(d)],[.000077,.000257,.000088],0xe2a02b,0xffce5b,close?5:3);
      }
    }
    tube([origin,point(0,.027,0,.24),point(0,.058,0,.47),point(0,.058,0,.5),point(0,.058,0,.524)],
      [.00082,.00037,.00031,.000691,.00014],0xa3a44c,0xe0d663);
  }
  bloom(tip.clone().add(v(.008,-.026,.038)),v(.16,-.059,1),.018,.27,0);
  bloom(tip.clone().add(v(-.026,-.034,.018)),v(-.55,-.47,.74),.016,.17,1);
  bloom(tip.clone().add(v(.037,-.012,.024)),v(.84,.28,.61),.016,.5,2);
  for(let k=0;k<4;k++){
    const phase=k*2.41;
    const shoot=tip.clone().add(v(.022*cos(phase),-.018,.021*sin(phase)));
    tube([tip,shoot],[.00098,.00054],0x875327,0x80973b);
    const dir=shoot.clone().sub(tip).normalize(),at=l=>shoot.clone().addScaledVector(dir,l);
    tube([shoot,at(.0043),at(.0082),at(.011),at(.0116)],
      [.0014,.0037,.004,.0021,.00019],0xae384d,0xf9b3c8,close?10:6);
  }
  return {anchor,eye:anchor.clone().add(v(.028,.016,.127))};
}
