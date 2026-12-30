import {bead,contour,rosette,stoneTone,stroke,volute} from './temple-carving.js';

const {PI,sin,cos,abs,sqrt}=Math;
const {cut,deep,shade,face,edge}=stoneTone;
const sides=[-1,1];

function tassel(a,x,y,z,r,length){
  contour(a,[
    [y-length,r*.9,r*.81,x,z,shade],[y-.93*length,r,r*.88,x,z,edge],
    [y-.42*length,r*.676,r*.63,x,z,face],[y-.31*length,r*.61,r*.61,x,z,cut],
    [y-.24*length,r*.79,r*.79,x,z,edge],[y-.16*length,r*.78,r*.78,x,z,shade],
    [y-.13*length,r*.59,r*.59,x,z,cut],[y,r*.31,r*.31,x,z,face]
  ],12,([X,Y,Z],t,i)=>{
    const flute=i<3?r*.099*cos(6*t):0;
    return [X+flute*sin(t),Y+(i===0?.006*cos(t*6):0),Z+flute*cos(t)];
  });
  for(let i=-2;i<=2;i++){
    const t=i*.55;
    stroke(a,[[x+.58*r*sin(t),y-.32*length,z+.61*r*cos(t),r*.036],
      [x+.8*r*sin(t),y-.642*length,z+.781*r*cos(t),r*.072],
      [x+.96*r*sin(t),y-.968*length,z+.84*r*cos(t),r*.038]],cut,4,3);
  }
}

export function gorget(a){
  // A broad saddle-shaped band follows both shoulders. At the front the
  // two ends drop down into a scalloped bib and an open bronze-bell motif.
  const chain=t=>{
    const c=cos(t);
    return [.594*sin(t),1.218-.208*c-.077*c**3,.576*c-.012];
  };
  a.sheet(32,6,(u,v,j,i)=>{
    const t=(u-.5)*PI*2,[x,y,z]=chain(t);
    const bevel=[-.063,.033,.048,.022,.047,.029,-.061][i];
    return [x+sin(t)*bevel,y+(v-.5)*.24,z+cos(t)*bevel];
  },(u,v)=>[cut,face,edge,shade,edge,face,cut][Math.round(6*v)],false,[1.264,.087]);
  for(let j=-7;j<=7;j++){
    const t=.173*j,[x,y,z]=chain(t);
    a.place([x+.04*sin(t),y,z+.04*cos(t)],1,()=>{
      if(j%3===0)rosette(a,0,0,.012,.075,6);
      else{
        bead(a,0,0,.011,.039,face);
        bead(a,0,.067,.002,.014,edge);
        bead(a,0,-.068,.004,.015,edge);
      }
    },t);
  }
  for(const s of sides){
    stroke(a,[[s*.529,1.214,.276,.014],[s*.512,1.12,.364,.037],
      [s*.46,1.009,.423,.041],[s*.37,.938,.478,.036],
      [s*.24,.879,.573,.031],[s*.107,.857,.616,.016]],face,14,6,true);
    a.place([s*.409,.944,.482],1,()=>{
      rosette(a,0,0,.013,.077,6);
      tassel(a,0,-.056,.042,.055,.212);
    },s*.47);
    // Side swags terminate in a drooping stone knot rather than a
    // detached slab. They also break up the outline of the forelegs.
    stroke(a,[[s*.528,1.113,.262,.014],[s*.599,.994,.264,.043],
      [s*.609,.852,.222,.05],[s*.56,.758,.175,.042],
      [s*.52,.68,.207,.02]],shade,10,6,true);
  }
  const z=.592;
  contour(a,[
    [.51,.139,.129,0,z,cut],[.537,.176,.157,0,z,face],
    [.563,.186,.166,0,z,edge],[.591,.161,.15,0,z,shade],
    [.637,.144,.139,0,z,edge],[.753,.127,.127,0,z,face],
    [.807,.112,.109,0,z,shade],[.832,.068,.067,0,z,edge],
    [.864,.031,.031,0,z,cut]
  ],16,([x,y,d],t,i)=>[x,y+(i<4?.008*cos(t*6):0),d]);
  a.oval(0,.516,z,.054,.071,.054,shade,0,9);
  a.ring(0,.858,.621,.058,.018,edge,0,12,5);
  rosette(a,0,.692,.724,.063,6);
  for(const s of sides)stroke(a,[[s*.127,.623,.678,.004],
    [s*.107,.676,.689,.011],[s*.093,.753,.678,.008],
    [s*.059,.798,.688,.003]],cut,6,3);
}

export function beard(a,side){
  const dy=side===1?0:.082;
  for(let j=-4;j<=4;j++){
    const s=j/4,w=.044-.009*abs(s);
    stroke(a,[[s*.233,1.526+dy,.813-.065*s*s,.012],
      [s*.251,1.443+dy,.768-.051*s*s,w],
      [s*.207,1.329+dy+.073*s*s,.712-.03*s*s,w*1.22],
      [s*.149,1.226+dy+.081*s*s,.681,w*.77],
      [s*.125,1.132+dy+.093*s*s,.708,.005]],j%2?face:edge,11,6,true);
  }
  for(const s of sides){
    stroke(a,[[s*.151,1.763,.915,.012],[s*.277,1.732,.862,.032],
      [s*.358,1.687,.768,.043],[s*.389,1.631,.721,.038],
      [s*.433,1.62,.679,.026],[s*.468,1.65,.623,.006]],face,11,6,true);
    for(let i=0;i<3;i++){
      const u=i*.064;
      stroke(a,[[s*(.431+u),1.789,.633-u,.026],
        [s*(.407+u),1.64,.652-u,.054],[s*(.363+u),1.493,.658-u,.055],
        [s*(.266+u),1.378+i*.037,.634-u,.034],[s*(.248+u),1.275+i*.049,.661-u,.004]],
      i===1?edge:face,10,6,true);
    }
  }
}

