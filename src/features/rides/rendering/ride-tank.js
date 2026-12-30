import * as T from 'three';
import { pivot,coachwork,finish,brakeLights,black,rubber,graphite,steel,glass,
  light,amber,redLamp,FIELD_COAT } from './ride-auto-kit.js';
import { paintTank } from './ride-tank-coat.js';

// 99B-inspired original game mesh. The station, camera pods and aerials
// follow parade views. Dimensions fit the village's existing track footprint.
// https://www.news.cn/20250903/9552d9da747f4fb8a2ff8ad4c66e6ceb/c.html
// https://tv.cctv.com/2025/09/07/VIDEeiCNu9DEi5JMEwZataSq250907.shtml

const hull=finish(0x5d654d,.65,.25,0,FIELD_COAT),face=finish(0x777862,.63,.23,0,FIELD_COAT);
const deep=finish(0x444b3c,.7,.23,0,FIELD_COAT),edge=finish(0x989779,.51,.35);
const moss=finish(0x677355,.62,.21,0,FIELD_COAT),fabric=finish(0x494a38,.88,.01);
const trackIron=finish(0x554e43,.74,.32),trackWear=finish(0x777063,.62,.4);
const sand=finish(0xc1b98e,.7,.14),mark=finish(0xeae3c7,.69,.1);
const lacquer=finish(0xc83721,.52,.21),ochre=finish(0xe4bc58,.59,.2);
const periscope=finish(0x215756,.13,.46,0,1);
const wheelFace=finish(0x65724c,.61,.19),wheelShade=finish(0x404733,.75,.18);
const {sin,cos,PI}=Math;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const track=1.36;
const roadRadius=.376;

function roadWheel(){
  const b=coachwork();
  b.hub(0,.338,.277,deep,20);
  for(const s of [-1,1]){
    b.hub(.137*s,.126,roadRadius,rubber,28);
    b.hub(.174*s,.079,.331,wheelFace,24);
    b.hub(.209*s,.035,.276,wheelShade,24);
    b.hub(.224*s,.021,.194,wheelFace,20);
    b.hub(.238*s,.034,.131,wheelFace,14);
    b.hub(.263*s,.032,.071,edge,10);
    for(let j=0;j<8;j++){
      const a=j*PI/4;
      b.hub(s*.238,.017,.014,trackIron,6,.151*cos(a),.151*sin(a));
      b.hub(s*.224,.009,.026,black,7,.225*cos(a),.225*sin(a));
    }
  }
  return b;
}
function sprocket(){
  const b=coachwork();
  b.hub(0,.386,.24,deep,20);
  for(const s of [-1,1]){
    b.hub(s*.19,.052,.286,trackWear,32);
    b.hub(s*.215,.025,.249,hull,26);
    b.hub(s*.231,.043,.123,moss,18);
    b.hub(s*.252,.036,.081,deep,12);
    for(let i=0;i<13;i++){
      const a=2*PI*i/13;
      b.box([s*.191,.291*cos(a),.291*sin(a)],[.051,.043,.045],trackIron,0,[a,0,0]);
      b.hub(s*.226,.012,.032,black,9,.194*cos(a),.194*sin(a));
      b.hub(s*.254,.012,.011,steel,6,.097*cos(a),.097*sin(a));
    }
  }
  return b;
}

