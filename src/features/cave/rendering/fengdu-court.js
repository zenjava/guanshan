import * as T from 'three';
import {kit,painted,tint} from '../../../world/atlas/rendering/statues/mesh.js';
import {wardens,floorY} from '../domain/fengdu.js';

const {PI,cos,sin}=Math;
const sides=[-1,1],gold=0xe3a34f,silk=0xb43b25,black=0x191521,jade=0x6dc6b8,bone=0xefd9ac;
const costumes={
  king:[0x79201e,0xffc681,0x9f4638,3.9],
  black:[0x222337,0x80819f,0x646179,2.36],
  white:[0xe9e4d3,0x73a8a4,0xe5c8b1,2.33],
  ox:[0x51302e,0xcd8340,0x40323a,2.82],
  horse:[0x294150,0x83b0b0,0x9e5137,2.75],
  imp:[0x7a3522,0xe4a861,0x529888,1.41]
};

function sleeve(a,s,cloth,trim,skin,king){
  const pointing=s===1;
  const hand=[s*(pointing?.52:.366),king?1.1:pointing?.98:.9,king?.66:.424];
  const elbow=[.42*s,1.06,.067],cuff=[hand[0],hand[1],hand[2]-.089];
  a.revolve([[.62,.086,.077,.37*s,.127],[.68,.167,.143,.398*s,.103],
    [.84,.183,.185,.396*s,.1],[1.06,.167,.216,.396*s,.067],
    [1.218,.159,.19,.321*s,0],[1.33,.11,.164,.24*s,0],[1.365,.014,.095,.211*s,0]],
    cloth,20,([x,y,z],ang,v)=>[x+.016*sin(ang*7)*sin(PI*v),y,z]);
  a.pole(elbow,cuff,.178,cloth,16,.192);
  a.pole(cuff,[cuff[0],cuff[1],cuff[2]+.043],.194,trim,16,.186);
  a.pole([cuff[0],cuff[1],cuff[2]+.044],[cuff[0],cuff[1],cuff[2]+.056],.167,black,16);
  const [x,y,z]=hand;
  a.oval(x,y,z,.086,.072,.099,skin,0,12);
  for(let j=0;j<4;j++){
    const h=y+(j-1.45)*.028;
    a.path([[x+.043*s,h,z+.039],[x+.044*s,h,z+.107],[x-.033*s,h+.003,z+.116]],.016,
      tint(skin,.89+j*.056),5,4);
  }
  a.oval(x-.041*s,y+.041,z+.052,.036,.029,.073,skin,[.06,s*-.4,s*-.38]);
  return hand;
}

