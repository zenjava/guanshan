import {Color} from 'three';
import {gateZ} from '../domain/palace.js';
import {sculpt,metal,light} from './palace-sculpt.js';
const {PI,sin,cos,sqrt,abs,max}=Math,tau=2*PI;
const gold=0xe8b35d,amber=0xb87537,bronze=0x784627,ivory=0xffda8a,
  lapis=0x1b6669,green=0x339089,dark=0x18313d,red=0x6e2c29;
const seq=(n,f)=>Array.from({length:n+1},(_,j)=>f(j/n));
const sides=[-1,1];

// A radial, tangent and binormal frame for the 2-turn helix. All scale
// seams, spines and claws follow this same frame, also on the rear face.
function coil(t,a,r=1){
  const b=t*2*tau+.811,dx=sin(b),dz=cos(b),neck=max(0,(t-.949)/.051);
  const k=.765+.324*neck*neck;
  const size=(.079+.184*sqrt(max(0,t))+.095*neck)*r;
  const along=size*sin(a),radius=k+size*cos(a);
  return [radius*dx-along*.575*dz,.769+t*6.826+along*.819,radius*dz+along*.575*dx];
}
function winding({surface,tube,band,form}){
  form((u,v)=>v>.87||v<.26?bronze:lapis,[
    [.611,.902,.902],[.707,.979,.979],[.78,.909,.909],[.833,.797,.797],[.866,.564,.564]
  ],36,metal);
  for(const [y,r] of [[.647,.925],[.796,.888],[8.641,.668]])band(gold,0,y,0,r,r,.041,metal,36);
  surface((u,v)=>abs(u-.5)<.208?gold:lapis,19,103,(u,v)=>coil(v,tau*u),metal);
  for(const s of sides)tube(gold,seq(66,t=>coil(t,s*1.814,1.01)),[.006,.011,.019],metal,6,92);
  const patina=new Color(0x215558),brass=new Color(0xdaa654),coat=new Color();
  for(let i=0;i<56;i++){
    const t=(i+.6)/56;
    for(let j=-3;j<=3;j++){
      const a=(j+.46*(i%2))*.452,ripple=.25+.241*sin(8*i+j*7);
      surface((u,v)=>v===1?ivory:v===0?0x573a29:coat.copy(brass).lerp(patina,ripple),5,3,(u,v)=>{
        const x=u*2-1;
        const b=a+.267*x*(1-.12*v),f=t-.0181*v+.008*v*x*x+.0036;
        return coil(f,b,1.017+.137*sin(PI*u)*sin(v*2.341));
      },metal,0,true);
    }
    const h=1.766+.126*sin(i*4);
    tube(i%4?green:gold,[coil(t,0,.964),coil(t-.002,.01,1.32),coil(t-.013,.029,h),coil(t-.019,.157,h+.043)],
      [.019+t*.058,.041+t*.03,.021,.0002],metal,7,8);
  }
  for(const [start,s] of [[.218,-1],[.421,1],[.703,-1],[.867,1]]){
    tube(amber,[coil(start,.51*s),coil(start-.031,1.056*s,1.834),coil(start-.017,1.714*s,2.042),
      coil(start+.015,2.169*s,1.489)],[.119,.098,.079,.091],metal,10,14);
    for(let j=-1;j<=1;j++){
      tube((u,v)=>v>.713?ivory:gold,[coil(start+.014,2.14*s,1.483),
        coil(start+.028+.013*j,2.217*s,1.513),coil(start+.034+.021*j,2.45*s,1.559),
        coil(start+.029+.023*j,2.733*s,1.288)],[.048,.043,.023,.0007],metal,7,10);
    }
  }
}

