import { pivot,coachwork,finish,allTerrainWheel,brakeLights,black,rubber,graphite,steel,bright,glass,bronze,
  lacquer,light,redLamp,amber,CLEAR_COAT } from './ride-auto-kit.js';

const paint=finish(0xc33d12,.212,.43,0,CLEAR_COAT), gold=finish(0xffbf63,.294,.5);
const satin=finish(0x773019,.41,.23),caliper=finish(0xcf2812,.38,.22);
const {sin,cos,sqrt,PI,abs}=Math;
const radius=.367,track=.844,base=1.36;
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a));
const mix=(a,b,t)=>a+(b-a)*t;

// Cross sections are [Z, half beam, centreline height, fender height].
// Tangents follow the changing width of the hips rather than a scaled box.
function section(keys,z) {
  let k=1;
  while(k<keys.length-1&&z>keys[k][0])k++;
  const l=keys[k-1],r=keys[k],p=keys[Math.max(0,k-2)],q=keys[Math.min(keys.length-1,k+1)];
  const d=r[0]-l[0],t=clamp((z-l[0])/d,0,1);
  const value=j=>mix(l[j],r[j],t*t*(3-2*t))+t*(1-t)*d*
    ((1-t)*(r[j]-p[j])/(r[0]-p[0])-t*(q[j]-l[j])/(q[0]-l[0]));
  return [value(1),value(2),value(3)];
}
const bodySections=[
  [-2.18,.772,.827,.789],[-2.055,.89,.89,.868],[-1.76,.96,.904,.934],
  [-1.36,.982,.926,.981],[-1.05,.953,.906,.955],[-.64,.911,.879,.875],
  [.25,.901,.852,.818],[.82,.926,.822,.876],[1.31,.969,.788,.932],
  [1.63,.944,.752,.898],[1.964,.866,.713,.779],[2.18,.737,.672,.684],
];
const canopySections=[
  [-1.65,.49,.896,.876],[-1.39,.651,.995,.898],[-.95,.726,1.19,.88],
  [-.58,.753,1.32,.858],[-.22,.756,1.359,.842],[.06,.748,1.336,.832],
  [.31,.726,1.221,.821],[.72,.707,.989,.808],[1.035,.597,.803,.791]
];
function shoulder(z,u) {
  const [w,top,edge]=section(bodySections,z);
  return [w*.925*u,top+(edge-top)*u*u+.025*sin(PI*u)**2-.026*abs(u)**9,z];
}
function windowLine(z,u) {
  const [w,h,floor]=section(canopySections,z);
  return [w*u,h-(h-floor)*(.23*u*u+.77*u**10),z];
}
function bottom(z){
  const offset=abs(z)-base;
  if(abs(offset)>=.453)return .309;
  return radius+sqrt(Math.max(0,.453**2-offset**2));
}
function side(z,v,s) {
  const [w,,edge]=section(bodySections,z);
  const y=mix(edge-.026,bottom(z),v);
  const t=clamp((edge-.026-y)/(edge-.335),0,1);
  return [s*w*(.925+.246*t-.214*t*t+.011*sin(t*PI)),y,z];
}
function shapeBody(b){
  for(const s of [-1,1]){
    const trim=(p,d=.003)=>[p[0]*s,p[1]+d,p[2]];
    b.skin(16,100,(u,v)=>shoulder(mix(-2.18,2.18,v),s*u),paint,s>0);
    // Exact arch edges are sampled separately so the sills end at the opening.
    const edges=[-2.18,-base-.453,-base+.453,base-.453,base+.453,2.18];
    for(let i=1;i<edges.length;i++){
      const opening=i===2||i===4;
      b.skin(9,opening?34:18,(u,v)=>{
        const z=mix(edges[i-1],edges[i],opening?(1-cos(v*PI))*.5:v);
        return side(z,u,s);
      },paint,s>0);
    }
    for(const center of [-base,base]){
      const arc=(a,t)=>{
        const z=center+(.452+t*.033)*cos(a);
        const [w,,edge]=section(bodySections,z);
        const y=radius+(.448+t*.042)*sin(a);
        const h=clamp((edge-.026-y)/(edge-.335),0,1);
        return [s*(w*(.925+.246*h-.214*h*h+.011*sin(h*PI))+.01+.015*sin(PI*t)),y,z];
      };
      b.skin(4,36,(u,v)=>arc(v*PI,u),rubber,s<0);
      b.skin(1,36,(u,v)=>{
        const p=arc(v*PI,0);p[0]=mix(p[0],s*.621,u);return p;
      },black);
      b.pipe(Array.from({length:17},(_,i)=>arc(i*PI/16,.98)),.0055,graphite,5,40);
      for(let j=1;j<10;j++) {
        const [x,y,z]=arc(PI*j/10,.48);
        b.hub(x,.011,.0085,steel,7,y,z);
      }
      // Dampers remain visible through the wheel apertures.
      b.rod([s*.69,.352,center],[s*.61,.72,center],.024,graphite);
      b.spring([s*.679,.432,center],[s*.62,.683,center],.052,.007,satin,5);
    }
    // Dark fastback glazing tucked underneath a separate roof and A-pillars.
    b.skin(24,60,(u,v)=>windowLine(mix(-1.65,1.035,v),s*u),glass,s>0);
    b.skin(15,26,(u,v)=>trim(windowLine(mix(-.763+.128*u**3,.082-.071*u*u,v),u*.846),.009),paint,s>0);
    const sideGlass=(u,v)=>{
      const z=mix(-.664-.786*v,.021+.899*v,u);
      return trim(windowLine(z,.835+.161*v),.009);
    };
    const seal=[];
    for(let i=0;i<=12;i++)seal.push(sideGlass(i/12,0));
    for(let i=1;i<=14;i++)seal.push(sideGlass(1,i/14));
    for(let i=1;i<=14;i++)seal.push(sideGlass(1-i/14,1));
    for(let i=1;i<12;i++)seal.push(sideGlass(0,1-i/12));
    b.pipe(seal,.016,black,6,70,true);
    for(const u of [0,1]){
      b.skin(4,18,(a,v)=>{
        const point=sideGlass(u===1?1+a*.071:-a*.19,v);
        point[1]+=.011;point[0]+=s*.004;
        return point;
      },paint);
    }
    b.pipe(Array.from({length:9},(_,i)=>sideGlass(.258,i/8)),.014,rubber);
    // Rally stripes over the hood and roof. All trim follows the surface.
    const stripe=(fn,z0,z1,a,w,m,d)=>b.skin(2,24,(u,v)=>trim(fn(mix(z0,z1,v),a+w*u),d),m,s>0);
    stripe(shoulder,.988,2.176,.041,.081,lacquer,.004);
    stripe(windowLine,-.757,.078,.047,.091,lacquer,.014);
    stripe(shoulder,-2.171,-1.652,.042,.08,lacquer,.005);
    stripe(shoulder,.988,2.176,.136,.009,gold,.004);
    b.pipe(Array.from({length:14},(_,i)=>trim(shoulder(1.042+i*.081,.596-.014*i))),.004,graphite);
    for(let i=0;i<5;i++){
      const pos=trim(shoulder(1.16+.062*i,.354),.007);
      b.box(pos,[.238-i*.014,.014,.03],lacquer,.005,[-.004,s*.091,s*.11]);
    }
    // The wheel wells interrupt the silhouette instead of dark discs painted
    // on the sides. A metal bash plate sits above the rocker at each end.
    b.box([s*.877,.292,0],[.131,.113,1.86],rubber,.029);
    b.box([s*.919,.285,0],[.073,.034,1.84],steel,.011);
    const seam=[[-.535,0],[-.663,.223],[-.62,.698],[-.49,.871],[-.012,.887],
      [.601,.892],[.779,.71],[.767,.367],[.697,0]];
    const seamPts=seam.map(([z,v])=>{const p=side(z,v,s);p[0]+=s*.004;return p});
    b.pipe(seamPts,.0033,black,5,37);
    for(const z of [-.535,.697]){
      const c=z<0?-.422:.593;
      b.pipe(Array.from({length:9},(_,i)=>trim(shoulder(mix(c,z,i/8),.823+.177*i/8),.002)),.0033,black,5,15);
    }
    // Parked wipers sit just above the glass at the base of the screen.
    const blade=Array.from({length:9},(_,i)=>trim(windowLine(.784+.009*i,.06+.091*i),.009));
    b.pipe(blade,.007,rubber,5,15);
    b.rod(trim(windowLine(.913,.628),.018),blade[4],.006,graphite);
    const sideMark=(a,v)=>{
      const z=mix(-.886,.889,a),p=side(z,.713+.044*a+.042*v,s);
      p[0]+=s*.004;return p;
    };
    b.skin(21,2,sideMark,gold);
    b.skin(10,8,(u,v)=>{
      const z=mix(-.797,-.544+.116*v,u),p=side(z,.238+.417*v-.08*u,s);
      p[0]+=s*.012;return p;
    },lacquer);
    const [hx,hy,hz]=side(-.394,.205,s);
    b.box([hx+s*.006,hy,hz],[.024,.038,.186],black,.01);
    b.box([hx+s*.021,hy+.007,hz],[.016,.021,.146],steel,.008);
    b.rod([s*.728,.86,.56],[s*.929,.974,.48],.034,graphite,.026);
    b.oval([s*.952,.992,.46],[.13,.065,.092],lacquer);
    b.oval([s*.96,.996,.402],[.103,.048,.024],steel);
    b.box([s*.991,1.002,.536],[.143,.012,.013],amber,.005);
  }
  b.box([0,.474,0],[1.302,.408,3.934],black,.06);
  b.box([0,.512,0],[1.68,.398,1.803],graphite,.04);
  for(const s of [-1,1])b.hub(0,1.637,.046,steel,12,.373,s*base);
}

