import { heroFace } from './hero-face.js';
import { limbs, sides } from './character-sculpt.js';

const skin=0xd7a47c, shade=0xae7858, robe=0x2f574c, lapel=0x41675b, seam=0x537565;
const hair=0x4e885f, tips=0x75a878, sash=0x853744, gold=0xcdab6c;

function portrait(kit) {
  const {shell,egg,tube}=kit;
  heroFace(kit,'zoro');

  // Short swept locks, graded from the hairline to the crown. The points lean
  // rearward together and keep the squared-off temples visible.
  for(let ring=0;ring<3;ring++){
    const n=[24,20,12][ring],radius=[.098,.077,.048][ring];
    for(let i=0;i<n;i++){
      const a=Math.PI*2*(i+.37*ring)/n, x=Math.sin(a), z=Math.cos(a);
      const y=.116+.025*ring+.032*z+.007*Math.sin(5*a), r=.021-.002*ring;
      shell('head',(i+ring)%4===0?tips:(i%2===0?0x60996d:hair),
        [[x*radius,y,z*radius-.012,.013,.017],[x*(radius+.004),y+.026,z*radius-.013,r*.97,r*.9],
          [x*(radius+.010),y+.045,z*radius-.023,r*.61,r*.55],
          [x*(radius+.008)+.006*Math.sin(a*3),y+.047+.011*ring,z*radius-.054,.0015,.002]],{count:6});
    }
  }
  for(let j=0;j<3;j++){
    const x=.109+.003*j,z=.013-j*.015,y=.058-j*.004;
    tube('head',gold,[[x,y,z],[x+.008,y-.009,z],[x+.009,y-.030,z+.001],
      [x+.003,y-.034,z+.001],[x-.002,y-.025,z],[x,y,z]],.0038,11);
    egg('head',gold,[x,y,z],[.005,.005,.005]);
  }
}

const sayaColors=[0xe8d9b8,0x613c49,0x31353c], cords=[0xe6dbbd,0x8a4546,0x45404c];
function swords({shell,tube,rod,ribbon}) {
  for(let i=0;i<3;i++){
    const start=[-.173-i*.022,.065-i*.035,.070-i*.033];
    const along=t=>[start[0]-.057*t,start[1]-.40*t-.037*t*t,start[2]-.58*t-.056*t*t];
    for(let j=0;j<4;j++) rod('scabbards',sayaColors[i],along(j/4),along((j+1)/4),.021-j*.001,.020-j*.001);
    for(const t of [.0,.080,.96])rod('scabbards',gold,along(t),along(t+.025),.023-t*.004);
    // The equipment socket supplies the right-hand sword when it is drawn.
    const part=i===2?'mainHilt':'spareHilts';
    rod(part,cords[i],along(-.26),along(-.022),.014,.016);
    rod(part,gold,along(-.024),along(-.006),.037+i*.002);
    rod(part,gold,along(-.275),along(-.26),.017);
    for(let j=0;j<6;j++){
      const t=-.245+j*.035;
      rod(part,i===0?0xbab099:0xb88c69,along(t),along(t+.009),.017);
    }
  }
  for(const [i,part] of ['mouthBlade','offBlade'].entries()){
    const cutting=[],spine=[];
    for(const [y,x,width] of [[.025,0,.033],[.18,.001,.032],[.39,.007,.030],[.594,.020,.026],[.698,.032,.023],[.752,.050,.001]]){
      cutting.push([[x-width*.6,y,.001],[x+width*.12,y,.006]]);
      spine.push([[x+width*.12,y,.006],[x+width*.5,y,0]]);
    }
    ribbon(part,0xe0e6e5,cutting,.001);
    ribbon(part,0x8599a1,spine,.001);
    shell(part,gold,[[0,.002,0,.048,.036],[0,.014,0,.049,.036],[0,.020,0,.044,.032]],{count:i?8:20});
    rod(part,cords[i],[0,-.22,0],[0,.006,0],.016,.018);
    for(const s of sides){
      const path=Array.from({length:40},(_,j)=>{
        const a=j*.80*s;return [.017*Math.cos(a),-.213+j*.0055,.017*Math.sin(a)];
      });
      tube(part,i?0xd4a271:0xb9ac8c,path,.0028,44);
    }
    rod(part,gold,[0,-.228,0],[0,-.215,0],.018);
  }
}

