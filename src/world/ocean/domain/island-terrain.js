// Island relief is evaluated in local east/south metres. The shared
// elevation sampler supplies terrain detail; the shoreline controls extent.
const {abs,atan2,cos,hypot,sin}=Math;
const clamp=(value,lo,hi)=>Math.max(lo,Math.min(hi,value));
const blend=(a,b,t)=>a+(b-a)*t;
function smooth(value,lo,hi){
  const t=clamp((value-lo)/(hi-lo),0,1);
  return t*t*(3-2*t);
}

export function createIslandTerrain(island,radiusAt,relief){
  const scale=island.scale;
  const dry=scale<150;
  const source=-scale*(dry?.10:.17);
  const mouth=1.15*radiusAt(0);
  const length=mouth-source;
  const rotation=island.phase*.43,cosine=cos(rotation),sine=sin(rotation);
  function polar(x,z){
    const a=atan2(z/.83,x/1.15);
    return {a,u:hypot(x/1.15,z/.83)/radiusAt(a)};
  }
  function point(a,u){
    const r=radiusAt(a)*u;
    return [1.15*r*cos(a),.83*r*sin(a)];
  }
  function center(x){
    const u=clamp((x-source)/length,0,1);
    return scale*(.115*sin(2.7*Math.PI*u)+.072*sin(5.9*u))*sin(Math.PI*u);
  }
  function river(x){
    const u=clamp((x-source)/length,0,1);
    const width=(dry?2.1:4.8+scale*.007)*(.37+.63*u);
    const level=(scale*(dry?.104:.252)+1)*(1-u)**1.58+.06;
    return {u,width,level};
  }
  function ground(x,z){
    const a=atan2(z/.83,x/1.15);
    const distance=hypot(x/1.15,z/.83),radius=radiusAt(a),d=radius-distance;
    if(d<=0)return .105*d-.00142*d*d;
    const e=(cosine*x+sine*z)*900/scale,n=(-sine*x+cosine*z)*900/scale;
    const hill=relief(1400+e,-1250+n),fold=relief(1800+e*.74,-1950+n*.74);
    const elevation=clamp((hill*.76+fold*.24-39)/255,0,1.05);
    const interior=blend(scale,d,smooth(distance/radius,0,.34));
    const grade=interior*(.077+.118*smooth(interior,14,scale*.38));
    const land=grade+scale*((dry?.061:.035)+.235*elevation)*smooth(interior,9,scale*(dry?.45:.60));
    if(x<source-scale*.145||x>mouth+4)return land;
    const lateral=abs(z-center(x));
    const {u,width,level}=river(x);
    const valleyWidth=Math.max(width*6,scale*.24);
    if(lateral>=valleyWidth)return land;
    const section=level-(.16+.62*u)+1.52*smooth(lateral,width*.14,width*.86)
      +2.2*smooth(lateral,width*.86,width*2.2);
    // Retain the shoreline survey outline. A shallow sill drains the last
    // section to sea level, and the stream renderer can extend it at low tide.
    const hillside=smooth(lateral,width*1.55,valleyWidth);
    const bank=level+.17+.22*smooth(lateral,width*.61,width*1.45);
    const bed=level-(.18+.58*u);
    const streamSide=blend(bed,bank,smooth(lateral,width*.10,width*.61));
    const upperBank=Math.max(bank,section);
    const banks=blend(streamSide,upperBank,smooth(lateral,width*.57,width*1.34));
    const valley=blend(banks,land,hillside);
    const sourceBlend=smooth(x,source-scale*.145,source+.3);
    const coastBlend=smooth(d,0,1.6);
    return Math.max(0,blend(land,valley,sourceBlend))*coastBlend;
  }
  return {dry,source,mouth,length,center,river,polar,point,ground};
}