// Closed track in arc length coordinates. At the footprint, a positive
// distance moves the links backwards against the vehicle's travel direction.
function treadCurve(){
  const points=[[2.39,.052],[1.85,.052],[0,.052],[-1.85,.052],[-2.39,.052],
    [-2.71,.201],[-3.034,.499],[-3.128,.714],[-3.052,.924],[-2.823,1.043],
    [-1.465,1.059],[0,1.054],[1.465,1.059],[2.823,1.043],[3.052,.924],
    [3.128,.714],[3.034,.499],[2.71,.201]];
  const curve=new T.CatmullRomCurve3(points.map(([z,y])=>new T.Vector3(0,y,z)),true);
  curve.arcLengthDivisions=640;
  const length=curve.getLength(),count=Math.round(length/.162);
  const steps=8*count;
  const line=curve.getSpacedPoints(steps);
  const tilt=new Float32Array(steps+1);
  for(let i=0;i<steps;i++){
    const l=line[(i+steps-1)%steps],r=line[(i+1)%steps];
    let angle=Math.atan2(l.y-r.y,r.z-l.z);
    if(i)angle+=2*PI*Math.round((tilt[i-1]-angle)/(2*PI));
    tilt[i]=angle;
  }
  tilt[steps]=tilt[0]+2*PI*Math.round((tilt[steps-1]-tilt[0])/(2*PI));
  return {length,count,line,tilt,steps};
}
function shoe(pitch){
  const b=coachwork();
  b.box([0,0,0],[.535,.073,pitch*.876],trackIron);
  b.box([0,.041,0],[.41,.022,pitch*.626],rubber);
  b.box([0,-.058,0],[.029,.062,.065],trackWear,.006);
  for(const s of [-1,1]){
    b.box([s*.228,.036,0],[.033,.028,pitch*.87],trackWear);
    b.box([s*.248,.003,pitch*.46],[.062,.052,pitch*.31],trackWear);
    b.hub(s*.275,.047,.024,trackWear,7,.003,pitch*.42);
    b.hub(s*.297,.012,.014,trackIron,6,.003,pitch*.42);
  }
  return b;
}
function runningGear(group){
  const curve=treadCurve();
  const {line,steps,count,tilt,length}=curve;
  const rollers=roadWheel().make(group,'双排负重轮 · 每侧六轮',12);
  const ends=sprocket().make(group,'端轮',4);
  const links=shoe(length/count).make(group,'左右独立履带',count*2);
  const m=new T.Matrix4();
  for(const batch of [rollers,ends,links]){
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.boundingSphere=new T.Sphere(new T.Vector3(0,.53,0),3.85);
  }
  let heading,turn=0;
  const prior=new Float64Array(6).fill(NaN);
  function update(state){
    const {distance=0,suspension=[]}=state;
    if(Number.isFinite(state.heading)){
      const delta=state.heading-(heading??state.heading);
      turn+=Math.atan2(sin(delta),cos(delta));
      heading=state.heading;
    }
    let changed=prior[4]!==distance||prior[5]!==turn;
    for(let i=0;i<4;i++){
      if(Math.abs(prior[i]-(suspension[i]||0))>.0004)changed=true;
    }
    if(!changed)return;
    for(let i=0;i<4;i++)prior[i]=suspension[i]||0;
    prior[4]=distance;prior[5]=turn;
    for(let side=0;side<2;side++){
      const x=side===0?track:-track;
      const d=distance-x*turn;
      const front=clamp(suspension[side]||0,-.183,.158);
      const back=clamp(suspension[side+2]||0,-.183,.158);
      const slope=(front-back)/4.78;
      const height=z=>back+clamp(z+2.39,0,4.78)*slope;
      m.makeRotationX(d/roadRadius);
      for(let j=0;j<6;j++){
        const z=.862*(j-2.5);
        rollers.setMatrixAt(6*side+j,m.setPosition(x,roadRadius+.087+height(z),z));
      }
      m.makeRotationX(d/.317);
      for(let j=0;j<2;j++){
        const z=j===0?2.81:-2.81;
        ends.setMatrixAt(2*side+j,m.setPosition(x,.715+.42*height(z),z));
      }
      const offset=((d/length)%1+1)*steps;
      for(let i=0;i<count;i++){
        const u=(offset+i*8)%steps,k=Math.floor(u),f=u-k;
        const z=line[k].z+(line[k+1].z-line[k].z)*f;
        const y=line[k].y+(line[k+1].y-line[k].y)*f;
        // The return branch is supported by the frame. Only the contact
        // branch follows the suspension and the end arcs blend between.
        const bend=clamp((1.06-y)/.78,0,1);
        const angle=tilt[k]+(tilt[k+1]-tilt[k])*f-slope*bend;
        m.makeRotationX(angle).setPosition(x,y+bend*height(z),z);
        links.setMatrixAt(side*count+i,m);
      }
    }
    rollers.instanceMatrix.needsUpdate=true;
    ends.instanceMatrix.needsUpdate=true;
    links.instanceMatrix.needsUpdate=true;
  }
  update({});
  return update;
}

