import {Group} from 'three';
import {sculpt} from './palace-sculpt.js';
import {court} from '../domain/palace-court.js';
import {robe} from './palace-robes.js';
import {minister} from './palace-minister.js';
import {attendant} from './palace-attendants.js';
import {guard} from './palace-guards.js';

const {sin,cos,exp}=Math;

// Coordinates are authored in the same standing pose. Each pivot is then
// placed relative to its parent to keep eyelids and lips attached on a bow.
function figure(root,mat,v){
  const body=sculpt(),head=sculpt(),eyes=sculpt(),jaw=sculpt();
  const node=new Group(),elder=v.id==='turtle',sentry=v.id==='shrimp'||v.id==='crab';
  root.add(node);node.name=v.title+' · '+v.name;node.position.set(v.x,v.y,v.z);node.rotation.y=v.yaw;
  if(elder){
    robe(body,v.id,0x2c636f,[[-.237,1.249,.363],[.529,1.398,.263]]);
    minister(body,head,eyes,jaw);
  }else if(sentry)guard(body,v.id==='crab',head,eyes,jaw);
  else attendant(body,v.id,head,eyes,jaw);
  const m=body.mesh(node,mat,node.name);
  const neck=sentry?1.688:1.613;
  const skull=head.mesh(m,mat,'颈首 · '+v.name,[0,neck,0]);
  const gaze=eyes.mesh(skull,mat,'眉眼 · '+v.name,[0,elder?1.869:sentry?1.996:1.824,.19]);
  const mouth=jaw.mesh(skull,mat,'下颌 · '+v.name,[0,elder?1.707:sentry?1.833:1.708,elder?.341:.18]);
  gaze.position.y-=neck;mouth.position.y-=neck;
  m.scale.setScalar(1.056);
  return {v,m,node,skull,gaze,mouth,rest:mouth.position.y,drop:elder?.022:sentry?.019:.009,elder,sentry};
}
export function retinue(root,mat){
  const people=court.slice(1).map(v=>figure(root,mat,v));
  return (t,who,nod,speech,age)=>{
    for(let i=0;i<people.length;i++){
      const {v,m,node,skull,gaze,mouth,rest,drop,elder,sentry}=people[i];
      const blink=(t+i*.791)%(4.07+.117*i);
      gaze.scale.y=1-(sentry?.936:.962)*exp(-((blink-.21)**2)/.0036);
      const salute=who===v.id;
      const syllable=salute?speech*(.51-.35*cos(age*36.96)+.129*sin(age*19.96)):0;
      mouth.position.y=rest-drop*syllable;
      mouth.rotation.x=syllable*(elder?.083:sentry?.133:.045);
      const bow=salute?nod:0;
      node.rotation.y=v.yaw+.031*sin(t*.717+i);
      m.rotation.x=.008*sin(t*1.312+i)+.052*bow;
      m.scale.y=1.056+.005*sin(t*1.613+i*.81);
      skull.rotation.x=.092*bow+.017*sin(t*1.367+i)-.014*syllable;
      skull.rotation.z=.023*cos(t*.979+i);
      skull.rotation.y=(salute?.036:.094)*sin(t*.839+i*1.46);
    }
  };
}
