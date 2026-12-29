import { MathUtils } from 'three';
import { gilt, pearl, satin, sides, silk, tau } from './sky-deity-craft.js';

const { PI, sin, cos, abs, sqrt, max } = Math;
const { lerp, smoothstep } = MathUtils;

function doublet(p, kit) {
  const { profile, neck, trunk, hips, chest, torso, grid, point, stroke, egg, ring, blossom, leaf, jewel } = p;
  const { cloth, dark, lining, metal, trim, skin, gem, id, robe } = kit;
  const lady = kit.lady, large=id==='lei', youth=id==='nezha', general=id==='yang';
  const waist = lady?.124:large?.165:.149;
  const bust = lady?.154:large?.209:.183;
  const shoulder = lady?.172:large?.217:.193;
  const depth = lady?.138:large?.148:.134;
  const rows = [
    [.852,.147,.108], [.914,waist+.024,.121], [.982,waist+.01,.114],
    [1.035,waist,.108], [1.088,waist+.002,.111], [1.14,lerp(waist,bust,.29),.116],
    [1.203,lerp(waist,bust,.55),.125], [1.24,lerp(waist,bust,.78),depth-.003],
    [1.286,bust,depth], [1.337,shoulder-.005,depth-.009],
    [1.385,shoulder,.113], [1.407,shoulder-.003,.103],
    [1.432,shoulder-.041,.09], [1.449,.094,.074], [1.458,.06,.064],
  ];
  profile(hips,dark,[[.817,.061,.053],[.838,.134,.091],[.89,.155,.107],
    [.937,.157,.11],[.977,.138,.101]],{folds:.028});
  profile(neck,skin,[[1.375,.096,.08],[1.425,.077,.071],[1.46,.057,.061],
    [1.497,lady?.042:.051,lady?.046:.054,.004,0,.775],
    [1.551,lady?.045:.05,.053,.008,0,.575]],{mat:satin});
  profile(trunk,cloth,rows,{n:52,folds:.019});
  function front(x,y) {
    let i=1;
    while(i<rows.length-1 && y>rows[i][0])i++;
    const a=rows[i-1],b=rows[i],t=(y-a[0])/(b[0]-a[0]);
    const w=lerp(a[1],b[1],t);
    return lerp(a[2],b[2],t)*sqrt(max(0,1-x*x/(w*w)));
  }
  // Overlapping right-lapped collar, three layers of bias-cut piping. The
  // edge follows the breast and crosses the shallow hollow at the throat.
  function lapel(s, offset, width, c, height, mat) {
    grid(5,22,mat,(u,t)=>{
      if(!robe)t*=.62;
      const x = s*(lerp(.066,-.133,t) + width*(u-.5) + offset + .022*sin(t*PI));
      const y = 1.456 - t*.357 + width*(u-.5)*.13;
      const z = front(x,y)+height+.002*sin(u*PI);
      point(x,y,z,trunk,c,.92+.09*sin(u*PI),u*width,t*.36);
    });
  }
  for(const s of sides) {
    const h=s===1?.013:.004;
    lapel(s,-.008,.059,pearl,h,silk);
    lapel(s,.004,.047,dark,h+.0026,silk);
    lapel(s,.003,.024,lining,h+.0042,silk);
    for (const sign of sides) lapel(s,.004+.018*sign,.0038,metal,h+.0054,gilt);
  }
  profile(chest,dark,[[1.425,.095,.087],[1.461,.077,.072],[1.475,.067,.065]],{n:36,
    warp(u,s,f){u.y-=.041*max(0,f)**3;}});
  profile(chest,pearl,[[1.462,.077,.074],[1.472,.071,.067],[1.476,.06,.06]],{n:36,
    warp(u,s,f){u.y-=.04*max(0,f)**3;}});
  if (!robe) {
    // The breastplate is composed of overlapping fluted lames. Each cut
    // edge is rolled to a different depth from the enamel beneath it.
    const count=large?3:4;
    for(let j=0;j<count;j++) {
      const low=1.085+j*.059;
      function plate(h,w,color,layer,mat){
        grid(32,4,mat,(u,t)=>{
          const a=(u-.5)*2.67;
          const y=low+h+w*t+.077*abs(sin(a))**1.6;
          const x=lerp(waist,bust,smoothstep(y,1.085,1.296))*sin(a);
          const z=front(x,y)+.027+.016*(1-t)+layer-.006*j+.003*sin(7*a);
          point(x,y,z,trunk,color,.8+.19*(1-t)+.09*cos(9*a),u*.52,t*w);
        });
      }
      plate(0,.083,j%2?dark:cloth,0,gilt);
      plate(.001,.008,j===count-1?trim:metal,.002,gilt);
    }
    for(const s of sides) {
      const x=s*bust;
      for(let j=0;j<3;j++) {
        leaf(chest,j===0?metal:trim,[.024*s,1.258,.179],
          [x*(.94-j*.142),1.332+.041*j,.074+.008*j],.024,
          {rise:.021,bend:-s*.012,depth:.009,border:metal,steps:9});
      }
      for(let j=0;j<6;j++) {
        const a=j/6*1.11;
        egg(chest,metal,.174*s*sin(a),1.268+.083*a,.167-.067*a*a,.0048,.0048,.0048,gilt,7,4);
      }
    }
    const r=large?.074:youth||lady?.056:.064;
    egg(chest,dark,0,1.269,.171,r,r,.018,gilt,24,10);
    ring(chest,metal,[0,1.269,.18],r,.0046);
    ring(chest,trim,[0,1.269,.185],r*.875,.0021,{wave:.0022,count:general?8:12,steps:48});
    if(general||large||id==='wenzhong'){
      leaf(chest,trim,[0,1.221,.191],[0,1.317,.191],.023,{rise:.004,depth:.004,border:metal,steps:12});
      jewel(chest,gem,[0,1.267,.201],.009,metal,.019);
    }else if(id==='huang'||id==='jing'||id==='gongming'){
      for(let i=0;i<4;i++) {
        const a=tau*i/4;
        const curl=[];
        for(let j=0;j<=8;j++){
          const t=j/8,d=a+t*1.9,f=.052-.036*t;
          curl.push([f*sin(d),1.269+f*cos(d),.193]);
        }
        stroke(chest,metal,curl,.0051,{mat:gilt,n:6,steps:12,start:.127,end:.239});
      }
      jewel(chest,gem,[0,1.269,.193],.01,metal);
    }else blossom(chest,[0,1.269,.193],r*.845,metal,gem,youth?9:6);
  } else {
    // A jade pendant carried by alternating pearls and stone beads.
    for(const s of sides) {
      const path=[];
      for(let i=0;i<=17;i++){
        const t=i/17, x=s*(.075+.034*sin(t*PI)-.075*t*t);
        const y=1.448-.205*t, z=front(x,y)+.029;
        path.push([x,y,z]);
        egg(chest,i%4?pearl:gem,x,y,z,.005,.0051,.005,i%4?satin:gilt,7,4);
      }
      stroke(chest,metal,path,.0017,{mat:gilt,steps:19,n:5});
    }
    blossom(chest,[0,1.231,.168],.033,metal,gem,lady?8:6);
    jewel(chest,gem,[0,1.183,.151],.011,metal,.021);
  }
  const w=waist+.021;
  profile(torso,lining,[[.994,w+.009,.132],[1.014,w,.133],[1.051,w-.004,.13],
    [1.08,w+.003,.134],[1.091,w,.13]],{n:40,folds:.022});
  for(const h of [1.006,1.078]) profile(torso,metal,[[h,w+.006,.136],[h+.009,w+.005,.136]],{n:40,mat:gilt});
  profile(torso,dark,[[1.017,w+.004,.136],[1.046,w+.003,.136],[1.076,w+.005,.137]],{n:40});
  for(let i=0;i<16;i++) {
    const a=tau*i/16;
    egg(torso,i%2?metal:trim,(w+.005)*sin(a),1.046,.137*cos(a),.009,.018,.009,gilt,8,5);
  }
  egg(torso,metal,0,1.045,.144,.058,.044,.017,gilt,18,8);
  egg(torso,dark,0,1.045,.151,.049,.037,.014,gilt,18,8);
  blossom(torso,[0,1.046,.167],.038,trim,gem,8);
}

