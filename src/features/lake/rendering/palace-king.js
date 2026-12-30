import * as T from 'three';
import {sculpt,metal,light,silk,fiber} from './palace-sculpt.js';
const {sin,cos,PI}=Math,TAU=2*PI,S=[-1,1];
const brass=0xe5a44a,gold=0xffd584,copper=0xa4481f,black=0x0c1b26,ink=0x132839,
  teal=0x206f73,jade=0x62b3a8,azure=0x4bfce4,snow=0xe6f9de,mane=0xbedbcb,
  cinnabar=0xb8382d,sapphire=0x105770,ivory=0xffefc1;
const flutter=(u,v)=>.055*v**2;

function diadem({oval,band,form,tube,surface}){
  form(black,[[5.54,.585,.445],[5.78,.556,.387],[5.88,.46,.35],[6.055,.4,.277]],30);
  for(const [y,w,d] of [[5.55,.59,.45],[5.77,.568,.394],[6.04,.445,.31]])band(brass,0,y,0,w,d,.034);
  for(let i=-5;i<=5;i++){
    const a=i*.307,x=.576*sin(a),z=.435*cos(a);
    oval(gold,x,5.665,z,.058,.119,.036,-a*.087,metal,9);
    oval(i?teal:cinnabar,x,5.672,z+.034,.037,.068,.021,0,metal,9);
  }
  // Flat ceremonial board with a subtly rolled rim, nine pendant strings
  // of jade and a single vermilion cabochon marking the meridian.
  surface(black,42,3,(u,v)=>{
    const a=u*TAU;
    return [.564*Math.sign(sin(a))*Math.abs(sin(a))**.32,6.035+v*.113-.077*cos(a),
      .762*Math.sign(cos(a))*Math.abs(cos(a))**.37];
  });
  for(const s of S){
    tube(gold,[[s*.53,6.154,-.722],[s*.567,6.121,0],[s*.53,6.012,.722]],.021,metal);
    tube(brass,[[-.53,6.086-s*.07,s*.722],[0,6.086-s*.07,s*.771],[.53,6.086-s*.07,s*.722]],.035,metal);
  }
  surface(0x173538,8,4,(u,v)=>[(u-.5)*1.092,6.148-.077*(v*2-1),(v-.5)*1.48],0,0,true);
  for(let i=-4;i<=4;i++){
    const x=i*.119,len=5+Math.abs(i)%3,drop=6.012-len*.069;
    tube(brass,[[x,6.01,.747],[x,drop,.771]],.009,metal,5);
    for(let j=0;j<len;j++)oval(j%3===1?gold:0x7bdfbf,x,5.975-j*.069,.762,.027,.032,.026,0,metal,7);
    oval(i?azure:cinnabar,x,drop-.018,.776,.031,.048,.029,0,i?light:metal,8);
  }
}
function regalHead(root,mat){
  const head=sculpt(),eyes=sculpt(),irises=sculpt(),jaw=sculpt();
  const {form,tube,oval,surface}=head;
  form(jade,[[4.45,.23,.19,.04],[4.53,.352,.24,.083],[4.68,.501,.32,.06],
    [4.9,.562,.388,.022],[5.13,.604,.443,.021],[5.3,.594,.465],[5.51,.561,.423],
    [5.64,.474,.362],[5.77,.359,.28],[5.86,.085,.11]],42);
  form(0x85c4a8,[[4.716,.2,.166,.482],[4.779,.384,.328,.539],
    [4.861,.432,.37,.583],[4.955,.369,.353,.552],[5.058,.253,.274,.412],
    [5.222,.151,.155,.382],[5.379,.009,.044,.411]],36);
  // The lips wrap around the muzzle. Their outer corners meet near the
  // hinge, while the lower lip and beard follow the articulated jaw.
  const mouth=(u,dy,dz)=>{
    const x=2*u-1;
    return [.365*x,4.739+.057*x*x+.006*cos(PI*3*x)+dy*(1-.66*x*x),.886-.278*x*x+dz];
  };
  const curve=(dy,dz)=>Array.from({length:15},(_,i)=>mouth(i/14,dy,dz));
  surface((u,v)=>v>.77?0x75473d:0x583635,28,4,(u,v)=>mouth(u,-.102+.122*v,-.052+.037*v),0,0,true);
  tube(0x73ae94,curve(.043,-.038),[.015,.048,.054,.048,.015],0,11,28);
  tube(0x587a69,curve(.026,.001),[.009,.018,.022,.018,.009],0,9,28);
  jaw.oval(0x94ba9c,0,4.636,.566,.365,.109,.331,0,fiber,28);
  jaw.tube(0x91ac8f,curve(-.047,-.017),[.013,.043,.053,.043,.013],fiber,12,28);
  jaw.tube(0x907963,curve(-.024,.004),[.005,.015,.018,.015,.005],fiber,9,28);
  jaw.oval(0x98b7aa,0,4.574,.544,.311,.116,.24,0,fiber,22);
  for(const s of S){
    // Fluted, branching antlers, swept ear rims and sculpted side fins.
    const horn=[[s*.435,5.48,-.019],[s*.717,5.811,-.13],[s*.973,6.205,-.373],
      [s*1.18,6.45,-.44],[s*1.226,6.8,-.48]];
    tube(gold,horn,[.135,.116,.081,.053,.005],metal,13,22);
    tube(gold,[horn[1],[s*.691,6.053,-.155],[s*.76,6.382,-.243]],[.073,.05,.005],metal);
    tube(brass,[horn[2],[s*1.183,6.181,-.327],[s*1.462,6.386,-.281]],[.056,.036,.004],metal);
    tube(gold,[horn[3],[s*1.048,6.596,-.453],[s*.98,6.738,-.456]],[.041,.031,.002],metal);
    for(let r=0;r<4;r++)oval(r%2?brass:copper,s*(.529+.034*r),5.587+.038*r,-.071,.143,.029,.133,-s*.79,metal);
    surface((u,v)=>v>.8?brass:0x3b928a,16,7,(u,v)=>[s*(.492+.532*u),
      5.104+.44*u+.22*sin(u*PI)*(v-.52)*2,-.047-.131*u+.11*sin(v*PI)*sin(u*PI)],0,0,true);
    for(let i=0;i<8;i++){
      const t=i/7;
      tube(i%3?teal:brass,[[s*.421,5.33-.67*t,-.123],[s*(.739+.097*sin(PI*t)),5.423-.66*t,-.204],
        [s*(.935+.19*sin(t*PI)),5.57-1.042*t,-.416]],
        [.134,.166-.051*t,.002],i%3?0:metal,8,9,flutter);
    }
    // Scallops follow the convex cheek rather than a flat face sticker.
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const a=.62+i*.217+(j%2)*.08;
      const y=5.021-j*.089;
      const w=.569-.031*j;
      const xpos=s*w*sin(a),z=(.417-.03*j)*cos(a)+.041;
      tube(i%2?0x3f938a:0x99d8b0,[[xpos-.056,y,z-.009],[xpos,y-.063,z+.032],[xpos+.053,y+.01,z]],.013,metal,5,5);
    }
    // Almond-shaped dark sockets still show the eyelid crease in a blink.
    const x=s*.294;
    oval(0x173b3e,x,5.139,.414,.204,.089,.079,s*.19,0,23);
    eyes.oval(ivory,x,5.153,.437,.167,.101,.086,s*.147,0,24);
    irises.oval(0xe9a648,x-s*.02,5.145,.512,.079,.083,.019,0,metal,21);
    irises.oval(0x15232a,x-s*.022,5.145,.531,.023,.073,.014,0,0,18);
    irises.oval(snow,x-s*.051,5.179,.541,.021,.02,.012,0,light,10);
    tube(ink,[[s*.11,5.117,.489],[s*.269,5.242,.483],[s*.437,5.25,.398],[s*.547,5.251,.284]],
      [.011,.038,.031,.009],0,9);
    for(let j=0;j<4;j++){
      tube(j%2?mane:snow,[[s*.12,5.233+j*.024,.455],[s*.337,5.327+j*.033,.468],
        [s*.602,5.382+j*.028,.291],[s*(.834-j*.047),5.592+j*.042,.11]],
      [.037,.041,.03,.003],fiber,9,13,flutter);
    }
    oval(0x428477,s*.183,4.936,.871,.162,.103,.142,s*.194,0,20);
    oval(black,s*.19,4.949,.983,.085,.048,.039,s*.243,0,15);
    tube(gold,[[s*.087,4.977,.957],[s*.18,5.019,.989],[s*.301,4.981,.938]],.014,metal,7);
    tube(ivory,[[s*.289,4.777,.83],[s*.317,4.667,.854],[s*.372,4.593,.819]],[.054,.036,.002],0,12);
    // Long flowing whiskers and beard strands are animated by the current.
    for(let j=0;j<4;j++){
      tube(j===0?gold:j%2?0xb7cbbd:0xcce4d6,[[s*.264,4.87-j*.029,.806],[s*.54,4.754-j*.042,.819],
        [s*.925,4.699-j*.08,.692],[s*1.324,4.844-j*.107,.477],
        [s*(1.621-.124*j),5.045-j*.162,.379]],[.041,.046,.031,.019,.002],j?fiber:metal,8,21,flutter);
      tube(j%2?mane:snow,[[s*.438,4.826-j*.036,.253],[s*.542,4.579-j*.092,.418],
        [s*(.733-.051*j),4.317-j*.129,.26]],[.083,.084,.002],fiber,8,11,flutter);
    }
  }
  for(let i=-7;i<=7;i++){
    const a=i/7;
    jaw.tube(i%3?0x9ab9b2:0xcbdccd,[[a*.266,4.59,.673-.095*a*a],[a*.274,4.353,.774],
      [a*.153+.073,4.003+.266*a*a,.739],[a*.13-.063,3.692+.491*a*a,.876]],
    [.061,.067,.043,.002],fiber,9,15,flutter);
  }
  diadem(head);
  const skull=head.mesh(root,mat,'澜衡 · 角冠与龙首',[0,4.443,.003]);
  const gaze=eyes.mesh(skull,mat,'眼睑',[0,5.147,.387]);
  const pupils=irises.mesh(gaze,mat,'琥珀瞳',[0,5.147,.387]);
  pupils.position.set(0,0,0);
  const chin=jaw.mesh(skull,mat,'颌骨与银髯',[0,4.709,.327]);
  gaze.position.sub(skull.position);chin.position.sub(skull.position);
  return (t,viewer,breath,speech,nod)=>{
    const blink=(t+1.3)%4.71;
    gaze.scale.y=1-.967*Math.exp(-((blink-.19)**2)/.0046);
    pupils.position.x=.044*(viewer?.yaw||0)+.005*sin(t*1.72);
    pupils.position.y=.026*(viewer?.pitch||0)+.003*sin(t*1.11);
    skull.rotation.y=.067*sin(.59*t)+.046*sin(.91*t)+(viewer?.yaw||0)*.34;
    skull.rotation.x=.043+.018*sin(1.14*t)+(viewer ? .037+.06*nod-.18*viewer.pitch : 0);
    skull.position.y=4.443+breath;
    chin.rotation.x=.008+.008*cos(1.8*t)+(viewer?speech*.047*(1+sin(t*13.8)*.73+sin(t*7.3)*.22):0);
  };
}