function armour(b){
  b.panel([[-3.09,1.293],[-3.041,.671],[-2.634,.365],[2.574,.365],
    [3.262,.907],[3.307,1.176],[1.916,1.422],[-1.562,1.45]],2.142,deep,0,.029);
  b.panel([[-3.214,1.127],[-3.214,1.499],[-2.893,1.58],[1.459,1.58],
    [3.332,1.153],[3.163,1.068],[-2.87,1.075]],3.149,hull,0,.022);
  for(const s of [-1,1]){
    b.box([s*1.399,1.147,-.14],[.584,.124,6.022],deep,.022);
    b.box([s*1.544,1.589,-.529],[.095,.086,4.333],edge,.011);
    // Split skirts, lower rubber flaps, hinge brackets and retention studs.
    for(let j=0;j<7;j++){
      const z=-2.657+.863*j;
      const top=j===6?1.332:1.463;
      const y=(j===0||j===6)?.844:.695;
      b.panel([[z-.412,y+.074],[z-.412,top],[z+.412,top],[z+.412,y+.065],
        [z+.359,y],[z-.327,y]],.097,[deep,hull,moss,hull,moss,moss,hull][j],s*1.609,.009);
      b.box([s*1.637,y-.031,z],[.031,.109,.753],rubber,.006);
      b.box([s*1.67,top-.086,z],[.046,.044,.763],deep,.006);
      for(const sign of [-1,1]){
        b.box([s*1.65,top+.001,z+sign*.264],[.077,.163,.084],deep,.012);
        b.hub(s*1.697,.023,.025,trackWear,7,top-.046,z+sign*.264);
        b.hub(s*1.664,.02,.016,edge,6,y+.084,z+sign*.281);
      }
      if(j>0&&j<6){
        b.hub(s*1.67,.023,.021,edge,7,y+.112,z);
        b.hub(s*1.67,.023,.021,deep,7,top-.192,z);
      }
    }
    b.box([s*1.374,.962,3.022],[.612,.47,.101],rubber,.015,[-.43,0,0]);
    b.box([s*1.374,.949,-3.099],[.619,.511,.091],rubber,.018,[.193,0,0]);
    // Three stepped courses sit on the sloping front deck. Small gaps
    // leave the darker base visible at each seam.
    b.box([s*.804,1.376,2.292],[1.279,.058,1.491],deep,.016,[.223,0,0]);
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      if(row===2&&col===3)continue;
      const dz=.467*(row-1),x=s*(.331+.314*col);
      const y=1.432-.226*dz,z=2.312+dz;
      b.box([x,y,z],[.296,.063,.458],row===2?hull:moss,.008,[.223,0,0]);
      b.box([x,y+.033,z-.096],[.217,.008,.028],deep,0,[.223,0,0]);
    }
    b.box([s*1.316,1.335,2.909],[.412,.209,.231],deep,.027,[.091,0,0]);
    for(const a of [-1,1]){
      const x=s*1.316+a*.087;
      b.rod([x,1.342,3.005],[x,1.342,3.08],.084,graphite,.081,14);
      b.rod([x,1.342,3.078],[x,1.342,3.092],.059,s*a>0?amber:light,.057,14);
    }
    b.pipe([[s*1.092,1.253,3.108],[s*1.125,1.481,3.108],
      [s*1.53,1.481,3.108],[s*1.568,1.253,3.108]],.019,hull);
    b.pipe([[s*.674,1.037,3.257],[s*.664,.971,3.422],[s*.526,.942,3.439],[s*.491,1.031,3.257]],.032,trackWear);
    b.box([s*1.31,1.334,-3.207],[.436,.197,.079],deep,.026);
    b.box([s*1.332,1.345,-3.261],[.279,.079,.045],redLamp,.011);
    b.box([s*.911,.898,-3.091],[.322,.216,.137],trackIron,.021);
    b.pipe([[s*.844,.87,-3.152],[s*.852,.783,-3.272],[s*.975,.748,-3.254],
      [s*1.018,.88,-3.148]],.028,edge);
    b.rod([s*.681,1.586,-2.402],[s*.681,1.634,-2.402],.472,deep,.472,28);
    b.rod([s*.681,1.634,-2.402],[s*.681,1.648,-2.402],.415,black,.415,28);
    for(let j=-5;j<=5;j++){
      const dz=.071*j;
      const w=2*Math.sqrt(.411**2-dz**2);
      b.box([s*.681,1.66,-2.402+dz],[w,.024,.032],graphite);
    }
    for(const z of [-2.923,-1.881]){
      b.box([s*.659,1.604,z],[1.057,.012,.017],deep);
      b.rod([s*.353,1.604,z],[s*.353,1.621,z],.021,trackWear,.021,6);
      b.rod([s*.983,1.604,z],[s*.983,1.621,z],.021,trackWear,.021,6);
    }
    b.box([s*.119,1.602,-2.402],[.016,.014,1.019],deep);
    b.box([s*1.199,1.602,-2.402],[.016,.014,1.019],deep);
    b.box([s*1.331,1.627,-2.241],[.281,.095,1.236],moss,.017);
    for(let j=0;j<3;j++)b.box([s*1.331,1.675,-2.677+.436*j],[.302,.075,.047],deep,.008);
    for(let j=0;j<3;j++){
      const z=-.864+.847*j;
      b.pipe([[s*1.566,1.594,z-.286],[s*1.566,1.719,z-.235],[s*1.566,1.719,z+.235],
        [s*1.566,1.594,z+.286]],.017,edge);
    }
  }
  b.box([0,1.333,-3.198],[1.971,.32,.087],black,.019);
  for(let j=0;j<6;j++)b.box([0,1.195+j*.057,-3.252],[1.901,.029,.071],deep,.009,[.31,0,0]);
  b.box([0,1.433,2.145],[.315,.088,1.277],face,.014,[.221,0,0]);
  b.box([0,1.616,1.773],[.357,.157,.347],deep,.032);
  b.box([0,1.621,1.947],[.267,.066,.027],glass,.009);
  for(let j=0;j<4;j++)b.box([0,.863-.102*j,3.203-.121*j],[1.664,.044,.085],deep,.013,[.705,0,0]);
}