function train(p,kit) {
  const { bone, hips, grid, point, sash, stroke, egg }=p;
  const { id, robe, cloth, dark, lining, metal, trim, gem }=kit;
  const lady=kit.lady, old=kit.elder, youth=id==='nezha';
  const front = p.apron = bone(hips,'前裳',0,.977,.042);
  const back = p.train = bone(hips,'后裾',0,.977,-.044);
  const bottom = lady&&robe?(id==='qiong'?.162:.075):old?.116:youth?.605:id==='deng'?.563:.474;
  const flare=robe?.151:.101;
  const bind=(x,y,z)=>[front,back,1-smoothstep(z,-.139,.139)];
  function skirt(a,t,lift,c,layer=0,shade=1) {
    const s=sin(a),f=cos(a),g=t**1.28;
    const ripple=(.009*sin(a*12+.6*t)+.006*cos(21*a-1.14*t)+.008*sin(7*a+t))*g;
    const high=robe?(lady?.077:.167):.135;
    const y=1.027-(1.027-bottom)*t+t*(high*max(0,f)**3+.015*sin(5*a+t))+lift;
    const width=(id==='lei'?.183:.17)+flare*g+.032*sin(PI*t);
    const x=s*(width+ripple+layer);
    const z=(.129+.92*flare*g+.037*sin(PI*t)+ripple+layer)*f-.08*g;
    const tone=shade*(.9+.15*t+8*ripple);
    point(x,y,z,bind,c,tone,a*.225,t*(1-bottom));
  }
  function panel(a0,a1,t0,t1,color,mat,layer,cols,rows,slant=0) {
    grid(cols,rows,mat,(u,v)=>{
      const t=lerp(t0,t1,v);
      skirt(lerp(a0,a1,u)+t*slant,t,0,color,layer);
    },true);
  }
  panel(0,tau,0,1,robe?cloth:dark,silk,0,84,15);
  panel(0,tau,.885,.994,robe?dark:lining,silk,.004,84,4);
  for(const y of [.885,.93,.987]) panel(0,tau,y,y+.009,metal,gilt,.006,84,1);
  const width=robe?.44:.37;
  for(const s of sides) {
    const a=s*(.71+width);
    panel(a-.59,a+.59,.031,.904,robe?lining:cloth,silk,.008,18,12,.115*s);
    panel(a-.569,a+.569,.075,.855,robe?cloth:dark,silk,.012,18,12,.115*s);
    for(const edge of sides) panel(a+edge*.567-.015,a+edge*.567+.015,.037,.898,metal,gilt,.016,2,13,.115*s);
    if (!robe) {
      for(let j=0;j<4;j++) {
        const t=.073+.177*j;
        panel(a-.493,a+.493,t,t+.155,j%2?cloth:dark,gilt,.02,13,4,.115*s);
        panel(a-.493,a+.493,t+.139,t+.157,metal,gilt,.021,13,1,.115*s);
      }
    }
    const x=s*.131;
    const h=.798+(s<0?.047:0);
    stroke(front,metal,[[x,1.024,.102],[x*1.22,.958,.163],[x*1.16,h,.208]],.0025,{mat:gilt});
    egg(front,gem,x*1.16,h,.208,.014,.023,.01);
    for(let i=0;i<5;i++) stroke(front,i%2?lining:trim,[[x*1.16,h-.016,.208],
      [x*1.17,h-.054,.213],[x*1.23+.006*(i-2),h-.124+.007*cos(i),.237]],.0038,
    {start:.25,end:.16,steps:6});
  }
  panel(-width,width,.02,.969,dark,silk,.019,16,15);
  for (const s of sides) panel(s*width-.018,s*width+.018,.022,.974,metal,gilt,.022,2,15);
  // Raised embroidery follows the moving front panel. The long silk
  // train carries a climbing vine, the short one a lamellar chevron.
  if(robe||youth){
    for(const s of sides) {
      grid(1,36,gilt,(u,t)=>{
        const a=.054*sin(5*PI*t)+.014*u;
        skirt(s*a,.164+.654*t,0,metal,.026);
      });
      for(let i=0;i<4;i++){
        const mid=.151+.188*i;
        for(let j=0;j<2;j++)grid(3,9,gilt,(u,t)=>{
          const r=sin(PI*t),k=(u-.5)*r;
          const x=(j?.143:.239)*t+(j?-.052:.072)*r+.097*k+.041;
          const h=mid+t*(j?.147:.089)-.037*r-.025*k;
          skirt(x*s,h,0,j?trim:metal,.026+.006*r,.86+.18*sin(PI*u));
        });
      }
    }
    for(let i=0;i<8;i++)grid(2,8,gilt,(u,t)=>{
      const a=i*tau/8+(u-.5)*.761;
      const r=(.034+.156*t)*sin(PI*t);
      skirt(sin(a)*r,.846+.354*cos(a)*r,0,trim,.029+.003*sin(PI*t));
    });
  }else{
    for(let i=0;i<3;i++) {
      const mid=.232+i*.226;
      for(const s of sides) {
        grid(1,11,gilt,(u,t)=>{
          const k=1-abs(2*t-1);
          skirt(s*(.208*k+.023*u),mid+.17*(t-.5),0,metal,.025);
        });
        grid(2,7,gilt,(u,t)=>{
          skirt(s*(.031+.17*t+.041*(u-.5)*sin(t*PI)),
            mid+.113-.064*t+.028*(u-.5)*sin(PI*t),0,trim,.027);
        });
      }
    }
  }
  if (robe || id==='yang') for(const s of sides) {
    sash(hips,'垂绦 '+s,[[s*.115,1.02,-.087],[s*.201,.903,-.16],
      [s*.29,.698,-.271],[s*.37,.491,-.31],[s*.402,.334,-.507],[s*.32,.259,-.619]],
    robe?.042:.055,lining,metal,{phase:s*1.7,twist:1.02,strength:.83});
  }
}