function hand({oval,tube},s){
  const h=s>0?3.258:3.073,x=s*1.101,z=1.23;
  oval(jade,x,h,z,.227,.109,.327,.059*s,0,20);
  for(let i=0;i<4;i++){
    const a=(i-1.5)*.093;
    const xx=x+s*a,dir=s>0?1:-1;
    const k=[.343,.377,.339,.253][i];
    const joint=[xx+s*a*.46,h+dir*.042,z+.282+k*.53];
    const end=[xx+s*a*.54,h+dir*(s>0?.211:.223),z+.253+k*.862];
    tube(jade,[[xx,h,z+.14],[xx+s*a*.29,h+.014*dir,z+.292],joint,end],
      [.062,.053,.047,.027],0,9,11);
    oval(0xdcede0,end[0],end[1],end[2],.033,.048,.032,0,metal,9);
    if(i===1)oval(gold,xx+s*a*.36,h+.029*dir,z+.312,.063,.061,.029,0,metal);
  }
  tube(jade,[[x-s*.132,h,z-.067],[x-s*.226,h+.047,z+.118],
    [x-s*.264,h+(s>0?.193:.034),z+.249],[x-s*.222,h+(s>0?.269:-.013),z+.351]],
  [.107,.089,.066,.032],0,9,13);
}