// Each cheek runs from the narrow flat beside the gun to the shoulder.
// The ridge and roof edge recede at different angles. Individual facets
// keep their own normals, even at the tiny gaps between the panels.
function cheek(b,s){
  const section=t=>{
    const x=.45+1.064*t,z=2.132-.942*t;
    return [
      [s*(x-.096*t),.125,z-.525],
      [s*x,.319,z],
      [s*x,.391,z-.013],
      [s*(x-.255*t),.763-.027*t,z-.625],
      [s*(x-.286*t),.695,z-.864],
      [s*(x-.084*t),.142,z-.878],
    ];
  };
  for(let i=0;i<4;i++){
    const a=section(i/4+.008),c=section((i+1)/4-.008);
    const finish=[deep,hull,i%2?hull:moss,face,deep,deep];
    for(let j=0;j<6;j++){
      b.skin(1,1,(u,v)=>(u?c:a)[(j+v)%6],finish[j],s<0);
    }
    for(const side of [a,c])for(let j=1;j<5;j++){
      // Triangular end faces close the seams without a second draw call.
      b.skin(1,1,(u,v)=>v?side[0]:side[j+u],deep,(side===a)===(s>0));
    }
    const p=section((i+.5)/4);
    const dx=p[3][0]-p[2][0],dz=p[3][2]-p[2][2],dy=p[3][1]-p[2][1];
    for(const k of [.192,.815]){
      const x=p[2][0]+dx*k,y=p[2][1]+dy*k,z=p[2][2]+dz*k;
      b.rod([x,y-.008,z],[x+s*.007,y+.012,z+.009],.015,edge,.013,6);
    }
  }
}