function legwear(p,kit,l) {
  const { profile, blend, hips, stroke, leaf }=p;
  const { metal, dark, lining, robe, trim }=kit;
  const { s,leg,shin,foot }=l;
  const x=.093*s;
  const trouser=(x,y)=>y<.725?[shin,leg,smoothstep(y,.437,.571)]:[leg,hips,smoothstep(y,.793,.952)];
  profile(trouser,dark,[[.295,.045,.051],[.354,.05,.059,-.01],
    [.393,.062,.075,-.01],[.424,.067,.081,-.007],[.476,.064,.076,.004],
    [.525,.058,.069,.007],[.582,.072,.091],[.656,.086,.097],[.742,.09,.108],
    [.837,.093,.105,-.006,-s*.014],[.912,.085,.103,-.011,-s*.021],[.963,.067,.081,-.013,-s*.023]],
  {x,n:22,folds:.039});
  const knee=blend(shin,leg,.441,.567);
  profile(knee,robe?lining:dark,[[.068,.051,.075,.016],[.136,.047,.058],
    [.171,.044,.052],[.28,.061,.069,-.01],[.366,.071,.083,-.009],[.405,.069,.078,-.007],
    [.428,.077,.084,-.007]],{x,n:22,folds:.025});
  for(const h of [.153,.396,.423]) {
    const r=h<.2?.048:.076;
    profile(shin,metal,[[h,r,r+.011],[h+.011,r+.002,r+.012]],{x,n:20,mat:gilt});
  }
  if (!robe) leaf(shin,trim,[x,.155,.055],[x,.447,.075],.052,
    {bend:.008*s,rise:.011,depth:.015,border:metal,vein:true,steps:11});
  const shoe={x,power:.79,n:24,warp(u,s,f){u.y+=.068*max(0,f-.49)**2}};
  profile(foot,0x312630,[[.001,0,0,.055],[.003,.057,.138,.057],
    [.016,.063,.144,.057],[.028,.065,.144,.057]],shoe);
  profile(foot,trim,[[.026,.066,.144,.057],[.036,.065,.145,.057]],shoe);
  profile(foot,dark,[[.034,.065,.144,.057],[.054,.063,.139,.057],[.073,.061,.127,.05],
    [.094,.055,.094,.03],[.128,.054,.071,.009],[.141,.043,.056]],shoe);
  for(const dir of sides) stroke(foot,metal,[[x+dir*.062,.044,.058],[x+dir*.059,.064,.127],
    [x+dir*.033,.073,.173],[x,.099,.201],[x,.109,.193]],.0035,{mat:gilt,end:.4});
}

