import {contour,pedestal,ridge,stoneTone,volute} from './temple-carving.js';

import {beard,brocade,cub,gorget} from './temple-lion-ornament.js';

const {PI,sin,cos}=Math;
const {root,cut,deep,shade,face,edge}=stoneTone;
const sides=[-1,1];

// Guardian lions face the approach (+Z). Only the head turns slightly
// inwards. The outside paw bears the weight on a cub or a brocade ball.
function body(a,side){
  contour(a,[
    [0,.61,.62,0,-.29,root],[.16,.657,.659,0,-.294,shade],
    [.38,.674,.659,0,-.307],[.609,.611,.672,0,-.314],
    [.78,.523,.572,0,-.226],[.921,.494,.547,0,-.144],
    [1.096,.569,.56,0,-.094],[1.268,.594,.576,0,-.063],
    [1.452,.528,.515,0,-.034,shade],[1.71,.407,.443,0,.082,cut]
  ],20,([x,y,z],q,i)=>{
    const chest=i>=5?.053*sin(2*q):0;
    return [x+chest*cos(q),y,z+chest*sin(q)];
  });
  for(const s of sides){
    const x=s*.436;
    contour(a,[
      [.003,.273,.416,x,-.342,cut],[.085,.329,.476,x,-.342],
      [.246,.33,.509,x,-.357],[.555,.317,.448,x,-.258],
      [.783,.275,.371,x,-.208],[.911,.205,.251,x,-.185],
      [1.037,.043,.05,x,-.181,shade]
    ],10);
    const lifted=s===side,base=lifted?.468:.004,u=s*.371,f=lifted?.6:.493;
    contour(a,[
      [base+.101,.161,.163,u,f-.056,shade],[base+.236,.172,.167,u,f-.11],
      [base+.294,.149,.174,u,f-.171],[.825,.182,.196,s*.39,.229],
      [1.07,.239,.248,s*.36,.141],[1.285,.194,.207,s*.307,.11],
      [1.43,.069,.082,s*.302,.109,shade]
    ],10);
    // Widest part of each paw is low. The three toes are cut directly
    // into the forward edge, with a nick between the pads.
    contour(a,[
      [base,.198,.244,u,f,cut],[base+.068,.22,.263,u,f],
      [base+.141,.211,.251,u,f],[base+.197,.176,.206,u,f-.036],
      [base+.229,.112,.135,u,f-.067,shade]
    ],16,([X,Y,Z],q,i)=>[X,Y,Z+(i<4&&cos(q)>0?.027*cos(q*8)*cos(q):0)]);
    for(const k of [-1,1])ridge(a,[
      [u+k*.072,base+.028,f+.215],[u+k*.074,base+.114,f+.216],
      [u+k*.069,base+.168,f+.188],[u+k*.061,base+.196,f+.109]
    ],.011,cut,.007);
  }
  // A bent, chisel-cut scroll tail climbs the rear haunch.
  a.path([[side*.15,.33,-.724],[side*.589,.587,-.773],
    [side*.72,.89,-.644],[side*.66,1.125,-.51]],.096,shade,6,7);
  a.place([side*.662,1.141,-.504],1,()=>volute(a,0,0,0,.211,side),side*2.17);
  gorget(a);
}

function eyes(a,s){
  a.place([s*.239,2.068,.637],1,()=>{
    // Orbit, lid, globe and the shallowly bored iris are one relief.
    const rings=[
      [.167,.136,-.039,shade],[.162,.123,.008,face],[.128,.101,.047,edge],
      [.121,.087,.037,cut],[.097,.078,.066,face],[.057,.055,.087,face],
      [.046,.046,.089,cut],[.034,.033,.081,deep],[.001,.001,.072,deep]
    ];
    a.sheet(12,rings.length-1,(u,v,j,i)=>{
      const t=u*PI*2,[w,h,z]=rings[i],x=w*sin(t);
      return [x-.013*s*v,h*cos(t)+.19*x*s-.011*v,z];
    },(u,v)=>rings[Math.round(v*(rings.length-1))][3],true,[.25,.05]);
  },s*.4);
  // Crescent eyebrow with a turned-up outer tip and a secondary tool line.
  ridge(a,[[.064*s,2.116,.691],[s*.157,2.212,.688],[s*.28,2.247,.646],
    [s*.385,2.237,.589],[s*.482,2.265,.476]],.064,face,.066);
  ridge(a,[[.114*s,2.231,.662],[.223*s,2.295,.628],[.35*s,2.304,.553],
    [.421*s,2.333,.483]],.021,edge,.022);
}