// A painted five-point star and a fictional village range number. Keep
// the tiny surfaces just proud of the skirt to avoid depth interference.
function markings(b,s){
  function star(x,r,m){
    const shape=[];
    for(let i=0;i<10;i++){
      const a=PI*i/5,radius=i%2?r*.439:r;
      shape.push([1.657+radius*sin(a),1.044+radius*cos(a)]);
    }
    b.panel(shape,.003,m,s*x);
  }
  star(1.67,.201,ochre);
  star(1.675,.163,lacquer);
  // Cut stencil on a darkened panel. Both sides read left-to-right.
  b.box([1.677*s,1.043,.807],[.014,.328,.757],wheelShade,.003);
  const line=(x,y,w,h)=>b.box([s*1.688,1.043+y,.807-s*x],[.005,h,w],mark);
  for(const x of [-.212,.212]){
    line(x+.019,0,.043,.227);
    line(x-.01,.092,.061,.043);
    line(x+.009,-.092,.112,.041);
  }
  for(const k of [-1,1]){
    line(k*.059,0,.042,.19);
    line(0,k*.095,.14,.038);
  }
}

function roofFittings(b){
  // Asymmetric optics and an exterior silhouette above the roof hatches.
  // These fixtures are cosmetic and do not participate in firing.
  b.rod([-.641,.689,.512],[-.641,.958,.512],.216,deep,.213,20);
  b.rod([-.641,.926,.512],[-.641,.971,.512],.245,edge,.245,20);
  b.box([-.641,1.136,.502],[.407,.367,.393],hull,.029);
  b.box([-.641,1.15,.707],[.296,.214,.043],black,.016);
  b.rod([-.641,1.15,.731],[-.641,1.15,.743],.089,graphite,.09,16);
  b.rod([-.641,1.15,.743],[-.641,1.15,.753],.073,periscope,.073,16);
  b.box([-.641,1.337,.537],[.447,.045,.496],moss,.008,[.055,0,0]);
  for(const s of [-1,1]){
    b.pipe([[-.641+s*.24,.703,.367],[-.641+s*.22,1.39,.379],
      [-.641+s*.22,1.39,.725],[-.641+s*.24,.707,.709]],.012,deep);
    b.box([.522+s*.212,.882,.43],[.054,.321,.49],moss,.009,[0,0,s*.102]);
  }
  b.box([.522,.888,.419],[.425,.277,.49],deep,.018);
  b.box([.522,.89,.671],[.348,.143,.034],periscope,.008);
  b.box([.522,1.022,.473],[.473,.045,.538],hull,.007);
  b.box([.522,.981,.709],[.386,.041,.088],black);
  b.box([.522,.882,.696],[.029,.155,.021],graphite);
  // The remotely operated station sits above a closed crew hatch.
  b.rod([.658,.836,-.203],[.658,.925,-.203],.294,wheelShade,.266,21);
  b.rod([.658,.918,-.203],[.658,1.032,-.203],.215,deep,.206,20);
  b.box([.676,1.046,-.196],[.522,.118,.516],hull,.026);
  for(const s of [-1,1]){
    b.box([.676+s*.161,1.202,-.253],[.089,.339,.411],deep,.01,[.11,0,0]);
    b.hub(.676+s*.207,.044,.096,wheelFace,16,1.261,-.182);
  }
  b.box([.676,1.341,-.26],[.184,.184,.638],graphite,.009);
  b.box([.676,1.451,-.272],[.137,.04,.58],black);
  b.box([1.016,1.238,-.343],[.257,.364,.433],wheelShade,.018);
  b.box([1.016,1.43,-.343],[.276,.034,.461],hull,.007);
  for(const z of [-.484,-.21])b.box([1.149,1.244,z],[.016,.319,.028],deep);
  b.rod([.676,1.371,-.089],[.676,1.49,1.037],.032,graphite,.02,10);
  b.rod([.676,1.472,.864],[.676,1.49,1.037],.031,black,.026,10);
  b.box([.347,1.277,-.15],[.255,.337,.375],hull,.023);
  b.box([.347,1.29,.048],[.201,.274,.038],black,.01);
  for(const y of [1.23,1.352]){
    b.rod([.347,y,.063],[.347,y,.081],.051,graphite,.051,12);
    b.rod([.347,y,.08],[.347,y,.087],.04,periscope,.04,12);
  }
  b.rod([-.12,.671,-.876],[-.12,.963,-.876],.111,deep,.092,14);
  b.box([-.12,1.071,-.886],[.352,.231,.268],moss,.019);
  b.box([-.12,1.074,-1.032],[.262,.124,.036],graphite,.006);
  for(const x of [-.188,-.052])b.box([x,1.074,-1.051],[.1,.096,.009],glass);
  for(const s of [-1,1]){
    // Optical pods facing the flanks and the rear deck.
    b.box([s*1.091,.697,-.861],[.251,.164,.282],deep,.014);
    b.box([s*1.228,.711,-.861],[.044,.093,.194],black,.006);
    b.hub(s*1.253,.027,.039,periscope,12,.711,-.902);
    b.hub(s*1.253,.027,.03,glass,12,.711,-.819);
    b.box([s*1.091,.796,-.867],[.338,.035,.315],hull);
    b.box([s*.922,.484,-1.933],[.185,.153,.116],deep,.014);
    b.rod([s*.922,.484,-1.994],[s*.922,.484,-2.011],.048,periscope,.048,12);
    // Short aerials punctuate the two flexible whip silhouettes.
    b.rod([s*.487,.679,-1.088],[s*.487,.823,-1.088],.066,wheelShade,.057,10);
    b.rod([s*.487,.819,-1.088],[s*.487,1.328,-1.088],.025,graphite,.022,9);
    b.rod([s*.487,1.323,-1.088],[s*.487,1.356,-1.088],.029,rubber,.028,8);
  }
}

