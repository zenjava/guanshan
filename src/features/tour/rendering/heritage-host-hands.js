import * as T from 'three';
const {sin,cos,PI}=Math;
const {smoothstep}=T.MathUtils;

// Finger sections follow the metacarpal, knuckle, middle joint and rounded
// fingertip. Local distances in millimetres. The thumbnail faces outward.
// Bind to the existing rig so the visitor's grip code remains independent.
export function guideHands(data,index,bones,count,seams){
  const sides=12;
  for(const s of [-1,1]){
    const wrist=bones.findIndex(b=>b.name==='Wrist '+s);
    const fingers=bones.findIndex(b=>b.name==='Knuckles '+s);
    const tips=bones.findIndex(b=>b.name==='Fingertips '+s);
    function vertex(x,y,z,shade,bend,nail=false){
      const c=shade;
      data.position.push(s*x/1000,y/1000,z/1000);
      data.color.push(.652*c,(nail?.328:.342)*c,(nail?.303:.249)*c);
      data.normal.push(0,0,0);data.uv.push(0,0);
      const t=bend?smoothstep(y,753,782):1;
      const u=bend?1-smoothstep(y,727,756):0;
      data.skinIndex.push(wrist,fingers,tips,0);
      data.skinWeight.push(t,1-t-u,u,0);
    }
    function loft(rows,bend=false,nail=false){
      let last;
      for(const [x,y,z,rx,rz,tilt=0,ao=1] of rows){
        const start=count();
        for(let k=0;k<=sides;k++){
          const a=k*(2*PI/sides),c=cos(a),t=sin(a);
          vertex(x+rx*c*cos(tilt),y-rx*c*sin(tilt),z+rz*t,
            ao*(.95+.052*c),bend,nail);
          if(last!==undefined&&k){
            const b=start+k,d=last+k;
            if(s>0)index.push(d-1,d,b-1,b-1,d,b);
            else index.push(d-1,b-1,d,b-1,b,d);
          }
        }
        seams.push(start,start+sides);
        last=start;
      }
    }
    loft([[239,865,0,16.8,22.1],[239,850,0,18,24.6],[239,835,0,18,26.1],
      [238,819,1,19.1,32],[237,804,0,18.2,35.2],[237,788,-1,16,35],
      [237,778,-1,13.4,34.6],[237,771,-1,8,31],[237,769,-1,0,0]]);
    for(let k=0;k<4;k++){
      const z=[23.5,7.6,-8.2,-23.2][k],length=[65,71,66,52][k];
      const r=[8,8.3,7.9,7.1][k],end=781-length;
      const d=[1.2,.3,-.6,-1.7][k];
      loft([[237,792,z,r*1.05,r*1.03],[237,782,z,r*1.08,r*1.04],
        [237,774,z,r,r*.95],[236,781-length*.39,z+d*.37,r*.9,r*.92,.066],
        [235,781-length*.49,z+d*.52,r*.93,r*.94,.1,.96],
        [234,781-length*.59,z+d*.58,r*.86,r*.86,.13],[232,781-length*.76,z+d*.73,r*.84,r*.86,.19],
        [231,781-length*.8,z+d*.87,r*.86,r*.85,.21,.97],
        [229,end+7,z+d,r*.78,r*.79,.24],[228,end+3,z+d,r*.62,r*.71,.28],
        [227.5,end+1,z+d,r*.38,r*.48,.3],[227.2,end,z+d,0,0,.31]],true);
      loft([[236.7,end+14,z+d,.12,.2],[236,end+12,z+d,.56,3.8],
        [235,end+8,z+d,.59,4.12],[234,end+5,z+d,.52,3.7],[233,end+4,z+d,.05,.2]],true,true);
    }
    loft([[232,827,13,10,10],[230,815,19,13.6,14.7],[225,803,26,13.2,13.5],
      [220,792,32,11,11.7,.23],[216,783,37,10.5,10,.3],[213,772,39,9.4,9.2,.32],
      [211,764,39,8.4,8.5,.26],[210,759,38,6.6,6.5,.24],[210,756,38,3.2,3.5,.24],
      [210,755,38,0,0,.18]]);
  }
}