function robes(body,lower){
  const {oval,form,tube,band}=body;
  lower.form(ink,[[1.269,.893,.631,.807],[1.315,1.043,.893,.651],[1.668,.989,.879,.55],
    [2.19,.911,.894,.483],[2.646,.961,.89,.375],[2.84,.854,.798,.214],[3.18,.688,.49,.04]],76,silk,.077);
  // Two folded knee planes turn back under the wide, weighted hem.
  for(const s of S){
    lower.oval(sapphire,s*.512,2.729,.735,.47,.277,.664,-s*.099,silk,26);
    lower.oval(ink,s*.564,1.28,1.421,.248,.166,.413,-s*.065,0,18);
    lower.oval(brass,s*.565,1.252,1.664,.256,.093,.222,0,metal,17);
    for(let i=0;i<5;i++){
      const a=.23+i*.131;
      lower.tube(i%2?sapphire:teal,[[s*a,2.975,.743],[s*(a+.074),2.768,1.306],
        [s*(a+.022*sin(i)),2.347,1.377-.147*a],[s*(a+.141),1.804,1.423-.188*a],
        [s*(a+.155),1.321,1.568-.227*a]],[.079,.093,.067,.103,.062],silk,9,17);
    }
  }
  for(const y of [1.333,1.386,1.625])lower.band(brass,0,y,.639,1.078,.968,.024,metal,64);
  // Standing waves embroidered around the lower border.
  for(let i=-6;i<=6;i++){
    const a=i*.224;
    lower.tube(i%2?brass:gold,[-1,0,1].map(k=>[1.079*sin(a+k*.112),1.476+(k?.069:-.048),.628+.98*cos(a+k*.112)]),.019,metal,6,8);
  }
  form(sapphire,[[2.75,.778,.531,.131],[2.985,.744,.529,.072],[3.245,.692,.457,.043],
    [3.57,.766,.503,.025],[3.914,.906,.548,.013],[4.151,.925,.506,-.038],
    [4.308,.664,.46,-.029],[4.413,.435,.321,-.042],[4.633,.306,.283]],64,silk,.038);
  oval(jade,0,4.47,0,.335,.336,.302);
  band(cinnabar,0,3.084,.067,.766,.547,.083,silk);
  for(const y of [3.001,3.161])band(brass,0,y,.072,.766,.547,.021);
  for(let i=-5;i<=5;i++){
    const a=i*.279;
    oval(i?gold:azure,.757*sin(a),3.087,.08+.551*cos(a),.072,.074,.043,0,i?metal:light);
  }
  for(const s of S){
    for(let i=0;i<3;i++){
      tube([cinnabar,gold,teal][i],[[s*(.379+.077*i),4.416,.128],[s*(.427+.073*i),4.252,.427],
        [s*(.291+.073*i),4.009,.538],[s*.019,3.84-.09*i,.631]],
      [.048,.062,.046,.032],i===1?metal:silk);
    }
    const h=s>0?3.252:3.073;
    tube(sapphire,[[s*.663,4.015,0],[s*.942,3.78,.094],[s*1.212,3.323,.193],
      [s*1.152,h,.649],[s*1.101,h,.994]],[.383,.37,.4,.346,.224],silk,22,22);
    for(let k=0;k<3;k++){
      const x=s*(.92+.028*k),y=4.203-k*.132;
      oval(k===0?brass:teal,x,y,.021,.486,.169,.464,-s*.29,metal,19);
      tube(gold,[[x-s*.277,y+.083,.359],[x,y-.038,.498],[x+s*.308,y-.142,.363],
        [x+s*.527,y-.157,.103]],[.038,.052,.03,.007],metal);
    }
    for(let i=0;i<3;i++){
      const z=.748+.11*i;
      tube(i===1?cinnabar:brass,[[s*1.125,h,z],[s*1.112,h,z+.088]],.339-.029*i,i===1?silk:metal,22);
    }
    hand(body,s);
    // A pair of hanging lapels with relief piping and weighted jade tips.
    for(let i=0;i<3;i++){
      const a=s*(.217+i*.069);
      lower.tube(i===1?cinnabar:brass,[[a,3.029,.641],[a+.03*s,2.863,1.032],
        [a+.074*s,2.665,1.459],[a+.062*s,2.023,1.48],[a+.067*s,1.748,1.573]],
      i===1?.057:.02,i===1?silk:metal,7,15);
    }
    lower.oval(jade,s*.362,1.711,1.604,.104,.145,.063,0,metal);
  }
  // Twin gold cloud spirals on the brocade roundel.
  oval(ink,0,3.521,.568,.321,.312,.064,0,silk,23);
  for(const s of S){
    const loop=[];
    for(let j=0;j<=18;j++){
      const f=j/18,a=f*4.82,r=.307-f*.237;
      loop.push([s*(r*cos(a)+.052*f),3.521+s*r*sin(a),.638]);
    }
    tube(gold,loop,[.012,.029,.011],metal,6,22);
  }
  oval(azure,0,3.521,.65,.069,.069,.039,0,light);
}
function throne(kit,tail){
  const {block,disc,orb,rod,stroke,halo}=kit,z=-12.69;
  const tailPath=[[-.61,2.53,-.06],[-1.413,2.347,.138],[-1.74,1.723,.735],[-1.69,1.456,1.998],
    [-.884,1.386,2.546],[.453,1.363,2.277],[1.358,1.306,2.539],[1.655,1.424,3.161],[1.122,1.573,3.411]];
  tail.tube(teal,tailPath,[.333,.33,.303,.263,.235,.181,.155,.084,.007],0,20,57);
  const curve=new T.CatmullRomCurve3(tailPath.map(p=>new T.Vector3(...p)));
  for(let i=0;i<32;i++){
    const u=i/32,q=curve.getPoint(u),r=.331*(1-u**1.51);
    tail.oval(i%3?jade:brass,q.x,q.y+r*.74,q.z,r*.94,r*.346,r*.96,0,metal,10);
    tail.tube(gold,[[q.x,q.y+r*.87,q.z],[q.x-.032,q.y+r*1.489,q.z+.105]],[r*.222,.004],metal,6,2);
  }
  block(ink,0,2.04,z+.14,2.91,1.53,1.791);
  block(cinnabar,0,2.78,z+.25,2.82,.28,1.75);
  for(const y of [1.33,1.47,2.642,2.873])block(brass,0,y,z+.091,2.977,.065,1.912);
  // A dark scalloped backing gives the silver whiskers a clean silhouette.
  orb(ink,0,4.098,z-.892,2.071,2.611,.265);
  for(const r of [2.144,2.241,2.456]){
    stroke(r===2.241?azure:brass,u=>[r*sin(TAU*u),4.287+r*cos(TAU*u),z-.893],70,.048,r===2.241);
  }
  for(let j=0;j<32;j++){
    const a=TAU*j/32;
    const p=r=>[r*sin(a),4.287+r*cos(a),z-.88];
    rod(j%2?brass:gold,p(2.32),p(j%2?2.699:2.94),.101,false,true);
    orb(j%2?gold:azure,...p(2.445),.064,.064,.064,true);
  }
  for(const s of S){
    const x=s*1.255;
    block(copper,x,2.767,z+.279,.351,.806,1.546);
    block(gold,x,3.097,z+.34,.408,.081,1.748);
    orb(brass,x,2.958,z+1.079,.233,.228,.259);
    orb(azure,x,2.978,z+1.29,.114,.114,.058,true);
    for(let i=0;i<4;i++)disc(i%2?brass:teal,s*2.297,1.318+i*.144,z,.47-.053*i,.144);
    rod(brass,[s*2.297,1.661,z],[s*2.297,4.233,z],.101);
    orb(0xffc566,s*2.297,4.297,z,.237,.369,.237,true);
    halo(0xff8f25,s*2.297,4.297,z+.114,2.83);
  }
}
export function dragonKing(root,mat,kit){
  const king=new T.Group();king.position.set(0,0,-12.69);king.name='澜衡 · 青潭龙王';root.add(king);
  const lower=sculpt(),body=sculpt(),pearl=sculpt();
  throne(kit,lower);robes(body,lower);lower.mesh(king,mat,'金浪裳与龙尾');
  const chest=body.mesh(king,mat,'水纹衮服与双手',[0,3.071,0]);
  const head=regalHead(king,mat);
  pearl.oval(0xbafff3,1.096,3.773,1.543,.344,.344,.344,0,light,32);
  for(let j=0;j<3;j++){
    const q=[];
    for(let i=0;i<=36;i++){
      const a=TAU*i/36,twist=.276*sin(3*a)+.42*(j-1);
      const r=.349*cos(twist);
      q.push([1.096+r*cos(a),3.773+.349*sin(twist),1.543+r*sin(a)]);
    }
    pearl.tube(0x1cb9ac,q,.008,metal,5,46);
  }
  const gem=pearl.mesh(king,mat,'潮生珠',[1.096,3.773,1.543]);
  kit.halo(azure,1.096,3.777,-10.823,3.77,.65);
  return (t,viewer,speech,nod)=>{
    const breath=.022*sin(t*1.681);
    chest.scale.y=1+breath/1.391;
    gem.position.y=3.773+.048*sin(t*1.814);gem.rotation.y=t*.385;
    head(t,viewer,breath,speech,nod);
  };
}