function flankFittings(b,s){
  b.box([s*1.412,.456,-.36],[.17,.286,.763],deep,.018,[0,0,s*.167]);
  for(let j=0;j<5;j++){
    const z=-.608+.13*j;
    const x=s*1.477;
    const point=k=>[x+s*.19*k,.421+.235*k,z+.042*k];
    b.rod(point(0),point(1),.056,deep,.053,10);
    b.rod(point(.83),point(1),.061,moss,.058,10);
    b.rod(point(1),point(1.02),.045,rubber,.043,10);
  }
  b.pipe([[s*1.407,.425,.308],[s*1.507,.424,.348],
    [s*1.525,.432,.861],[s*1.417,.446,.913]],.016,edge,7,12);
}

function turretHousing(b){
  // A faceted shoulder ring, mantlet and counterweight. The roof, baskets
  // and fittings rotate as one rigid part around the central bearing.
  const a=[[.632,1.785],[1.239,1.272],[1.338,-.833],[1.075,-1.571],
    [-1.075,-1.571],[-1.338,-.833],[-1.239,1.272],[-.632,1.785]];
  const levels=[
    a.map(([x,z])=>[x*.843,.072,z*.885]),
    a.map(([x,z])=>[x*1.035,.279,z]),
    a.map(([x,z])=>[x*.838,.704,z*.845-.082]),
  ];
  for(let j=0;j<8;j++){
    const k=(j+1)%8;
    for(let h=0;h<2;h++)b.skin(1,1,(u,v)=>levels[h+v][u?k:j],h?(j%2?hull:moss):deep);
    b.skin(1,1,(u,v)=>{
      const p=levels[2][u?k:j];
      return v?[0,.704,0]:p;
    },face);
    b.skin(1,1,(u,v)=>v?[0,.072,0]:levels[0][u?k:j],deep);
  }
  for(const s of [-1,1]){
    cheek(b,s);
    flankFittings(b,s);
    for(let i=0;i<3;i++){
      const z=.816-i*.634;
      b.box([s*1.298,.398,z],[.21,.421,.614],i===1?hull:moss,.019,[0,-.051*s,s*.175]);
      b.box([s*1.386,.496,z],[.039,.035,.541],face,.006,[0,-.051*s,s*.175]);
      b.hub(s*1.411,.027,.025,edge,8,.366,z+.176);
      b.hub(s*1.411,.027,.025,edge,8,.366,z-.176);
    }
    // Stowage bins and hand rails.
    b.box([s*.993,.394,-1.152],[.571,.427,.653],deep,.043);
    b.box([s*.992,.616,-1.152],[.592,.063,.662],moss,.014);
    b.pipe([[s*1.213,.307,-.691],[s*1.435,.34,-.749],[s*1.434,.322,-1.581],
      [s*.992,.31,-1.803],[s*.493,.349,-1.668]],.024,hull,7,18);
    b.pipe([[s*1.212,.552,-.652],[s*1.437,.558,-.758],[s*1.437,.535,-1.566],
      [s*.98,.541,-1.809],[s*.525,.546,-1.647]],.019,edge,7,17);
    for(const z of [-1.454,-1.139,-.833])b.rod([s*1.433,.315,z],[s*1.433,.569,z],.017,deep);
    b.rod([s*.78,.684,-.856],[s*.78,.805,-.856],.067,deep,.055);
    b.rod([s*.78,.805,-.856],[s*.791,.956,-.868],.035,graphite,.023,8);
    b.pipe([[s*.791,.956,-.868],[s*.805,1.373,-.888],
      [s*.836,1.903,-.962],[s*.884,s<0?2.373:2.102,-1.091]],.008,graphite,5,10);
    b.rod([s*.491,.694,-.211],[s*.491,.781,-.211],.378,deep,.378,28);
    b.rod([s*.491,.78,-.211],[s*.491,.839,-.211],.342,moss,.328,28);
    b.pipe([[s*.398,.827,-.321],[s*.399,.884,-.321],[s*.57,.884,-.321],
       [s*.57,.827,-.321]],.015,edge);
    for(let i=0;i<7;i++){
      const t=PI*i/3.5;
      b.rod([s*.491+.294*cos(t),.838,-.211+.294*sin(t)],
        [s*.491+.294*cos(t),.851,-.211+.294*sin(t)],.015,steel,.015,6);
    }
    b.box([s*.967,.641,.385],[.185,.088,.221],moss,.014);
    b.box([s*.971,.641,.501],[.148,.056,.019],glass,.008);
    b.box([s*.428,.717,-.781],[.509,.037,.211],deep,.012);
    for(let j=-3;j<=3;j++)b.box([s*.428+j*.063,.742,-.781],[.028,.022,.191],moss,.008);
    b.box([s*.211,.722,.901],[.291,.041,.243],moss,.015);
    b.box([s*.237,.743,.926],[.17,.015,.048],deep,.008);
    b.pipe([[s*.948,.651,-.667],[s*.948,.741,-.593],[s*.948,.743,.065],
      [s*.945,.664,.147]],.015,edge);
  }
  roofFittings(b);
  b.box([0,.377,-1.669],[2.01,.448,.428],deep,.039);
  b.box([0,.354,-1.896],[1.925,.313,.064],hull,.007);
  for(const s of [-1,1]){
    b.box([s*.504,.368,-1.933],[.884,.177,.017],black);
    for(let i=0;i<4;i++)b.box([s*.504,.292+i*.051,-1.952],[.861,.018,.039],moss,0,[-.34,0,0]);
    for(const x of [.202,.74])b.box([s*x,.373,-1.976],[.014,.254,.016],deep);
    b.pipe([[s*.845,.334,-1.938],[s*.937,.334,-2.036],[s*1.117,.334,-1.927],
      [s*1.326,.343,-1.654]],.015,trackWear);
  }
  b.rod([-.968,.655,-1.548],[.968,.655,-1.548],.148,fabric,.156,15);
  for(let i=-2;i<3;i++)b.hub(i*.389,.039,.16,sand,15,.655,-1.548);
  b.box([0,.416,1.452],[.91,.561,.496],deep,.06);
  b.hub(0,.841,.267,hull,20,.447,1.573);
}