function muzzle(a,open){
  const offset=open?0:.082;
  contour(a,[
    [1.357+offset,.053,.047,0,.446,cut],[1.423+offset,.257,.26,0,.501,shade],
    [1.519+offset,.352,.317,0,.543],[1.58+offset,.365,.317,0,.574,edge],
    [1.63+offset,.332,.292,0,.56,shade],[1.739,.385,.288,0,.566,deep],
    [1.819,.378,.303,0,.594,cut],[1.883,.342,.283,0,.581]
  ],16,([x,y,z],q,i)=>[x,y+(i>=3&&i<=6?.101*(1-cos(q)):0),z]);
  if(open){
    a.oval(0,1.632,.797,.147,.045,.075,shade,0,8);
    for(const s of sides)a.pole([s*.218,1.813,.815],[s*.195,1.657,.836],.052,
      edge,7,.013);
  }
  for(const s of sides){
    // Cheek pads flare into the folded upper lip.
    contour(a,[
      [1.736,.085,.082,s*.143,.819,cut],[1.761,.157,.121,s*.159,.805,edge],
      [1.831,.213,.171,s*.182,.752],[1.931,.205,.157,s*.192,.711],
      [2.011,.121,.099,s*.145,.636,shade]
    ],10);
    for(let i=0;i<2;i++)ridge(a,[
      [s*.208,1.834+i*.046,.919-i*.019],[s*.278,1.821+i*.049,.898-i*.017],
      [s*.366,1.848+i*.048,.799-i*.011],[s*.405,1.906+i*.037,.66]
    ],.012,shade,.011);
  }
  contour(a,[
    [1.878,.038,.057,0,.856,cut],[1.911,.133,.123,0,.855,shade],
    [1.951,.21,.139,0,.823],[2.03,.208,.154,0,.783,edge],
    [2.065,.131,.151,0,.727],[2.152,.07,.071,0,.636,shade]
  ],12);
  for(const s of sides){
    a.oval(s*.128,1.961,.938,.052,.033,.023,deep,[0,s*.3,s*.42],8);
    ridge(a,[[s*.073,1.97,.966],[s*.117,2.005,.948],[s*.17,1.994,.912],
      [s*.19,1.955,.88]],.016,edge,.014);
  }
}

function head(a,side){
  contour(a,[
    [1.326,.228,.22,0,.131,cut],[1.472,.433,.362,0,.156,shade],
    [1.735,.533,.483,0,.178],[1.966,.574,.481,0,.211],
    [2.161,.545,.452,0,.224],[2.327,.489,.417,0,.182],
    [2.471,.359,.306,0,.169],[2.529,.068,.079,0,.146,shade]
  ],16);
  // The back of the mane is a continuous scalloped mantle, not a ring
  // of separate balls. Its front edge rolls into the individual curls.
  contour(a,[
    [1.187,.223,.185,0,-.17,cut],[1.371,.489,.405,0,-.137,shade],
    [1.726,.623,.492,0,-.129],[2.102,.642,.485,0,-.086],
    [2.372,.535,.386,0,-.063],[2.531,.336,.271,0,-.031],
    [2.582,.01,.01,0,.011,shade]
  ],24,([x,y,z],t,i)=>{
    const dr=.033*cos(10*t+i*.72);
    return [x+dr*sin(t),y,z+dr*cos(t)];
  });
  for(let j=0;j<13;j++){
    const t=(j-6)*.382,c=cos(t),s=sin(t),r=.171+.012*cos(5*t);
    a.place([.589*s,1.974+.573*c,.445+.061*c],1,
      ()=>volute(a,0,0,0,r,t<0?-1:1),s*.56);
  }
  for(const s of sides){
    a.place([s*.539,2.306,.214],1,()=>{
      contour(a,[
        [-.172,.088,.088,0,0,shade],[.02,.182,.139,s*.04,0],
        [.17,.148,.101,s*.074,0,edge],[.254,.03,.026,s*.104,0,face]
      ],10);
      a.oval(.064*s,.071,.106,.099,.115,.032,cut,[0,0,-s*.37],8);
      ridge(a,[[s*.021,-.012,.128],[s*.093,.046,.145],
        [s*.117,.126,.126],[s*.092,.175,.101]],.023,face);
    },s*.37);
    eyes(a,s);
    for(let j=0;j<2;j++)ridge(a,[
      [s*.326,1.721+j*.074,.684],[s*.409,1.786+j*.068,.591],
      [s*.461,1.89+j*.056,.518],[s*.442,1.974+j*.042,.538]
    ],.033,j?edge:shade,.03);
  }
  muzzle(a,side===1);
  beard(a,side);
  ridge(a,[[-.185,2.305,.555],[0,2.27,.634],[.185,2.305,.555]],.018,shade);
  ridge(a,[[-.172,2.347,.52],[0,2.32,.611],[.172,2.347,.52]],.016,edge);
}

export function guardian(B,x,y,z,side){
  const a=B.stone;
  a.part(side===1?'护山石狮 · 绣球':'护山石狮 · 幼狮',()=>a.place([x,y,z],1,()=>{
    pedestal(a);
    a.place([0,.903,0],1,()=>{
      body(a,side);
      a.place([0,0,0],1,()=>head(a,side),-.125*side);
      a.place([side*.371,.248,.607],1,()=>side===1?brocade(a):cub(a));
    });
  }));
}