// Head in its own local frame, looking towards the visitor and turned
// inward across the causeway. Both pillars share the same two geometries.
function carvedHead({form,tube,surface,oval}){
  form((u,v)=>v<.245?amber:gold,[[-.219,.117,.132,.124],[-.164,.331,.362,.139],
    [-.047,.43,.481,.071],[.096,.448,.465,.022],[.238,.415,.363,-.017],
    [.318,.379,.324,-.019],[.381,.242,.224,-.036],[.422,.011,.022,-.049]],38,metal);
  // The long muzzle narrows behind the nostrils, above an open jaw.
  form((u,v)=>v>.787?gold:0xd69844,[[-.211,.184,.216,.679],[-.19,.27,.313,.677],
    [-.168,.289,.385,.632],[-.074,.277,.417,.629],[.02,.226,.344,.631],
    [.092,.173,.334,.406],[.211,.124,.237,.316],[.28,.018,.042,.278]],34,metal);
  oval(red,0,-.248,.476,.252,.14,.419,0,0,19);
  form(amber,[[-.443,.013,.045,.54],[-.421,.174,.32,.599],[-.39,.203,.383,.579],
    [-.331,.221,.413,.565],[-.315,.163,.411,.554],[-.331,.043,.121,.611]],28,metal);
  tube(0xc65b38,[[0,-.328,.493],[0,-.302,.736],[0,-.324,.947]],[.092,.061,.009],0,9,10);
  for(const s of sides){
    // Curved brow, layered eye and a recessed nose instead of dot lights.
    oval(0x5a3621,s*.299,.089,.349,.169,.121,.113,s*.17,metal,18);
    oval(ivory,s*.289,.094,.375,.131,.082,.107,s*.2,metal,17);
    oval(0x164a51,s*.293,.092,.442,.076,.074,.067,s*.08,0,16);
    oval(0x0a1c22,s*.295,.095,.476,.043,.062,.04,0,0,16);
    oval(0x9ffff7,s*.313,.122,.51,.012,.011,.011,0,light,9);
    tube(gold,[[s*.123,.121,.488],[s*.25,.179,.454],[s*.399,.208,.33],
      [s*.524,.221,.207],[s*.616,.345,.192]],[.022,.067,.069,.038,.001],metal,11,18);
    tube(bronze,[[s*.184,.061,.431],[s*.29,.022,.473],[s*.407,.047,.392],
      [s*.472,.102,.301]],[.006,.024,.021,.003],metal,8,13);
    oval(bronze,s*.142,-.019,.913,.078,.044,.057,-s*.31,0,15);
    tube(ivory,[[s*.062,-.025,.972],[s*.107,.021,.967],[s*.184,.022,.925],
      [s*.232,-.051,.869]],[.006,.027,.022,.003],metal,8,12);
    tube(ivory,[[s*.21,-.147,.867],[s*.229,-.252,.911],[s*.19,-.38,.927]],
      [.047,.034,.001],metal,9,10);
    for(let j=0;j<4;j++)tube(ivory,[[s*.266,-.137,.481+j*.076],[s*.251,-.255,.51+j*.076]],
      [.033,.0001],metal,6,4);
    const root=[s*.239,.262,-.067],fork=[s*.421,.701,-.394],tip=[s*.679,1.009,-.846];
    tube(gold,[root,[s*.347,.559,-.259],fork,[s*.554,.791,-.654],tip],
      [.116,.093,.074,.044,.001],metal,11,17);
    tube(ivory,[fork,[s*.458,.891,-.423],[s*.351,1.063,-.502]],[.053,.043,.001],metal,8,10);
    tube(gold,[[s*.362,.594,-.267],[s*.601,.744,-.266],[s*.763,.926,-.316]],
      [.058,.044,.001],metal,8,10);
    // Broad ridged mane blades with an inset central vein.
    for(let j=0;j<6;j++){
      const y=.273-j*.119,slant=.253-j*.126;
      const blade=(u,v)=>{
        const a=tau*u,r=(.043+.108*sin(v*PI)**.66)*(1-v**3)+.0002;
        return [s*(.354+.238*v+.092*sin(v*PI)+.604*r*cos(a)),
          y+.076*sin(v*1.8*PI)+slant*v+r*sin(a),.194-.844*v-.184*sin(PI*v)];
      };
      surface((u,v)=>v>.78?gold:j%2?lapis:green,10,12,blade,metal);
      tube(gold,seq(9,u=>blade(.131,u)),[.014,.024,.002],metal,6,12);
    }
    tube(ivory,[[s*.194,-.098,.881],[s*.399,-.194,1.133],[s*.68,-.382,1.336],
      [s*.842,-.166,1.579],[s*.788,.144,1.834],[s*.612,.198,1.786]],
      [.033,.026,.018,.014,.009,.0006],metal,7,29);
    for(let i=0;i<4;i++){
      const d=i/3;
      tube(i%2?amber:gold,[[s*(.146+d*.082),-.362,.761-.33*d],
        [s*(.132+.129*d),-.494,.743-.256*d],[s*(.17+.173*d),-.579,.477-.196*d],
        [s*(.173+.217*d),-.773+.107*d,.392-.133*d]],
        [.03,.054,.033,.0005],metal,7,11);
    }
  }
}

export function dragonGate(root,mat){
  const body=sculpt(),head=sculpt();
  winding(body);carvedHead(head);
  const coilMesh=body.mesh(root,mat,'双龙阙 · 错金叠鳞');
  const mask=head.mesh(root,mat,'双龙阙 · 金龙衔潮');
  for(const s of [-1,1]){
    const shell=s<0?coilMesh:coilMesh.clone(),face=s<0?mask:mask.clone();
    if(s>0)root.add(shell,face);
    shell.position.set(s*6.25,0,gateZ);shell.scale.x=-s;
    face.position.set(s*(6.25-.911),7.784,gateZ+.822);
    face.rotation.set(.017,-s*.952,-s*.093,'YXZ');face.scale.setScalar(1.135);
  }
}