function head(a,kind,skin,cloth,trim){
  const ox=kind==='ox',horse=kind==='horse',king=kind==='king',animal=ox||horse;
  const imp=kind==='imp',brow=king||ox||kind==='black';
  a.revolve([[1.33,.083,.074,0,.053],[1.372,.124,.113,0,.043],[1.41,.152,.137,0,.038],
    [1.48,.179,.152,0,.031],[1.53,.171,.139,0,.022],[1.585,.168,.153,0,.018],
    [1.64,.147,.134,0,.006],[1.695,.088,.083],[1.702,.002,.002]],skin,24,
    ([x,y,z])=>[x*(ox?1.12:1),y,z]);
  for(const s of sides){
    const x=s*.078;
    a.oval(.172*s,1.457,.007,.038,.074,.043,skin,[0,0,-s*(animal||imp?.91:.24)]);
    if(animal||imp)a.pole([s*.119,1.485,.004],[s*.297,1.62,-.036],.053,skin,11,.003);
    a.oval(x,1.503,.155,.062,.028,.022,black,[0,s*.31,s*.23]);
    a.oval(x,1.504,.166,.039,.014,.02,animal?0xf0b34d:bone,[0,s*.31,s*.23]);
    a.oval(x-s*.005,1.504,.185,.011,.013,.005,black);
    a.oval(x-s*.006,1.51,.19,.004,.003,.003,0xfffef0);
    const f=brow?.032:.016;
    a.path([[s*.021,1.536,.178],[s*.088,1.534+f,.158],[s*.137,1.53+f,.118],
      [s*.173,1.54+f,.071]],king?.022:.016,black,6,7);
    a.path([[s*.047,1.478,.175],[s*.091,1.469,.157],[s*.134,1.485,.132]],.005,tint(skin,.56),5,4);
    if(ox||imp){
      const h=ox?.385:.136;
      const point=t=>[s*(.117+h*(.49*sin(t*2.9)+.327*t)),1.602+h*(t-.092*sin(5*t)),-.028-.04*t];
      for(let i=0;i<9;i++)a.pole(point(i/9),point((i+1)/9),(.091-i*.01)*(ox?1:.58),i<2?trim:bone,10,(.081-i*.01)*(ox?1:.58));
    }
    if(horse){
      a.oval(.106*s,1.713,-.026,.05,.141,.071,skin,[.18,0,-s*.265]);
      a.oval(.106*s,1.723,.011,.027,.098,.039,black,[.18,0,-s*.265]);
    }
  }
  if(animal){
    const len=horse?.35:.239;
    a.revolve([[1.26,.057,.058,0,len-.042],[1.294,.117,.094,0,len-.02],
      [1.363,.136,.111,0,len],[1.414,.127,.095,0,len-.038],[1.513,.079,.089,0,.124],
      [1.562,.041,.086,0,.093]],(u,v)=>v<.5?tint(skin,1.48):skin,20);
    for(const s of sides){
      a.oval(s*.064,1.364,len+.095,.037,.023,.014,black,[0,.41*s,s*.24]);
      a.path([[s*.041,1.583,.164],[s*.074,1.483,.248],[s*.119,1.389,len]],.014,trim,5,6);
    }
    a.path([[-.074,1.305,len+.05],[0,1.294,len+.078],[.074,1.305,len+.05]],.009,black);
    if(ox)a.ring(0,1.305,len+.121,.053,.012,gold);
    if(horse)for(let i=0;i<7;i++){
      a.path([[0,1.636,-.103],[.028*sin(i),1.842-.039*i,-.227],
        [.06*sin(i+.54),1.685-.066*i,-.316]],.043,black);
    }
  }else{
    a.revolve([[1.427,.023,.024,0,.196],[1.446,.046,.034,0,.183],
      [1.47,.031,.025,0,.169],[1.555,.018,.016,0,.154]],skin,14);
    a.path([[-.064,1.398,.168],[0,1.391,.188],[.064,1.398,.168]],.011,0x552429);
    if(king||kind==='black'){
      for(let j=-6;j<=6;j++){
        const s=j/6,h=king?.508:.177;
        a.path([[s*.128,1.404+.057*s*s,.135],[s*.143,1.31,.211],
          [s*.114,1.32-h*.44,.299],[s*.05+.018,1.334-h+.097*s*s,.36]],king?.028:.019,
          j%3===0?0x312434:0x211824,6,8);
      }
      for(const s of sides)a.path([[0,1.423,.212],[s*.094,1.399,.198],[s*.166,1.346,.159],[s*.234,1.358,.176]],.022,black);
    }else if(imp){
      for(const s of sides)a.pole([.056*s,1.388,.168],[.062*s,1.426,.209],.015,bone,7,.001);
    }
  }
  if(king){
    a.revolve([[1.594,.186,.166],[1.646,.192,.17],[1.701,.164,.143],[1.803,.157,.148]],black);
    a.ring(0,1.654,0,.171,.023,gold,[PI/2,0,0],24);
    a.block(0,1.829,0,.594,.059,.532,black,[.072,0,0]);
    a.block(0,1.826,.003,.608,.016,.548,gold,[.072,0,0]);
    a.oval(0,1.675,.175,.039,.06,.022,jade);
    for(let j=-5;j<=5;j++){
      const x=j*.052,h=1.612+.041*cos(j*.6);
      a.pole([x,1.808,.261],[x,h,.268],.0034,gold,5);
      for(let i=0;i<=5;i++)a.oval(x,1.8-(1.8-h)*i/5,.269,.01,.012,.01,i%2?jade:gold,0,7);
    }
  }else if(!animal&&!imp){
    a.revolve([[1.563,.204,.17],[1.61,.196,.163],[1.671,.166,.141],[1.935,.143,.126,0,-.017],
      [2.059,.13,.112,0,.006],[2.096,.082,.084,0,.045],[2.113,.005,.005,0,.047]],cloth,18);
    a.ring(0,1.596,0,.184,.018,trim,[PI/2,0,0],22);
    a.block(0,1.829,.141,.104,.358,.013,kind==='white'?silk:0xe0c18c);
    for(let n=0;n<4;n++)for(const d of sides)
      a.block(d*.014,1.713+n*.079,.15,.047,.007,.006,kind==='white'?bone:0x261726,[0,0,d*(n%2?.85:.41)]);
    for(const s of sides)a.path([[.129*s,1.93,0],[.213*s,1.617,-.098],[.291*s,1.147,-.237]],.032,cloth);
  }
}