function ends(b){
  // End caps match the exact 3D body contours. The grille and diffuser are
  // recessed into separate dark panels with full-width light strips above.
  for(const sign of [-1,1]){
    const z=sign*2.18;
    for(const s of [-1,1]){
      b.skin(18,5,(u,v)=>{
        const p=side(z,v,s),edge=shoulder(z,u*s);
        return [u*p[0],mix(edge[1],.309,v),z];
      },paint);
    }
    b.box([0,.27,sign*2.091],[1.628,.091,.254],rubber,.026);
    b.box([0,.246,sign*2.082],[1.05,.043,.28],steel,.017);
  }
  b.box([0,.451,2.177],[.962,.27,.064],black,.029);
  for(let i=-6;i<=6;i++)b.box([i*.068,.45,2.209],[.011,.218,.015],rubber,.004);
  for(let j=0;j<4;j++)b.box([0,.37+.055*j,2.216],[.94,.011,.012],graphite,.003);
  b.box([0,.568,-2.179],[1.448,.338,.078],black,.031);
  for(let i=0;i<4;i++)b.box([0,.431+.043*i,-2.223],[1.31,.014,.028],graphite,.005);
  b.box([0,.693,-2.221],[1.396,.027,.019],redLamp,.008);
  b.box([0,.335,-2.17],[1.26,.089,.154],graphite,.021);
  for(let i=-3;i<=3;i++)b.box([i*.108,.28,-2.14],[.024,.157,.216],rubber,.004,[-.24,0,0]);
  for(const s of [-1,1]){
    b.box([s*.609,.447,2.186],[.212,.202,.041],black,.016);
    for(let j=0;j<4;j++)b.box([s*.609,.381+j*.044,2.209],[.183,.014,.022],graphite,0,[.267,0,0]);
    b.pipe([[s*.437,.578,2.203],[s*.489,.573,2.225],[s*.517,.385,2.23],
      [s*.697,.328,2.194]],.012,satin,6,16);
    b.box([s*.695,.306,2.207],[.114,.041,.029],bright,.007);
    const corners=[[s*.396,.619,2.191],[s*.681,.633,2.197],[s*.759,.683,2.134],[s*.823,.738,2.028]];
    b.pipe(corners,.047,lacquer,10,18);
    b.pipe(corners.map(([x,y,z])=>[x+s*.012,y+.022,z+.037]),.009,light,7,17);
    for(let j=0;j<4;j++)b.box([s*(.468+.059*j),.617,2.239],[.039,.021,.018],light,.006);
    b.pipe([[s*.739,.69,2.195],[s*.799,.738,2.123],[s*.848,.75,2.04]],.008,amber);
    b.pipe([[s*.443,.656,-2.229],[s*.655,.656,-2.229],[s*.773,.694,-2.16],
      [s*.861,.729,-2.071]],.011,redLamp);
    for(let i=0;i<3;i++)b.box([s*(.475+i*.078),.628,-2.222],[.027,.047,.022],redLamp,.008,[0,0,s*.32]);
    b.box([s*.488,.915,-1.935],[.036,.216,.233],graphite,.01,[.221,0,0]);
    for(let i=0;i<4;i++){
      const z=-1.703-.064*i;
      const p=shoulder(z,s*.396);
      p[1]+=.006;
      b.box(p,[.288,.014,.026],lacquer,.005,[.06,0,s*.009]);
    }
    b.box([s*.826,1.043,-2.012],[.025,.121,.314],lacquer,.01,[.125,0,0]);
    b.rod([s*.597,.36,-1.98],[s*.597,.36,-2.253],.087,steel,.073,22);
    b.rod([s*.597,.36,-2.24],[s*.597,.36,-2.255],.058,black,.061,18);
  }
  b.box([0,1.018,-2.013],[1.648,.045,.215],lacquer,.018,[.107,0,0]);
}

