import {PI,sin,cos,metal as g,petals,stroke,span} from './gold-craft.js';
import {foldedKnee,pendent,openFoot} from './seated-silk.js';
import {cloth} from './gold-fabric.js';
import {tint} from './mesh.js';
import {summitElephants} from './jinding-throne.js';
import {tenDirections} from './puxian-crowns.js';
import {joinedRobes} from './puxian-mantle.js';
import {joinedArms} from './puxian-arms.js';

// H078/079: broad front knee and pendent leg. H080: two level folds
// behind. Both bodies meet on one cushion, facing opposite directions.
function seat(k,detail){
  k.oval(0,40.98,0,11.863,4.54,11.39,g.silk,0,detail?44:14);
  foldedKnee(k,detail,[
    [-13.62,44.63,5.19,.14,.15],[-13.18,44.31,5.83,1.589,2.27],
    [-11.14,44.1,6.25,2.49,4.29],[-8.93,43.82,7.29,2.87,5],
    [-4.47,43.11,9.38,2.51,4.42],[.39,43.3,10.18,2.08,3.72],
    [1.27,43.42,10.35,1.78,3.36],[1.62,43.43,10.46,1.47,2.31]
  ]);
  foldedKnee(k,detail,[
    [1.66,42.97,4.11,.66,.83],[5.62,43.26,4.91,2.86,4.17],
    [9.45,43.12,6.01,3.27,4.98],[12.59,42.56,6.52,2.42,3.75],[13.97,42.21,7.17,.24,.26]
  ],g.silk);
  pendent(k,detail,[
    [31.53,2.082,2.16,10.54,11.56],[33.87,2.44,2.36,10.78,11.39],[36.56,2.741,2.649,11.17,10.341],
    [40.41,3.24,3.163,10.79,8.787],[42.45,3.013,3.874,10.46,7.693],[44.61,2.01,2.65,10.16,6.83],[45.24,.21,.26,10.12,6.74]
  ]);
  openFoot(k,detail,10.52,30.75,11.27);
  // The upturned foot of the folded leg crosses the lap, immediately
  // below the low hand (H099). The ankle is tucked inside the knee hem.
  k.oval(3.41,43.19,11.97,3.47,1.36,1.64,g.skin,[.078,-.073,.121],detail?20:9);
  if(detail)for(let i=0;i<5;i++){
    const y=44.48-i*.597,w=.412-.031*i;
    k.oval(6.21-.094*i,y,12.86-.12*i,.851-.061*i,w,w*1.34,g.skin,[0,.17,.035],10);
    k.oval(6.63-.149*i,y+.007,13.218-.157*i,.273,w*.67,.096,g.raised,[0,.23,0],7);
  }
  k.place([0,0,0],1,()=>{
    for(const s of [-1,1]){
      const edge=[
        [-1.27,43.34,10.58,.76,.76],[1.87,43.27,10.24,2.047,3.64],[6.57,43.24,8.87,2.91,4.387],
        [9.11,43.73,7.46,3.157,4.79],[11.62,43.57,5.71,2.492,3.92],[13.19,43.76,5.39,.315,.38]
      ];
      const rows=s===1?edge:edge.reverse().map(([x,y,z,h,d])=>[-x,y+.325,z-.119,h,d]);
      foldedKnee(k,detail,rows,g.silk,1.46);
    }
    if(detail)for(let i=0;i<4;i++){
      stroke(k,span(39,t=>[(t-.5)*22.36,42.93+.688*i-.971*sin(PI*t*2)**2,9.94+3.87*sin(PI*t)-.61*(1-t)]),
        t=>.118*sin(t*PI)+.014,g.hem,7,40);
    }
  },PI);
}

// Unequal arcs. The sitter's left calf passes through the open sector
// from .47 to 1.1 radians, so no fabric crosses the shin or the ankle.
function swags(k,detail){
  for(const [a,b,h] of [[-1.119,-.153,5.19],[-.153,.426,2.86],[1.101,2.08,4.271],
    [2.08,PI,5.424],[PI,4.209,5.424],[4.209,2*PI-1.119,4.271]]){
    const point=(u,v,extra=0)=>{
      const angle=a+(b-a)*u,sag=sin(u*PI)**.75;
      const r=15.54+.551*sin(PI*v)+.519*sag+.27*sag*cos(PI*6.56*v+1.05*sag)+extra;
      const y=41.02-1.527*v-(.273+h*v)*sag;
      return [r*sin(angle),y,r*cos(angle)];
    };
    cloth(k,detail?19:6,detail?16:5,point,([x,y,z])=>[x*.926,y+.011,z*.926],
      (u,v)=>tint(g.silk,.966+.125*cos(6.5*PI*v)),true,.087);
    for(const v of detail?[.774,.811,1]:[1]){
      stroke(k,span(20,t=>point(t,v,.043)),v===1?.156:.088,v===.774?g.brass:g.raised,5,20);
    }
    if(detail)for(let i=1;i<17;i++){
      const u=i/17;
      k.oval(...point(u,.895,.064),.192,.097+.211*sin(u*PI),.143,g.hem,a+(b-a)*u,7);
    }
  }
}
function basework(k,detail){
  summitElephants(k,detail);
  const n=detail?72:24;
  k.revolve([[26.12,10.51],[27.34,10.02],[28.61,10.54],[30.83,12.37],
    [34.71,13.86],[37.92,14.68],[40.91,15.28],[41.26,14.96],[41.38,.02]],g.silk,n);
  petals(k,detail,0,28.41,0,10.21,4.51,11.32,detail?20:12);
  petals(k,detail,0,27.02,0,10.01,4.22,9.18,detail?20:12,.5);
  k.ring(0,40.93,0,15.36,.16,g.hem,[PI/2,0,0],n,7);
  // The central fold stays high on both sides. The longer swags sit
  // under the bent knees with an open space for the pendant foot.
  swags(k,detail);
  k.place([10.52,0,12.21],1,()=>{
    k.revolve([[22.62,.23],[23.63,1.67],[26.03,1.35],[27.86,1.73],[29.91,2.74],
      [30.58,3.07],[30.89,2.88],[30.97,.02]],g.hem,detail?30:10);
    petals(k,detail,0,27.31,0,1.28,1.57,3.53,detail?13:7,.5);
  });
}

export function jinding(body,base,p,detail){
  base.part('金顶 · 四方六牙象与垂幔',()=>basework(base,detail));
  const scale=.872,offset=100-102.64*scale;
  // The chest relief sits above, not inside, the folded thighs. The
  // two hands and their sceptre share a frame to preserve every grip.
  body.place([0,offset+3.52,0],[.919,.811,.92],()=>joinedRobes(body,detail,true));
  body.place([0,offset+4.78,0],[.879,.805,1.095],()=>joinedArms(body,detail,true));
  const center=body.place([0,offset,0],[.865,scale,.865],()=>tenDirections(body,p,detail));
  body.part('普贤 · 正面舒坐与背面盘膝',()=>seat(body,detail));
  return center*scale+offset;
}