function regalia(a,kind,x,y,z){
  const d=z+.072;
  if(kind==='king'){
    a.pole([x-.034,y-.344,d+.13],[x+.067,y+.245,d-.138],.021,0x603a25,10);
    a.pole([x-.034,y-.344,d+.13],[x-.049,y-.41,d+.157],.029,black,10,.001);
    a.pole([x+.067,y+.245,d-.138],[x+.079,y+.308,d-.162],.023,gold);
  }else if(kind==='black'){
    for(let i=0;i<21;i++){
      const t=i/20;
      a.ring(x-1.02*t,y-.552*sin(t*PI)-t*.07,d+.08*sin(t*PI),.038,.009,0x887970,
        [0,i%2?1:.05,(t-.5)*.6],10,4);
    }
  }else if(kind==='imp'){
    a.pole([x,y,d],[x,y+.127,d],.009,gold);
    a.pole([x,y+.112,d],[x-.29,y+.112,d],.012,gold);
    a.oval(x-.29,y-.112,d,.113,.165,.113,0xff7b2f);
    a.pole([x-.29,y-.298,d],[x-.29,y+.113,d],.016,black,6);
    for(const s of sides)a.ring(x-.29,y-.112+s*.13,d,.081,.014,gold,[PI/2,0,0],12);
  }else{
    a.pole([x,.012,d],[x,1.982,d],.025,kind==='white'?bone:0x674630);
    for(const h of [.066,1.64,1.72,1.85,1.965])a.pole([x,h,d],[x,h+.031,d],.042,gold,9);
    if(kind==='white')for(let j=0;j<12;j++){
      const p=j*PI/6;
      a.path([[x,1.885,d],[x+.089*sin(p),1.757,d+.089*cos(p)],
        [x+.094*sin(p+.44),1.29+.12*sin(6.11*j),d+.113*cos(p)]],.019,j%3?bone:silk,5,6);
    }else if(kind==='ox'){
      a.pole([x,1.9,d],[x,2.354,d],.083,0xbcbdc6,8,.001);
      for(const s of sides)a.path([[x,1.76,d],[x+.145*s,1.908,d],[x+.154*s,2.185,d]],.024,gold,6,6);
    }else{
      a.pole([x,1.9,d],[x+.136,2.311,d],.082,0xd9d5bd,9,0);
      a.ring(x+.066,1.986,d,.117,.021,gold);
    }
  }
}

function cast(actor){
  const {kind}=actor,king=kind==='king',a=kit(),[cloth,trim,skin,height]=costumes[kind];
  const hem=king?.561:.36;
  a.revolve([[0,.1,.11],[.057,hem,.266],[.12,hem,.261],[.168,hem*.975,.265],[.45,.313,.231],
    [.73,.263,.187],[.85,.246,.171],[.984,.264,.173],[1.117,.343,.231],
    [1.224,.337,.221],[1.318,.267,.169],[1.378,.135,.092],[1.389,.065,.072]],
    (u,v)=>tint(v<.117||v>.18&&v<.225?trim:cloth,.74+.26*Math.abs(cos(u*PI*13))),
    52,([x,y,z],ang,v)=>{
      const fold=(.012+.022*(1-v))*sin(ang*13+v*1.8);
      return [x+fold*sin(ang),y,z+fold*cos(ang)];
    });
  for(const s of sides){
    a.path([[s*.122,1.35,.095],[s*.22,1.264,.159],[s*.088,1.111,.238],[-s*.189,.832,.143]],
      .027,trim,6,10);
    a.path([[s*.176,.776,.165],[s*.211,.56,.193],[s*.258,.113,.241]],.021,trim,5,8);
    for(let i=0;i<5;i++)a.oval(s*(.059+i*.048),.821,.199-.006*i*i,.024,.046,.016,trim,0,8);
    if(king||kind==='ox'||kind==='horse'){
      for(let j=0;j<3;j++)a.oval(s*(.347+.042*j),1.245-.069*j,.01,.176,.078,.237,
        j===0?trim:tint(cloth,1.4),[0,0,-s*.493]);
    }
    const [x,y,z]=sleeve(a,s,cloth,trim,skin,king);
    if(s===1)regalia(a,kind,x,y,z);
    else if(king||kind==='imp'&&actor.x>0){
      a.pole([x-.15,y,dz(z)],[x+.16,y,dz(z)],.054,bone);
      a.pole([x-.026,y,dz(z)],[x+.026,y,dz(z)],.058,silk);
    }
  }
  function dz(z){return z+.071}
  a.oval(0,.825,.194,.078,.071,.036,trim);
  a.oval(0,.825,.227,.047,.045,.015,jade);
  head(a,kind,skin,cloth,trim);
  return {a,scale:height/1.8};
}

export function courtRetinue(parent){
  const material=painted({roughness:.71}),actors=[];
  for(const d of wardens){
    const {a,scale}=cast(d),m=a.make(material,d.name,parent);
    m.position.set(d.x,floorY(d.x,d.z)+.02,d.z);
    m.rotation.y=d.kind==='king'?0:-Math.sign(d.x)*.72;
    m.scale.setScalar(scale);
    actors.push({m,scale});
  }
  const key=new T.PointLight(0xffab63,52,12,1.68);
  key.position.set(-2.3,6.4,-46.7);parent.add(key);
  return t=>{
    let i=0;
    for(const {m,scale} of actors){
      m.scale.y=scale*(1+.005*sin(t*1.72+i*1.79));
      m.rotation.z=.008*sin(t*1.36+i*2.18);
      i++;
    }
  };
}