function wheel(s){
  const b=coachwork();
  allTerrainWheel(b,radius,.271,.228);
  b.axle([[-.112,.217],[-.111,.231],[-.086,.227],[.086,.227],[.111,.231],[.112,.217],
    [.086,.207],[-.086,.207],[-.112,.217]],graphite);
  b.hub(0,.018,.179,steel,32);
  b.hub(s*.017,.023,.093,graphite);
  b.hub(s*.071,.099,.069,bronze);
  b.hub(s*.123,.023,.036,graphite);
  b.ring(s*.109,.217,.009,bronze);
  for(let i=0;i<10;i++){
    const a=2*PI*i/10;
    const at=(x,r,phi)=>[s*x,r*cos(phi),r*sin(phi)];
    for(const dir of [-1,1]){
      b.rod(at(.108,.052,a),at(.096,.212,a+.107*dir),.014,bronze,.009,6);
      b.hub(s*.109,.011,.0053,bright,6,.217*cos(a+.155*dir),.217*sin(a+.155*dir));
      b.hub(s*.01,.004,.006,black,6,.155*cos(a+.133*dir),.155*sin(a+.133*dir));
    }
    if(i%2===0)b.hub(s*.128,.012,.0092,bright,6,.049*cos(a),.049*sin(a));
  }
  return b.make(null,'双辐锻造轮毂');
}

