import { heroFace } from './hero-face.js';
import { limbs, sides } from './character-sculpt.js';

const skin=0xc99371, hair=0x997341, flax=0xc5a26a;
const leather=0x302e31, gunmetal=0x49515a, silver=0xaeb9c1, rim=0xd2d8d6, red=0xa03036;

function head(kit) {
  const {shell,tube}=kit;
  heroFace(kit,'thor');
  shell('head',hair,[[0,.148,-.014,.103,.094],[0,.178,-.018,.109,.094],
    [0,.211,-.018,.093,.080],[0,.225,-.018,.062,.053],[0,.228,-.020,.035,.030]],{count:22});
  for(const s of sides) for(let j=0;j<4;j++){
    const offset=j*.008;
    tube('head',j%2?flax:hair,[[s*(.002+offset),.184+j*.005,.092-offset*.3],
      [s*(.026+offset),.205+j*.002,.085-offset*.7],[s*(.077+offset*.4),.182,.068-offset],
      [s*(.105+offset*.2),.122,.046-offset]],.008-j*.0007,14);
  }
  // The centre part stays open at the forehead. The outer waves fall around
  // the ears and onto the cape, with shorter strands framing the cheek.
  for(const s of sides) for(let i=0;i<9;i++) {
    const a=.96+i*.256, x=s*Math.sin(a),z=Math.cos(a), sway=i%2?.009:-.006;
    const lock=[
      [x*.116+s*sway,-.073+.014*(i%3),z*.103-.033,.003,.004],
      [x*.113+s*sway,-.033+.009*(i%2),z*.099-.018,.019,.024],
      [x*.111,.019,z*.091-.022,.027,.028],
      [x*.115,.091,z*.089-.019,.024,.030],
      [x*.102,.152,z*.094-.009,.030,.033],
      [x*.078,.195,z*.078-.003,.033,.030],
      [s*(.004+i*.002),.220,z*.086-.012,.015,.017]];
    shell('head',i%3===0?flax:i%3===1?0xb18a53:hair,lock,{count:8});
    if(i%2===0)tube('head',0xd1b27a,lock.slice(1,-1).map(([lx,y,lz])=>[lx+x*.017,y,lz+z*.021]),.0028,12);
  }
}

function cape({ribbon}) {
  const rows=[[.217,.135,-.089,.055],[.151,.221,-.163,.051],[.017,.231,-.189,.053],
    [-.308,.254,-.187,.046],[-.60,.291,-.227,.039],[-.807,.321,-.263,.046]];
  const point=(u,i)=>{
    const [y,w,z,curve]=rows[i],t=i/(rows.length-1);
    return [u*w+.016*t*t,y+.055*t*(u*u+.27*Math.sin(u*7)),
      z+curve*u*u+(.007+.015*t)*Math.cos(u*Math.PI*5)];
  };
  for(let j=0;j<14;j++) {
    const a=j/7-1,b=(j+1)/7-1;
    ribbon('chest',j===0||j===13?0x802931:red,rows.map((_,i)=>[point(a,i),point(b,i)]),-.003);
  }
}