export function zoro(kit) {
  const {shell,egg,tube,ribbon}=kit;
  limbs(kit,{sleeve:robe,forearm:skin,trousers:0x353b37,boot:0x303034,sole:0x252626,skin,cuff:0x3a3839});
  shell('hips',0x353b37,[[0,-.088,0,.159,.110],[0,.012,0,.180,.127],[0,.085,0,.160,.116]]);
  // Each half of the coat opens at the front and has its own folded hem.
  for(const s of sides) {
    const from=s<0?.25:Math.PI, to=s<0?Math.PI:2*Math.PI-.21;
    shell('hips',robe,[[s*.004,-.609+.023*s,-.034,.263,.201],[s*.004,-.482,-.024,.252,.193],
      [s*.004,-.284,-.018,.236,.174],[0,-.107,-.012,.201,.161],[0,.051,0,.174,.133]],{from,to,folds:.054,count:18});
  }
  shell('torso',skin,[[0,-.019,0,.146,.113],[0,.081,.002,.152,.126],[0,.155,.003,.171,.127],[0,.222,0,.183,.131]]);
  shell('chest',skin,[[0,-.078,0,.154,.125],[0,.032,0,.191,.138],[0,.101,-.004,.208,.140],
    [0,.155,-.004,.207,.132],[0,.193,0,.122,.099]],{power:.85});
  shell('neck',skin,[[0,-.046,0,.101,.084],[0,.014,0,.081,.074],[0,.097,0,.060,.065]]);
  for(const s of sides){
    egg('chest',skin,[s*.073,.190,-.008],[.088,.052,.080],[0,0,-s*.32]);
    egg('chest',skin,[s*.068,.092,.105],[.084,.057,.038],[0,0,s*.08]);
    for(let j=0;j<2;j++) egg('torso',skin,[s*.032,.140+j*.042,.119],[.040,.027,.011]);
    tube('chest',shade,[[s*.023,.162,.111],[s*.076,.161,.120],[s*.112,.171,.109]],.0034,7);
  }
  tube('chest',0x965f4e,[[.107,.146,.134],[.076,.097,.145],[.042,.051,.140],[-.006,.010,.139],[-.069,-.048,.122]],.0042,12);
  for(let j=0;j<4;j++){
    const x=.074-j*.034,y=.094-j*.036,z=[.146,.144,.141,.136][j];
    tube('chest',0x9d6651,[[x-.008,y+.005,z],[x+.007,y-.006,z+.001]],.0027,3);
  }
  for(const [part,rows] of [
    ['torso',[[0,-.038,-.001,.148,.110],[0,.035,-.003,.154,.119],[0,.090,-.006,.164,.133],[0,.166,-.007,.180,.137],[0,.219,-.006,.193,.141]]],
    ['chest',[[0,-.084,-.005,.166,.136],[0,.005,-.006,.203,.162],[0,.119,-.008,.226,.170],[0,.159,-.004,.223,.160],[0,.210,-.004,.145,.130]]],
  ])shell(part,robe,rows,{from:.58,to:2*Math.PI-.58,count:26,folds:.019});
  for(const s of sides){
    ribbon('chest',lapel,[[[s*.073,.225,.055],[s*.136,.198,.081]],[[s*.093,.143,.143],[s*.147,.122,.132]],
      [[s*.088,.050,.145],[s*.133,.048,.143]],[[s*.073,-.081,.134],[s*.110,-.079,.129]]],.005);
    ribbon('torso',lapel,[[[s*.072,.150,.122],[s*.110,.151,.114]],[[s*.063,.083,.126],[s*.105,.083,.116]],
      [[s*.051,-.024,.120],[s*.098,-.020,.116]]],.004);
    shell('arm'+s,robe,[[s*.039,-.240,0,.062,.071],[s*.040,-.211,0,.075,.081],
      [s*.033,-.149,0,.076,.083],[s*.019,-.069,0,.096,.102],[0,-.009,-.004,.095,.101],[0,.030,-.004,.071,.081]],{folds:.04});
    shell('arm'+s,seam,[[s*.039,-.244,0,.067,.075],[s*.038,-.22,0,.071,.077]]);
  }
  shell('arm1',0x292e2e,[[.036,-.177,0,.085,.094],[.029,-.118,0,.093,.102]]);
  ribbon('arm1',0x2f3534,[[[.095,-.144,.047],[.110,-.144,.014]],[[.126,-.162,.043],[.134,-.170,.021]],
    [[.119,-.204,.016],[.127,-.210,.010]]],.003);
  for(let j=0;j<5;j++){
    const y=.006+j*.026;
    shell('torso',j%2?0x455c43:0x50694a,[[0,y,0,.166,.133],[0,y+.024,0,.167,.134]],{count:22});
  }
  shell('hips',sash,[[0,.035,0,.184,.148],[0,.061,0,.188,.152],[0,.090,0,.182,.149],[0,.107,0,.173,.145]]);
  for(let j=0;j<2;j++){
    const y=.052+j*.028;
    tube('hips',0xa05259,[[-.158,y+.025,.076],[-.091,y+.010,.135],[0,y,.153],[.103,y-.012,.136],[.169,y-.02,.071]],.005,11);
  }
  egg('hips',sash,[.15,.060,.074],[.045,.041,.028]);
  ribbon('hips',sash,[[[.146,.069,.096],[.187,.065,.081]],[[.156,-.031,.121],[.197,-.044,.104]],
    [[.177,-.106,.113],[.210,-.092,.103]],[[.174,-.196,.111],[.203,-.187,.096]]],.007);
  portrait(kit);
  swords(kit);
}
