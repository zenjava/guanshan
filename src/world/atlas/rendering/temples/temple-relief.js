import {ridge,stoneTone} from './temple-carving.js';
import {seatedFigure} from './temple-votive.js';

const {PI,sin,cos}=Math;
const {cut,deep,shade,face,edge}=stoneTone;

// High relief merges into its backing slab. There is no hidden rear
// hemisphere. Each row gives y, width, projection, colour and centre.
function relief(a,rows,sides=7,base=.06){
  const n=rows.length-1;
  a.sheet(sides,n,(u,v,j,i)=>{
    const [y,r,d,,x=0]=rows[i],q=(u-.5)*PI;
    return [x+r*sin(q),y,base+d*cos(q)];
  },(u,v)=>rows[Math.round(v*n)][3]??face,false,[.38,.42]);
}

function mandorla(a,small){
  // A niche with a recessed dark arch and two concentric carved rims.
  const sections=small?[[0,.016,cut],[.94,.017,cut],[1,.126,edge]]:
    [[0,.016,deep],[.71,.017,cut],[.76,.072,shade],[.81,.052,cut],
     [.87,.056,shade],[.94,.158,edge],[1,.112,face],[1.01,.001,shade]];
  const count=small?10:16;
  const outer=sections.length-1;
  a.sheet(count,outer,(u,v,j,i)=>{
    const [r,z]=sections[i],t=(u-.5)*PI;
    return [.724*r*sin(t),1.273+.784*r*cos(t),z];
  },(u,v)=>sections[Math.round(v*outer)][2],false,[.76,.18]);
  a.block(0,.646,-.009,1.34,1.269,.05,cut);
  for(const s of [-1,1]){
    a.block(s*.678,.65,.061,.102,1.271,.134,face);
    if(!small)a.block(s*.581,.788,.027,.049,1,.07,shade);
  }
}

// Duobao's bottom tier carries crowned bodhisattvas and the upper two
// carry Buddhas. The individual poses and drapery are artistic studies.
// https://www.museum24h.com/guta/demo/basic_info.html?gt_mainDomain.id=58c9d8a0d9c711e48b7900163e003dd0
export function votive(a,crowned,small=false,near=false){
  mandorla(a,small);
  if(!small)return seatedFigure(a,crowned,near);
  const sides=5;
  // Knees overlap the lower hem of the robe. The neck rises out of the
  // shoulders, leaving a dark channel that separates chin and chest.
  relief(a,[
    [.145,.431,.252,shade],[.258,.571,.387,edge],[.394,.568,.409,face],
    [.487,.456,.335,shade],[.606,.368,.284,face],[.886,.352,.241,face],
    [1.011,.318,.222,edge],[1.088,.151,.176,shade],[1.174,.111,.147,cut]
  ],sides,.014);
  relief(a,[
    [1.085,.064,.217,cut],[1.138,.118,.277,face],[1.237,.176,.298,face],
    [1.358,.187,.29,edge],[1.461,.168,.248,shade],[1.532,.096,.181,shade]
  ],sides,.015);
  relief(a,[[1.397,.18,.27,shade],[1.526,.179,.24,shade],
    [1.677,.072,.183,face],[1.717,.012,.061,shade]],5,.017);
  ridge(a,[[-.269,.884,.216],[0,.619,.345],[.266,.838,.216]],.078,edge);
}

// Recumbent lions on the eight corners of the sutra pedestal.
// The head rises between two outstretched forepaws to support the lotus.
export function lionSupport(a){
  relief(a,[
    [-.187,.152,.126,shade],[-.063,.14,.105,face],[.051,.159,.14,face],
    [.124,.126,.144,edge],[.157,.051,.055,shade]
  ],6,-.02);
  relief(a,[[-.102,.061,.092,shade],[-.067,.101,.125,face],
    [.01,.094,.117,edge],[.037,.042,.051,cut]],6,.065);
  for(const s of [-1,1]){
    ridge(a,[[s*.018,.052,.135],[s*.069,.082,.116],[s*.135,.092,.047]],.028,edge);
    ridge(a,[[s*.029,.038,.118],[s*.071,.039,.108],[s*.095,.052,.088]],.016,deep,.011);
    ridge(a,[[s*.086,-.044,.062],[s*.111,-.108,.122],
      [s*.124,-.158,.16],[s*.123,-.189,.125]],.049,face,.067);
  }
}