export function createRideModel(){
  const group=pivot(null,'赤沙 · 越野跑车');
  const b=coachwork();
  shapeBody(b);ends(b);
  const brakes=brakeLights(b.make(group,'双门车身与底盘'));
  const wheels=[];
  for(const s of [1,-1]){
    const front=wheel(s);
    for(const z of [1,-1]){
      const joint=pivot(group,'独立悬架',[s*track,radius,z*base]);
      const spin=z>0?front:front.clone();
      joint.add(spin);
      const c=coachwork();
      c.box([s*.032,.022,-.147],[.044,.162,.052],caliper,.015,[.143,0,0]);
      c.make(joint,'制动钳');
      wheels.push({joint,spin,s,z,index:(z<0?2:0)+(s<0?1:0)});
    }
  }
  let prevHeading,turn=0;
  function update(dt,state={}){
    const {steer=0,distance=0,suspension=[],heading}=state;
    brakes(state);
    if(Number.isFinite(heading)){
      const d=heading-(prevHeading??heading);
      turn+=Math.atan2(sin(d),cos(d));
      prevHeading=heading;
    }
    // Ackermann steering and a differential keep inner and outer wheels
    // from appearing locked together on the tight bends of the terraces.
    const curvature=Math.tan(.54*steer)/(2*base);
    for(const {joint,spin,s,z,index} of wheels){
      joint.position.y=radius+clamp(suspension[index]||0,-.092,.069);
      joint.rotation.y=z>0?Math.atan2(2*base*curvature,1-curvature*s*track):0;
      spin.rotation.x=(distance-turn*s*track)/radius;
    }
  }
  return {group,update};
}