const muzzleZ=4.147;
function barrelSleeve(b){
  b.rod([0,0,.034],[0,0,1.644],.155,hull,.128,24);
  b.rod([0,0,1.591],[0,0,4.022],.129,moss,.091,24);
  b.rod([0,0,1.444],[0,0,1.528],.131,deep,.178,24);
  b.rod([0,0,1.528],[0,0,1.942],.177,hull,.17,24);
  b.rod([0,0,1.942],[0,0,2.041],.171,deep,.121,24);
  for(const [z,r] of [[.816,.153],[1.118,.149],[1.529,.18],[1.884,.177],[2.309,.126],[2.848,.119],[3.409,.114],[3.962,.103]]){
    b.rod([0,0,z],[0,0,z+.041],r,deep,r,20);
    b.rod([0,0,z+.041],[0,0,z+.048],r+.001,trackWear,r+.001,20);
  }
  // Recess the dark bore behind an open, bevelled rim. Its forward end
  // and the effects anchor share exactly the same coordinate.
  function lip(z0,r0,z1,r1,m){
    b.skin(32,1,(u,v)=>{
      const r=v?r1:r0,angle=u*2*PI;
      return [r*cos(angle),r*sin(angle),v?z1:z0];
    },m);
  }
  b.rod([0,0,3.992],[0,0,4.023],.096,black,.096,28);
  lip(4.009,.104,4.132,.104,graphite);
  lip(4.132,.104,muzzleZ,.097,trackWear);
  lip(muzzleZ,.097,muzzleZ,.067,steel);
  lip(muzzleZ,.067,4.022,.067,black);
  b.box([0,.105,3.979],[.092,.059,.159],deep,.007);
  b.box([0,.109,4.062],[.058,.026,.012],graphite);
}