function sleeves(p,kit,l) {
  const { profile, blend, chest, leaf, stroke, egg }=p;
  const { robe, id, cloth, dark, lining, metal, trim, skin, gem }=kit;
  const { s,arm,elbow,hand }=l;
  const wide=robe, x=s*.248;
  const upper=blend(arm,chest,1.318,1.43);
  const sleeve=(x,y)=>y<.925?[hand,elbow,smoothstep(y,.806,.872)]:[elbow,arm,smoothstep(y,1.025,1.164)];
  const shoulder=s*(id==='lei'?.218:kit.lady?.176:.196);
  profile(upper,cloth,[[1.087,.066,.072,0,s*.235],[1.157,.073,.083,0,s*.228],
    [1.219,.076,.086,0,s*.217],[1.301,.072,.089,0,s*.21],
    [1.367,.077,.091,0,shoulder],[1.386,.075,.088,0,shoulder-.009*s],
    [1.398,.062,.071,0,shoulder-.026*s],[1.409,.047,.059,0,shoulder-.044*s],
    [1.418,.028,.031,0,shoulder-.063*s]],{folds:.025,n:26});
  profile(sleeve,skin,[[.795,.022,.026,0,x],[.847,.026,.031,0,x],[.917,.032,.037,0,x],
    [1.007,.043,.048,0,x-.005*s],[1.11,.04,.044,0,.235*s]],{mat:satin,n:18});
  if (wide) {
    // The heavy outer fabric belongs to the forearm. Letting the low
    // folds inherit the hand rotation turns the cuff inside out at a bow.
    const cuff=blend(elbow,arm,1.039,1.172);
    const flare=id==='qiong'?.58:kit.lady?.925:1.06;
    profile(cuff,dark,[[.843,.033,.038,0,x],[.879,.042,.047,0,x],
      [.968,.053,.058,0,x],[1.085,.064,.071,0,x-.011*s]],{n:20});
    for(const h of [.847,.868])profile(elbow,metal,[[h,.037,.043],[h+.006,.038,.044]],{n:18,x,mat:gilt});
    const shape={x,n:36,folds:.039,warp(u,a,f,t){
      const flounce=1-smoothstep(u.y,.854,1.148);
      const sag=(1-f)*.5*flounce;
      u.y-=sag*.116*flare;
      u.z-=sag*.071*flare;
      u.x+=s*.029*sag+.004*sin(9*t)*flounce;
      u.ao*=1-.21*sag;
    }};
    profile(cuff,lining,[[.848,.104,.128],[.888,.096,.113],[.95,.091,.105],
      [1.04,.078,.079],[1.072,.055,.059]],{...shape,reverse:true});
    profile(cuff,dark,[[.845,.109,.136],[.847,.103,.128]],{...shape,reverse:true});
    profile(cuff,cloth,[[.848,.108,.132],[.88,.109,.131],[.937,.101,.123],
      [1.012,.092,.103],[1.092,.082,.08],[1.162,.078,.079],[1.232,.069,.075,0,-.023*s]],shape);
    profile(cuff,dark,[[.848,.111,.135],[.88,.113,.134],[.929,.106,.129]],shape);
    for(const y of [.85,.909,.927]) {
      const r=.117-.086*(y-.85);
      profile(cuff,metal,[[y,r,r+.023],[y+.008,r,r+.023]],{...shape,mat:gilt});
    }
  } else {
    profile(sleeve,lining,[[.851,.032,.039,0,x],[.928,.043,.052,0,x],
      [1.032,.057,.061,0,x-s*.008],[1.105,.064,.071,0,.235*s],
      [1.171,.069,.084,0,.224*s]],{n:21,folds:.045});
    profile(elbow,dark,[[.844,.036,.041],[.898,.045,.052],[.976,.053,.059],
      [1.049,.063,.068]],{x,n:24,mat:gilt});
    for(const h of [.848,.875,1.016,1.04]) {
      const r=.04+.13*(h-.848);
      profile(elbow,metal,[[h,r,r+.005],[h+.012,r+.001,r+.006]],{x,n:20,mat:gilt});
    }
    leaf(elbow,trim,[x,.866,.046],[x,1.069,.071],.038,
      {rise:.009,depth:.009,border:metal,vein:true});
    // A broad, shallow lamellar guard follows the deltoid. Its top lames
    // share weight with the chest instead of ballooning with the weapon.
    const light=kit.lady||id==='nezha'||id==='tuxing';
    const size=light?.9:1;
    const capBind=blend(arm,chest,1.301,1.473);
    for(let i=0;i<4;i++) {
      const y=1.224+.043*i,r=(.085+i*.003)*size,centre=shoulder+s*(.025-.003*i);
      const cap={x:centre,n:24,mat:gilt,warp(u,a,f,t,j){
        const strength=1-smoothstep(j,2,5);
        u.y-=strength*(.016*a*s+.007*f*f);
        u.x+=strength*s*.004*a*a;
        u.ao*=.91+strength*.095*cos(9*a+.42*i);
      }};
      profile(capBind,i%2?cloth:dark,[[y,r,r+.014],[y+.02,r-.002,r+.009],
        [y+.054,r-.014,r+.002],[y+.069,r-.048,r-.033],[y+.074,.018,.022],
        [y+.075,0,0]],cap);
      profile(capBind,metal,[[y,r+.002,r+.016],[y+.006,r+.002,r+.014]],cap);
      for(let k=-1;k<=1;k++){
        const a=.74*k;
        egg(capBind,k?metal:trim,centre+s*r*sin(a),y+.012-.016*sin(a),
          (r+.014)*cos(a),.0042,.0042,.0041,gilt,7,5);
      }
    }
    const cx=shoulder+s*.011;
    for(let i=0;i<3;i++)leaf(capBind,i%2?trim:metal,[cx,1.32,.113],
      [cx+s*(.091+.003*i),1.362+.023*i,.041-.021*i],.013,
      {bend:s*.012,rise:.012,depth:.0045,border:metal,steps:9});
    p.jewel(capBind,gem,[cx,1.321,.117],.0099,metal,.0141);
  }
  // Finger joints are modelled in their relaxed grip. The articulated
  // knuckles let the free hand close into a fist, or form a sword mudra.
  profile(hand,skin,[[.759,.013,.036],[.773,.021,.043],[.803,.023,.041,.003],
    [.831,.022,.032],[.857,.025,.031]],{x,n:20,mat:satin});
  l.fingers=[];
  const closed=kit.hands>=(s<0?1:2);
  l.tips=[];
  for(let i=0;i<4;i++) {
    const z=.029-i*.019;
    const finger=p.bone(hand,'指 '+s+' '+i,x,.775,z);
    l.fingers.push(finger);
    const len=[.075,.079,.074,.061][i], r=.0102-.00049*i;
    const path=closed ? [[x,.786,z],[x,.761,z],[x-s*.021,.747,z],
      [x-s*.046,.752,z],[x-s*.052,.772,z]] :
      [[x,.786,z],[x,.753,z],[x-s*.004,.776-len*.64,z*1.08],[x-s*.012,.776-len,z*1.13]];
    let bind=finger,tip=finger;
    if(!closed){
      tip=p.bone(finger,'指节 '+s+' '+i,x,.776-len*.518,z);
      bind=(a,b)=>[finger,tip,1-smoothstep(b,.776-len*.718,.776-len*.365)];
      l.tips.push(tip);
    }
    stroke(bind,skin,path,r,{n:8,steps:9,start:.78,end:.72});
    const [u,v,w]=path[path.length-1];
    egg(tip,skin,u,v,w,r*.74,r*.83,r*.74,satin,7,5);
    if(!closed)egg(tip,kit.lady?0xf3bfaa:0xd29d84,u+s*r*.71,v+r*.75,w,r*.192,r*.71,r*.506,satin,7,4);
  }
  stroke(hand,skin,[[x-.008*s,.811,.022],[x-.028*s,.797,.044],
    [x-.047*s,.782,.042],[x-.051*s,.762,.033]],.0125,{end:.72,steps:10});
}

export function dress(p,kit) {
  doublet(p,kit);
  train(p,kit);
  const { bone, hips, chest, limbs }=p;
  for(const s of sides) {
    const leg=bone(hips,'Thigh '+s,s*.093,.927);
    const shin=bone(leg,'Calf '+s,s*.093,.501);
    const foot=bone(shin,'Boot '+s,s*.093,.083);
    const arm=bone(chest,'Upper arm '+s,s*(kit.id==='lei'?.218:kit.lady?.176:.196),1.382);
    const elbow=bone(arm,'Elbow '+s,s*.235,1.098);
    const hand=bone(elbow,'Wrist '+s,s*.248,.85);
    const l={s,leg,shin,foot,arm,elbow,hand};
    limbs.push(l);
    legwear(p,kit,l);
    sleeves(p,kit,l);
  }
}
