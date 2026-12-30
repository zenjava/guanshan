import {Group} from 'three';
import {coachwork,finish,graphite,black,steel,redLamp,light} from './ride-auto-kit.js';

// Fictional range props exist only during a driving session. The ground
// plates and airborne targets do not affect village collision or wildlife.
export function template(aerial,strike){
  const root=new Group(),body=coachwork();
  const orange=finish(0xe45a25,.49,.04),white=finish(0xf4f2db,.58,.12);
  if(aerial){
    body.rod([0,0,-2],[0,0,2.45],.52,orange,.29,12);
    body.rod([0,0,2.45],[0,0,3.1],.29,black,.02,12);
    body.rod([0,0,-2],[0,0,-2.23],.38,graphite,.33,14);
    body.rod([0,0,-2.23],[0,0,-2.28],.24,redLamp,.24,14);
    for(const k of [-1,1]){
      body.box([k*1.92,0,-.15],[4.1,.21,1.18],white,.055,[0,k*.29,k*.05]);
      body.box([k*3.46,.084,-.625],[.84,.228,1.18],orange,.035,[0,k*.29,k*.05]);
      body.box([k*1.1,.08,-1.89],[2,.14,.63],orange,.04,[0,k*.18,k*.06]);
      body.box([k*.84,.66,-1.79],[.13,1.35,.9],graphite,.03,[-.24,0,-k*.39]);
      body.box([k*3.96,.103,-.66],[.12,.17,.45],k===1?redLamp:light);
    }
  }else if(strike){
    // An oversized horizontal bullseye reads clearly from high above the
    // valley. The striped sides remain visible when skimming the ridge.
    body.rod([0,-4,0],[0,1.8,0],5.2,graphite,5.2,28);
    body.rod([0,1,0],[0,1.5,0],5.25,orange,5.25,28);
    let y=1.8;
    for(const [r,m] of [[5.2,white],[4.35,orange],[3.37,white],[2.47,orange],[1.62,white],[.9,redLamp]]){
      body.rod([0,y,0],[0,y+.072,0],r,m,r,36);y+=.08;
    }
    for(const k of [-1,1])for(const j of [-1,1]){
      body.rod([k*4.7,-3,j*4.7],[k*4.7,3.2,j*4.7],.13,steel);
      body.box([k*4.7,3.2,j*4.7],[.52,.69,.52],redLamp,.04);
    }
  }else{
    body.rod([0,-.23,0],[0,2.17,0],.097,steel,.077,10);
    body.box([0,.14,0],[1.23,.29,.67],graphite,.05);
    for(const k of [-1,1])body.rod([0,1.28,0],[k*.58,0,0],.043,graphite);
    let z=.02;
    for(const [r,m] of [[1.2,black],[1.13,white],[.93,orange],[.69,white],[.47,orange],[.28,white],[.16,redLamp]]){
      body.rod([0,2.22,z],[0,2.22,z+.037],r,m,r,44);z+=.04;
    }
  }
  body.make(root,aerial?'巡航靶机':strike?'山地靶台':'训练靶面');
  root.traverse(o=>{o.castShadow=false});
  return root;
}