export function thor(kit) {
  const {shell,egg,ribbon,tube,rod}=kit;
  limbs(kit,{sleeve:gunmetal,trousers:0x343840,boot:0x322e30,sole:0x242629,skin,cuff:0x686b6d});
  shell('hips',leather,[[0,-.100,0,.151,.110],[0,-.035,0,.183,.126],[0,.100,0,.157,.116]],{power:.82});
  shell('torso',gunmetal,[[0,-.034,0,.160,.119],[0,.054,0,.168,.121],[0,.131,0,.172,.124],[0,.220,0,.191,.139]],{power:.82});
  shell('chest',gunmetal,[[0,-.084,0,.154,.124],[0,-.014,0,.187,.142],
    [0,.091,-.003,.224,.157],[0,.151,-.005,.230,.147],[0,.185,-.003,.196,.126],[0,.211,0,.114,.094]],{power:.81});
  shell('neck',skin,[[0,-.025,0,.088,.081],[0,.091,.004,.069,.073]]);
  for(const s of sides)egg('chest',leather,[s*.098,.181,-.015],[.116,.068,.095],[0,0,-s*.27]);
  shell('chest',leather,[[0,.175,0,.130,.108],[0,.211,0,.103,.094],[0,.224,0,.084,.079]]);
  cape(kit);
  shell('hips',leather,[[0,.035,0,.175,.135],[0,.063,0,.178,.135],[0,.082,0,.168,.129]]);
  for(const s of sides){
    ribbon('hips',gunmetal,[[[s*.015,.062,.139],[s*.032,.093,.138]],[[s*.092,.049,.132],[s*.104,.084,.130]],
      [[s*.153,.046,.093],[s*.168,.074,.074]]]);
    for(let i=0;i<3;i++){
      const y=.047+i*.046;
      ribbon('torso',i===2?0x66717a:0x555e68,[[[s*.006,y-.016,.130+i*.005],[s*.010,y+.012,.133+i*.005]],
        [[s*.093,y+.01,.122],[s*.099,y+.040,.118]],[[s*.157,y+.033,.059],[s*.166,y+.056,.052]]]);
    }
    ribbon('chest',red,[[[s*.102,.135,.149],[s*.165,.107,.142]],[[s*.097,.233,.060],[s*.223,.203,.047]],
      [[s*.099,.230,-.063],[s*.220,.169,-.089]],[[s*.088,.156,-.128],[s*.192,.102,-.148]]],.011);
    ribbon('chest',silver,[[[s*.016,-.045,.141],[s*.040,-.049,.144]],[[s*.027,.054,.158],[s*.061,.064,.161]],
      [[s*.066,.123,.145],[s*.099,.143,.143]],[[s*.134,.163,.111],[s*.143,.171,.103]]],.005);
    const discs=[[.148,.142,.126,.048],[.125,.055,.147,.038],[.112,-.036,.120,.029]];
    for(const [x,y,z,r] of discs){
      egg('chest',leather,[s*x,y,z],[r*1.14,r*1.13,r*.42],[0,.39*s,0]);
      egg('chest',silver,[s*(x+.004),y,z+.009],[r,r,r*.40],[0,.39*s,0]);
      egg('chest',0x788592,[s*(x+.008),y,z+.017],[r*.78,r*.78,r*.33],[0,.39*s,0]);
    }
    // Alternating scallops read as mail inside the shoulder and wrist plates.
    for(let j=0;j<6;j++){
      const y=-.07-j*.029, r=.082-j*.004;
      shell('arm'+s,j%2?0x505c65:0x71808a,[[s*.031,y-.016,0,r,r+.004],[s*.031,y+.004,0,r+.003,r+.006]],
        {count:12,folds:.045});
    }
    shell('arm'+s,gunmetal,[[s*.022,-.075,0,.092,.097],[s*.018,-.04,0,.098,.101],[0,.023,0,.071,.079]]);
    shell('elbow'+s,leather,[[0,-.218,0,.046,.050],[0,-.173,0,.054,.061],[0,-.052,0,.071,.072]]);
    ribbon('elbow'+s,silver,[[[-.032,-.057,.061],[.039,-.067,.061]],[[-.035,-.115,.064],[.029,-.124,.069]],
      [[-.008,-.208,.052],[.014,-.192,.054]]],.008);
    ribbon('shin'+s,gunmetal,[[[-.054,-.036,.064],[.053,-.036,.065]],[[-.052,-.137,.087],[.048,-.137,.088]],
      [[-.020,-.303,.071],[.023,-.29,.069]]],.013);
    tube('shin'+s,silver,[[s*.049,-.058,.074],[s*.044,-.137,.087],[s*.013,-.270,.082]],.005,8);
  }
  head(kit);
  rod('hammer',leather,[0,-.253,0],[0,.288,0],.024,.027);
  for(let j=0;j<9;j++) rod('hammer',0x885941,[0,-.210+j*.042,0],[0,-.182+j*.042,0],.028);
  for(const y of [-.249,.202])rod('hammer',silver,[0,y,0],[0,y+.022,0],.033);
  // Clipped corners and bevelled striking faces around a solid steel head.
  shell('hammer',0x788994,[[0,.24,0,.131,.065],[0,.257,0,.155,.083],
    [0,.380,0,.155,.083],[0,.399,0,.132,.064]],{count:12,power:.31});
  for(const s of sides) {
    tube('hammer',rim,[[s*.098,.266,.081],[s*.125,.274,.078],[s*.129,.352,.077],[s*.101,.375,.082]],.0035,8);
  }
  tube('hammer',0x674637,[[0,-.24,0],[.031,-.289,.005],[.05,-.355,.002],[.026,-.375,.006],[.008,-.320,.011],[0,-.244,.012]],.008,16);
}