export function createRideModel(){
  const group=pivot(null,'99B · 主战坦克');
  const body=coachwork();
  armour(body);
  for(const s of [-1,1])markings(body,s);
  body.rod([0,1.54,.113],[0,1.702,.113],1.085,deep,1.114,36);
  body.rod([0,1.684,.113],[0,1.732,.113],1.112,trackIron,1.112,36);
  const brakes=brakeLights(paintTank(body.make(group,'底盘、裙板与装甲')));
  const turret=pivot(group,'回转台',[0,1.673,.113]);
  const top=coachwork();
  turretHousing(top);paintTank(top.make(turret,'楔形炮塔、观瞄组件与遥控武器站'));
  const barrel=pivot(turret,'俯仰轴',[0,.447,1.49]);
  const collar=coachwork();
  collar.rod([0,0,-.018],[0,0,.641],.249,deep,.174,24);
  for(let i=0;i<6;i++){
    const z=.247+i*.06,r=.242-.011*i;
    collar.rod([0,0,z],[0,0,z+.048],r,fabric,r-.017,24);
  }
  paintTank(collar.make(barrel,'炮盾与褶皱护套'));
  const slide=pivot(barrel,'炮管后坐');
  const sleeve=coachwork();
  barrelSleeve(sleeve);paintTank(sleeve.make(slide,'分段炮管与炮口'));
  const muzzle=pivot(slide,'炮口',[0,0,muzzleZ]);
  const travel=runningGear(group);
  function update(dt,state={}){
    brakes(state);
    travel(state);
    turret.rotation.y=state.turretYaw||0;
    barrel.rotation.x=-(state.gunPitch||0);
    slide.position.z=-.258*clamp(state.recoil||0,0,1);
  }
  return {group,muzzle,update};
}