export function brocade(a){
  a.oval(0,0,0,.251,.251,.251,shade,0,20);
  // Crossed woven bands follow two great circles. Their raised selvage
  // edges stay on the sphere as the viewer walks around the pedestal.
  for(const angle of [-.78,.78,PI*.5]){
    const C=cos(angle),S=sin(angle);
    a.sheet(26,6,(u,v,j,i)=>{
      const t=2*PI*u,b=(v-.5)*.239,r=[.249,.264,.264,.258,.264,.264,.249][i];
      const p=sin(t)*cos(b),q=sin(b);
      return [r*(p*C+q*S),r*(p*S-q*C),r*cos(t)*cos(b)];
    },(u,v)=>[cut,face,edge,shade,edge,face,cut][Math.round(v*6)],true,[.55,.031]);
  }
  for(let i=-1;i<=1;i++){
    a.place([0,0,0],1,()=>{
      const r=i===0?.104:.062;
      a.ring(0,0,.236,r,.012,edge,0,16,5);
      rosette(a,0,0,.253,r,8);
      bead(a,0,0,.276,r*.23);
    },i*1.39);
  }
  for(const s of sides){
    stroke(a,[[s*.028,-.042,.276,.01],[s*.087,-.101,.267,.025],
      [s*.161,-.147,.196,.021],[s*.246,-.162,.146,.023],
      [s*.307,-.219,.112,.014],[s*.372,-.232,.113,.003]],edge,11,5,true);
  }
}

function cubHead(a){
  contour(a,[
    [-.143,.047,.061,0,.012,shade],[-.119,.116,.132,0,.006,face],
    [-.058,.163,.157,0,.006,edge],[.027,.174,.153,0,.01,face],
    [.083,.148,.123,0,0,face],[.135,.111,.108,0,-.013,shade],
    [.161,.007,.012,0,-.025,cut]
  ],14);
  for(let j=-4;j<=4;j++){
    const q=j*.456;
    volute(a,.167*sin(q),.018+.132*cos(q),.066+.012*cos(q),.055,j<0?-1:1);
  }
  for(const s of sides){
    a.oval(s*.071,.047,.156,.041,.033,.02,shade,0,10);
    a.oval(s*.069,.054,.17,.019,.018,.012,deep,0,8);
    stroke(a,[[s*.018,.078,.145,.005],[s*.062,.094,.135,.017],
      [s*.113,.088,.112,.013],[s*.136,.104,.089,.005]],edge,7,5,true);
    a.oval(s*.058,-.009,.171,.071,.049,.044,face,0,10);
    stroke(a,[[s*.021,-.034,.195,.004],[s*.089,-.035,.199,.011],
      [s*.123,-.007,.162,.004]],shade,6,4,true);
  }
  a.oval(0,-.067,.157,.086,.04,.042,cut,0,10);
  a.oval(0,-.086,.151,.079,.028,.049,edge,0,9);
  a.oval(0,.022,.206,.052,.03,.024,shade,0,10);
  for(const s of sides)a.oval(s*.024,.024,.226,.012,.008,.005,deep,0,6);
}

export function cub(a){
  // Its rump is under the mother's paw. A curved spine, folded leg,
  // lifted chin and outstretched forepaws remain readable from the path.
  contour(a,[
    [-.247,.273,.157,-.131,.059,cut],[-.18,.362,.199,-.113,.088,shade],
    [-.092,.334,.22,-.123,.125,face],[.016,.287,.201,-.086,.109,face],
    [.133,.224,.174,-.092,.046,edge],[.215,.152,.122,-.052,.009,shade],
    [.242,.078,.065,-.054,.005,cut]
  ],14,([x,y,z])=>[x,y,z+.198*x]);
  contour(a,[
    [-.195,.091,.089,.092,.237,shade],[-.113,.14,.131,.097,.263,face],
    [.006,.127,.109,.141,.268,edge],[.126,.074,.093,.169,.265,shade]
  ],10);
  a.oval(-.287,-.103,.148,.183,.152,.169,face,0,11);
  stroke(a,[[-.264,-.09,.244,.074],[-.198,-.164,.317,.071],
    [-.107,-.186,.338,.061],[-.044,-.194,.352,.043]],face,9,7,true);
  for(const s of sides){
    const x=.14+s*.095;
    stroke(a,[[x,-.091,.251,.071],[x+.003,-.149,.302,.054],
      [x+.043,-.179,.351,.051],[x+.082,-.186,.389,.058]],face,9,6,true);
    for(let j=-1;j<=1;j++)a.oval(x+.092+j*.031,-.204,.401,.021,.033,.049,edge,0,6);
  }
  stroke(a,[[-.366,-.141,.051,.052],[-.451,-.036,.067,.038],
    [-.457,.102,.104,.034],[-.39,.157,.138,.03],[-.323,.119,.151,.019]],shade,11,6,true);
  volute(a,-.347,.104,.157,.067,-1);
  a.place([.178,.025,.302],1,()=>a.rotateZ(0,0,.241,()=>cubHead(a)),.554);
}
