import {contour,ridge,stoneTone,volute} from './temple-carving.js';

const {face,shade,cut,deep,edge}=stoneTone;
const sides=[-1,1];

function elephant(a){
  contour(a,[
    [.407,.096,.154,0,.555,cut],[.527,.252,.252,0,.557,face],
    [.786,.306,.307,0,.526,edge],[1.02,.245,.231,0,.462,face],
    [1.112,.071,.095,0,.457,shade]
  ],10);
  // Work from the upturned tip towards the forehead so a continuous
  // sequence of sections sculpts the trunk without separate joints.
  contour(a,[
    [.116,.035,.037,0,.923,shade],[.167,.084,.129,0,.928,face],
    [.255,.096,.133,0,.894,face],[.459,.103,.105,0,.814,shade],
    [.623,.119,.117,0,.784,face],[.836,.148,.09,0,.743,edge]
  ],8);
  for(const s of sides){
    contour(a,[
      [.463,.061,.043,s*.26,.486,shade],[.727,.193,.113,s*.274,.451,face],
      [.949,.163,.111,s*.266,.414,edge],[.994,.031,.033,s*.21,.431,shade]
    ],8);
    ridge(a,[[s*.127,.8,.798],[s*.188,.789,.77],[s*.228,.803,.717]],.026,deep);
    a.pole([s*.157,.562,.733],[s*.216,.334,1.019],.061,edge,7,.012);
  }
}

function stag(a){
  contour(a,[
    [.438,.217,.248,0,.284,shade],[.773,.156,.191,0,.41,face],
    [1.017,.136,.156,0,.434,shade],[1.063,.152,.269,0,.518,face],
    [1.178,.183,.318,0,.539,edge],[1.296,.143,.169,0,.397,face],
    [1.332,.025,.029,0,.388,shade]
  ],10);
  for(const s of sides){
    a.pole([s*.109,1.186,.389],[s*.352,1.323,.245],.082,edge,7,.016);
    a.pole([s*.089,1.25,.38],[s*.229,1.652,.139],.048,face,6,.018);
    a.pole([s*.146,1.399,.291],[s*.268,1.543,.395],.031,face,6,.009);
    a.pole([s*.182,1.515,.227],[s*.196,1.711,.281],.027,edge,6,.009);
    ridge(a,[[s*.112,1.212,.697],[s*.154,1.204,.632],[s*.175,1.226,.526]],.018,deep);
  }
}

function lion(a){
  contour(a,[
    [.408,.161,.163,0,.393,cut],[.521,.224,.27,0,.519,shade],
    [.764,.327,.359,0,.494,face],[.958,.332,.299,0,.43,face],
    [1.114,.187,.226,0,.391,edge],[1.144,.012,.019,0,.38,shade]
  ],10);
  contour(a,[
    [.55,.088,.083,0,.733,cut],[.62,.173,.174,0,.712,face],
    [.782,.184,.14,0,.769,edge],[.844,.081,.073,0,.747,shade]
  ],8);
  for(const s of sides){
    ridge(a,[[s*.058,.833,.825],[s*.14,.831,.771],[s*.202,.85,.737]],.032,deep);
    ridge(a,[[s*.05,.859,.811],[s*.122,.898,.775],[s*.22,.918,.681]],.035,edge);
    volute(a,s*.29,.739,.538,.138,s);
    volute(a,s*.259,.991,.533,.115,s);
  }
}

// Four auspicious roof figures. The species are documented for Wannian,
// their poses and allocation to corners are original to this courtyard.
// https://news.bandao.cn/newsprint.asp?id=2448585
export function crest(a,index){
  const deer=index===2;
  contour(a,[
    [-.039,.293,.564,0,-.033,cut],[.133,.379,.661,0,-.018,shade],
    [.39,.388,.677,0,-.029,face],[.649,.302,.513,0,-.071,face],
    [.758,.112,.232,0,-.073,edge],[.777,.01,.091,0,-.062,shade]
  ],10);
  for(const s of sides){
    contour(a,[
      [.008,.119,.247,s*.197,.433,cut],[.088,.13,.311,s*.224,.436,face],
      [.159,.121,.298,s*.224,.434,edge],[.267,.11,.154,s*.205,.302,shade],
      [.411,.052,.098,s*.17,.257,face]
    ],8);
  }
  if(deer)stag(a);
  else if(index===0)lion(a);
  else elephant(a);
}
