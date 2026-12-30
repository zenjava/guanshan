import * as T from 'three';
import {Batch,canvasMap,paint,removeMeshes} from './mesh.js';
import {clamp} from '../domain/course.js';
import {mirrorOptics} from './mirror-optics.js';
import {mirrorShell} from './mirror-shell.js';
import {mirrorGlass} from './mirror-glass.js';
import {livery} from './race-trim.js';

const black=0x14191e,coal=0x292e36,chrome=0xcbd1cc;
const pi=Math.PI;
const eyeHeight=c=>c.height-.232;
// All glove surfaces share the wheel's transform and draw batch. The palm
// runs from the existing animated sleeve socket to the knuckles. Individual
// fingers curl around the torus, instead of hovering next to the steering rim.
function glove(parts,side,trim){
  const palm=[
    [-.052,.18,.065,.03,.025],[-.037,.178,.055,.035,.031],
    [-.025,.176,.047,.034,.03],[-.014,.175,.041,.031,.025],
    [.001,.173,.033,.032,.027],[.021,.17,.027,.033,.028],
    [.04,.165,.019,.033,.027],[.057,.159,.01,.027,.022],
    [.067,.155,.007,.015,.013],[.069,.154,.006,.002,.002]
  ];
  function profile(angle,v,raise=0){
    const t=v*(palm.length-1),i=Math.min(palm.length-2,Math.floor(t)),f=t-i;
    const l=palm[i],r=palm[i+1];
    const x=l[1]+f*(r[1]-l[1]),z=l[2]+f*(r[2]-l[2]);
    return [side*(x+Math.cos(angle)*(l[3]+f*(r[3]-l[3])+raise)),l[0]+f*(r[0]-l[0]),
      z+Math.sin(angle)*(l[4]+f*(r[4]-l[4])+raise)];
  }
  parts.skin(18,9,(u,v)=>profile(u*2*pi,v),0x1b2025);
  const cuff=(start,end,col)=>parts.skin(18,2,(u,v)=>profile(u*pi*2,start+(end-start)*v,.0016),col);
  cuff(.005,.122,0x982c1d);cuff(.136,.162,trim);cuff(.174,.21,0x30363d);
  // Tapered suede reinforcement, piping and short stitches on the back.
  const panel=(u,v,h)=>profile(pi*.5+(u-.5)*(1.74-.72*v),.243+v*.435,h);
  parts.skin(9,9,(u,v)=>panel(u,v,.0012),0x3e474b);
  for(let j=0;j<2;j++){
    parts.skin(1,8,(u,v)=>panel(j+(j?-1:1)*u*.041,v,.0019),0x9b9e90);
    parts.skin(5,1,(u,v)=>panel(.15+.69*u,.23+.11*j+.144*u+.052*v,.0023),j?trim:0xbc3926);
  }
  for(let i=0;i<4;i++){
    const angle=.012+i*.117;
    const tangentX=Math.cos(angle),tangentY=Math.sin(angle);
    const grip=(u,v)=>{
      const a=.315*pi+u*1.535*pi;
      const tube=.00885*(i===0?.93:1)*(.4+.6*Math.min(1,(1-u)*8));
      const cross=.0205+tube*Math.cos(v*2*pi),offset=tube*Math.sin(v*2*pi);
      const radius=.157+cross*Math.cos(a);
      return [side*(radius*tangentX-offset*tangentY),radius*tangentY+offset*tangentX,cross*Math.sin(a)];
    };
    parts.skin(12,7,grip,i%2?0x262e34:0x222a30);
  }
  // The opposing thumb presses on the inner edge above the horizontal spoke.
  const thumb=[[.173,.014,.041,.018],[.158,.022,.04,.018],
    [.14,.03,.034,.015],[.13,.042,.023,.013],[.131,.053,.009,.01],[.134,.055,.004,.001]];
  parts.skin(12,5,(u,v)=>{
    const [x,y,z,r]=thumb[Math.round(v*5)],a=2*pi*u;
    return [side*(x+Math.cos(a)*r*.68),y+Math.cos(a)*r*.68,z+Math.sin(a)*r];
  },0x252a2f);
}
// Thin highlights from the skyline. Reflections use the same camera-space
// normal as the environment BRDF so they follow the car through each bend.
function lacquer(mat){
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float treeLine=.046+.038*sin(14.*ray.x)+.019*sin(32.*ray.z+11.*ray.x);
      float skyBand=smoothstep(treeLine,treeLine+.08,ray.y);
      float rimLight=pow(max(0.,1.-abs(dot(normal,normalize(vViewPosition)))),3.);
      outgoingLight*=.86+skyBand*.17;
      outgoingLight+=vec3(.72,.89,1.)*(.024+.24*rimLight)*skyBand;
      outgoingLight+=vec3(.99,.94,.78)*(.13+.14*rimLight)*(1.-smoothstep(0.,.063,abs(ray.y-treeLine-.09)));
      #include <opaque_fragment>`);
  };
  return mat;
}
export function vehicle(car,scene,rival=false){
  const root=new T.Group(),exterior=new T.Group(),hull=new T.Group(),cockpit=new T.Group();
  root.name='黄旗尖·'+car.id;hull.name='车身';cockpit.name='驾驶舱';
  scene.add(root);root.add(exterior,cockpit);exterior.add(hull);
  const orange=0xfca841,base=car.base,w=car.width*.5,L=car.length*.5,wb=car.wheelbase*.5;
  const f=car.round,H=car.height,rx=car.id==='FD3S',evo=car.id==='CE9A',gt=car.id==='BNR32',
    hatch=car.id==='AE86',open=car.id==='AP1';
  const paintColor=new T.Color(car.hue);
  const shell=new Batch(),glass=new Batch(),parts=new Batch(),trim=new Batch(),lamps=new Batch(),brakes=new Batch();
  const pearly=lacquer(new T.MeshPhysicalMaterial({side:T.DoubleSide,vertexColors:true,roughness:.188,metalness:.32,
    clearcoat:1,clearcoatRoughness:.105,envMapIntensity:1.64}));
  const matte=paint({roughness:.56,metalness:.22});
  const gloss=paint({roughness:.21,metalness:.79,envMapIntensity:1.2});
  const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const wheelR=hatch?.293:.321;
  // Cross sections wrap the shoulders, real wheel cut-outs and a tapered nose.
  const body=(z)=>{
    const nose=clamp((-z-L*.59)/(L*.41),0,1),tail=clamp((z-L*.72)/(L*.28),0,1);
    const arch=Math.abs(Math.abs(z)-wb),flare=Math.exp(-arch*arch/.165);
    const end=Math.max(nose,tail);
    const side=w*(.96+flare*.038-(.042+.073*f)*nose*nose-(.049+.043*f)*tail*tail-.035*end**12);
    const top=base-(.105+.082*f)*nose*nose+.028*tail+.026*flare-.022*end**12;
    const bottom=arch<wheelR+.045?wheelR+.014+Math.sqrt(Math.max(0,(wheelR+.045)**2-arch**2)):.142;
    return {z,side,top,bottom,flare};
  };
  const zs=Array.from({length:45},(_,i)=>-L+2*L*i/44);
  for(const s of [-1,1])for(let i=0;i<=24;i++)zs.push(s*wb+Math.cos(pi*i/24)*(wheelR+.045));
  zs.sort((a,b)=>a-b);
  const profiles=zs.map(z=>body(z));
  const sidePoint=(b,u,s,raise=0)=>[
    s*(b.side*(.974+.03*Math.sin(u*pi*.96)-.032*u**12)+raise),
    b.bottom+(b.top-b.bottom-.026)*u,b.z];
  const cap=(b,u,lift=0)=>[u*b.side*.945,b.top+.046-.044*u*u-.028*u**10+
    f*b.flare*.032*Math.exp(-((Math.abs(u)-.79)**2)*120)+lift,b.z];
  const last=profiles.length-1,at=u=>profiles[Math.round(u*last)];
  shell.skin(last,28,(u,v)=>cap(at(u),2*v-1),paintColor);
  for(const s of [-1,1]){
    shell.skin(last,14,(u,v)=>sidePoint(at(u),v,s),paintColor);
    parts.skin(last,1,(u,v)=>{
      const a=sidePoint(at(u),0,s);a[0]*=1-.27*v;return a;
    },black);
    for(const axle of [-1,1]){
      const lip=(u,v,inner)=>{
        const a=u*pi,rad=wheelR+.045+v*.028,z=axle*wb+Math.cos(a)*rad;
        return [s*(body(z).side*(.978+.028*v)+.012-(inner?v*.135:0)),wheelR+.014+Math.sin(a)*rad,z];
      };
      shell.skin(32,3,(u,v)=>lip(u,v,false),paintColor);
      parts.skin(32,1,(u,v)=>lip(u,v,true),black);
    }
    const crease=paintColor.clone().multiplyScalar(.24);
    for(const z of [evo?-.793:-.808,evo?.256:.674,...(evo?[.941]:[])]){
      parts.skin(12,1,(u,v)=>sidePoint(body(z-.041*Math.sin(pi*u)+.009*v),.078+u*.878,s,.0016),crease);
    }
    const slot=(u,v)=>cap(body(-L+.075+(car.screen+L-.119)*u),s*(.71+.036*u+.011*v),.0024);
    parts.skin(17,1,slot,crease);
    for(const z of [-L+.079,car.screen-.048])
      parts.skin(14,1,(u,v)=>cap(body(z+.009*v),s*.753*u,.0028),crease);
    const b=body(s*L),r=b.side;
    shell.skin(28,6,(u,v)=>{
      const [x,y,z]=cap(b,u*2-1);
      return [x,.197+(y-.197)*v,z+s*.011*Math.sin(pi*v)];
    },paintColor);
    shell.round(paintColor,0,.355,s*(L-.092),r*2.075,.389,.211,.071);
    parts.round(black,0,.171,s*(L-.094),r*2.091,.065,.241,.028);
    parts.round(black,0,.441,s*(L-.127),r*2.098,.036,.294,.017);
    const x=s*w;
    parts.box(black,x*.937,.143,0,.09,.069,car.wheelbase-.63);
    shell.box(paintColor,x*.939,.191,0,.08,.06,car.wheelbase-.66);
    trim.box(car.trim,x*.97,.257,-.12,.009,.035,1.17);
    for(let j=0;j<3;j++)trim.beam(car.trim,[x*.977,.243,.51+j*.085],[x*.977,.317,.56+j*.085],.012,.026);
    parts.round(black,x*.968,base-.146,evo?.118:.442,.028,.033,.155,.012);
    if(evo)parts.round(black,x*.977,base-.121,.803,.028,.031,.145,.013);
    parts.beam(black,[x*.846,base+.075,-.695],[x*1.096,base+.117,-.631],.033);
    shell.oval(paintColor,x*1.085,base+.135,-.643,.222,.129,.156,-s*.21);
    parts.round(black,x*1.094,base+.131,-.599,.202,.116,.053,.026,-s*.21);
    trim.round(chrome,x*1.096,base+.132,-.576,.186,.097,.016,.008,-s*.21);
  }
  parts.round(black,0,.324,-L-.024,evo?.98:.952,.167,.026,.013);
  for(let i=-7;i<=7;i++)parts.box(coal,i*.056,.322,-L-.041,.005,.157,.007);
  for(let i=0;i<5;i++)parts.box(0x3d4042,0,.263+i*.031,-L-.043,.926,.006,.007);
  if(hatch||gt)parts.round(black,0,.563,-L-.018,.852,.093,.041,.02);
  if(evo)parts.box(black,0,.61,-L-.018,.55,.15,.026);
  if(rx||evo)for(const s of [-1,1]){
    const pt=(x,z,y)=>[s*x,body(z).top+y,z];
    parts.quad(pt(.16,-1.68,.054),pt(.48,-1.61,.057),pt(.48,-1.294,.054),pt(.14,-1.29,.055),black);
    for(let i=0;i<4;i++)parts.beam(coal,pt(.16,-1.62+i*.077,.058),pt(.48,-1.59+i*.07,.059),.032,.014);
  }
  for(const s of [-1,1]){
    const edge=body(-L).side;
    if(hatch||rx){
      const z=-L+.26;
      const h=body(z).top;
      const x=s*.496;
      parts.round(black,x,h+.059,z,.334,.182,.261,.032);
      trim.round(chrome,x,h+.067,z-.121,.293,.139,.053,.026);
      lamps.round(0xffedbc,x,h+.067,z-.148,.267,.101,.018,.008);
      for(let j=-6;j<=6;j++)lamps.box(0xe2d9b6,x+j*.019,h+.067,z-.159,.003,.096,.004);
      lamps.round(0xfffdf7,x,h+.068,z-.162,.183,.032,.008,.004);
      shell.skin(10,9,(u,v)=>[x+(u-.5)*(.362-.025*v),h+.162-.067*v-.013*(2*u-1)**2,z-.164+.407*v],paintColor);
      for(const edge of [-1,1]){
        const xx=x+edge*.169;
        parts.quad([xx,h+.123,z-.114],[xx,h+.108,z+.103],[xx,h+.048,z+.227],[xx,h-.044,z-.116],black);
      }
    }else{
      const t=body(-L).top;
      parts.round(black,s*edge*.657,t-.056,-L-.019,.452,.15,.036,.017);
      lamps.round(0xfff5dc,s*edge*.66,t-.051,-L-.039,.388,.099,.019,.009);
      for(const j of [-1,1])trim.oval(chrome,s*edge*.66+j*.081,t-.052,-L-.051,.098,.093,.021);
    }
    lamps.round(orange,s*edge*.871,.456,-L-.027,.119,.05,.034,.015);
    parts.round(black,s*edge*.87,.329,-L-.021,.176,.122,.021,.01);
    if(evo)lamps.oval(0xffe7a4,s*edge*.87,.332,-L-.037,.119,.109,.022);
  }

  // Glasshouse and independent A/B/C pillars. AP1 has open seats, roll hoops
  // and only a windscreen. The sedan has a second pair of doors.
  const low=base+.026,high=H-.047;
  const a=[w*.866,low,car.screen],b=[w*.696,high,car.top],
    c=[w*.688,high,car.roof],d=[w*.837,low,car.back];
  const mirror=([x,y,z],s=-1)=>[s*x,y,z];
  const blend=(p,q,t)=>p.map((v,i)=>v+(q[i]-v)*t);
  function screen(bottom,top,s,shade){
    function wind(u,v){
      const [x,y,z]=blend(bottom,top,v);
      const arch=(1-u*u);
      return [u*x,y+.018*arch,z+s*arch*(.056+f*.059-.029*v)];
    }
    glass.skin(16,7,(u,v)=>wind(u*2-1,v),shade);
    if(s>0&&!rival)for(let j=1;j<9;j++){
      parts.skin(16,1,(u,v)=>{
        const [x,y,z]=wind((2*u-1)*.94,j*.108+v*.0045);
        return [x,y+.003,z+.003];
      },0x413931);
    }
    for(const upper of [0,1])parts.skin(16,1,(u,v)=>{
      const [x,y,z]=wind(2*u-1,upper);return [x,y+.029*(v-.5),z+s*.012];
    },black);
  }
  screen(a,b,-1,0x223847);
  if(open)parts.beam(black,mirror(b),b,.047);
  if(!open){
    shell.skin(16,12,(u,v)=>{
      const [x,y,z]=blend(b,c,v),t=2*u-1;
      return [x*t,y+(.024+.02*Math.sin(v*pi))*(1-t*t),z+(1-t*t)*(2*v-1)*(.036+.063*f)];
    },paintColor);
    screen(d,c,1,0x162c39);
  }
  for(const s of [-1,1]){
    const [A,B,C,D]=[a,b,c,d].map(p=>mirror(p,s));
    shell.beam(paintColor,A,B,.055,.05);
    if(!open){
      glass.skin(15,7,(u,v)=>{
        const [x,y,z]=blend(blend(A,D,u),blend(B,C,u),v);
        return [x+s*.022*Math.sin(pi*v)*Math.sin(pi*u),y,z];
      },0x122432);
      parts.beam(black,A,D,.047);
      shell.beam(paintColor,C,D,.144,.08);
      shell.beam(paintColor,B,C,.092,.082);
      parts.beam(black,[s*w*.87,low,.26],[s*w*.698,high,.32],evo?.067:.084,.089);
      if(evo)parts.beam(black,[s*w*.96,.227,.29],[s*w*.954,low,.26],.01);
    }else{
      parts.round(0x762b20,s*.384,base+.115,.56,.325,.364,.148,.071);
      parts.round(0x762b20,s*.38,base+.264,.56,.235,.176,.207,.067);
      for(let i=0;i<12;i++){
        const head=j=>[s*.38+.153*Math.cos(j*pi/12),base+.273+.143*Math.sin(j*pi/12),.69];
        trim.beam(chrome,head(i),head(i+1),.035);
      }
    }
  }
  if(open)parts.box(black,0,base+.06,.17,1.45,.034,1.615);

  const rear=body(L);
  parts.round(black,0,.36,L+.019,.46,.199,.026,.012);
  if(rx||gt||hatch)parts.round(black,0,rear.top-.117,L+.013,rear.side*1.93,.22,.052,.025);
  for(const side of [-1,1]){
    if(gt||rx||open){
      for(let j=0;j<2;j++){
        const x=side*(rear.side-.142-j*.197),y=rear.top-.117,z=L+.046;
        const radius=(gt?.09:.076)*(j===1&&!gt?.77:1);
        for(let k=0;k<18;k++){
          const ring=(i,r)=>[x+Math.cos(i*pi/9)*r,y+Math.sin(i*pi/9)*r,z];
          brakes.quad(ring(k,radius),ring(k+1,radius),ring(k+1,radius*.53),ring(k,radius*.53),0xff342b);
          parts.quad([x,y,z],ring(k,radius*.53),ring(k+1,radius*.53),[x,y,z],0x77130f);
        }
      }
    }else{
      parts.box(0x521419,side*rear.side*.648,rear.top-.107,L+.045,.412,.13,.019);
      for(let i=0;i<8;i++)for(const row of [-1,1])
        brakes.box(row>0?0xff3c2a:0xe61f19,side*(rear.side*.648-.18+i*.038),rear.top-.107+row*.03,L+.057,.033,.047,.009);
      lamps.box(orange,side*rear.side*.842,rear.top-.109,L+.059,.088,.113,.018);
    }
    lamps.box(0xf0e7d4,side*.247,rear.top-.135,L+.044,.065,.04,.012);
    const span=car.lip;
    if(span>.06)shell.beam(paintColor,[side*.59,rear.top-.012,L-.26],[side*.59,rear.top+span,L-.091],rx?.072:.054,.161);
    if(side<0||open||rx)for(let i=0;i<28;i++){
      const ring=(j,r,z)=>[side*.554+Math.cos(j*pi/14)*r,.211+Math.sin(j*pi/14)*r,L+z];
      trim.quad(ring(i,.064,.109),ring(i+1,.064,.109),ring(i+1,.063,-.062),ring(i,.063,-.062),0x888a96);
      trim.quad(ring(i,.064,.109),ring(i+1,.064,.109),ring(i+1,.055,.105),ring(i,.055,.105),chrome);
      parts.quad(ring(i,.055,.105),ring(i+1,.055,.105),ring(i+1,.05,.045),ring(i,.05,.045),0x29272c);
      parts.quad(ring(i,.05,.045),ring(i+1,.05,.045),ring(i,0,.045),ring(i,0,.045),0x07080a);
    }
  }
  shell.round(paintColor,0,rear.top+car.lip,L-.095,w*1.88,.047,.197,.023);
  parts.round(black,0,rear.top+car.lip+.018,L-.004,w*1.89,.038,.028,.013);
  for(let j=-8;j<=8;j++)brakes.box(0xff4539,j*.02,rear.top+car.lip+.024,L+.014,.017,.019,.014);
  const bonnet=livery(car,shell,parts,body,cap,sidePoint);
  const plate=canvasMap(256,88,(ctx)=>{
    ctx.fillStyle='#eee7cf';ctx.fillRect(0,0,256,88);ctx.fillStyle='#254440';
    ctx.textAlign='center';ctx.font='bold 46px sans-serif';ctx.fillText('闽 · '+car.id,128,62);
  });
  const license=new T.Mesh(new T.PlaneGeometry(.419,.151),new T.MeshBasicMaterial({map:plate}));
  license.position.set(0,.36,L+.033);hull.add(license);
  const coat=shell.add(hull,pearly,'钣金');coat.castShadow=true;coat.receiveShadow=true;
  parts.add(hull,matte,'覆盖件');
  trim.add(hull,gloss,'饰条');glass.add(hull,lacquer(paint({metalness:.33,roughness:.106,envMapIntensity:1.68})),'玻璃');
  lamps.add(hull,lit,'车灯');
  const tailMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  brakes.add(hull,tailMat,'刹车灯');

  // Alloy wheels with fixed axle pivots and separate rotating rims.
  const wheels=[];
  for(const side of [-1,1])for(const axle of [-1,1]){
    const wheel=new T.Group(),spin=new T.Group(),rim=new Batch();
    wheel.position.set(side*(w-.101),wheelR+.008,axle*wb);
    wheel.add(spin);exterior.add(wheel);wheels.push({wheel,spin,axle});
    const tire=new Batch();
    const pos=(rad,a,x)=>[side*x,rad*Math.cos(a),rad*Math.sin(a)];
    const profile=[[.18,-.112],[wheelR-.041,-.111],[wheelR-.014,-.102],[wheelR,-.076],
      [wheelR,-.046],[wheelR-.006,-.041],[wheelR,-.036],[wheelR,-.006],[wheelR-.007,0],
      [wheelR,.006],[wheelR,.036],[wheelR-.007,.041],[wheelR,.046],[wheelR,.075],
      [wheelR-.014,.101],[wheelR-.034,.112],[wheelR-.046,.114],[wheelR-.051,.115],
      [wheelR-.055,.113],[.209,.112],[.178,.105]];
    tire.skin(rival?32:56,profile.length-1,(u,v)=>{
      const [radius,width]=profile[Math.round(v*(profile.length-1))];
      return pos(radius,2*pi*u,width);
    },0x242528);
    if(!rival)for(let i=0;i<38;i++){
      const a=i*2*pi/38;
      for(const d of [-1,1])tire.quad(pos(wheelR+.001,a,d*.077),pos(wheelR+.001,a+.021,d*.077),
        pos(wheelR+.001,a+.095,d*.009),pos(wheelR+.001,a+.078,d*.009),0x080908);
    }
    if(!rival)tire.add(spin,matte,'轮胎');
    for(let i=0;i<36;i++){
      const a=i*pi/18,b=(i+1)*pi/18;
      rim.quad(pos(.21,a,.114),pos(.21,b,.114),pos(.185,b,.117),pos(.185,a,.117),chrome);
      rim.quad(pos(.186,a,.104),pos(.186,b,.104),pos(0,b,.104),pos(0,a,.104),0x31373b);
      rim.quad(pos(.162,a,.108),pos(.162,b,.108),pos(.067,b,.108),pos(.067,a,.108),0x797f7f);
      rim.quad(pos(.184,a,.119),pos(.184,b,.119),pos(.175,b,.108),pos(.175,a,.108),coal);
      if(i%2===0)rim.quad(pos(.156,a,.109),pos(.156,a+.047,.109),pos(.148,a+.047,.109),pos(.148,a,.109),black);
      rim.quad(pos(.058,a,.125),pos(.058,b,.125),pos(0,b,.125),pos(0,a,.125),0x393f45);
    }
    for(let i=0;i<5;i++)rim.oval(chrome,...pos(.036,i*2*pi/5,.128),.016,.013,.013,0,7,4);
    rim.oval(car.trim,...pos(0,0,.134),.011,.043,.043,0,8,6);
    if(!rival){
      const fixed=new Batch();
      fixed.round(0xd6341f,...pos(.126,pi*.5,.111),.01,.133,.046,.005);
      fixed.box(0xfcac5d,...pos(.126,pi*.5,.117),.002,.074,.007);
      fixed.add(wheel,matte,'固定卡钳');
    }
    for(let i=0;i<car.spokes;i++){
      const a=i*2*pi/car.spokes;
      rim.beam(hatch?0xb79961:evo?0xeeeeea:chrome,pos(.048,a,.124),pos(.201,a+.054,.121),.033,.028);
      rim.beam(black,pos(.064,a,.127),pos(.164,a+.049,.127),.006,.009);
    }
    if(rival){
      const offset=tire.pos.length/3;
      for(const i of rim.indices)tire.indices.push(i+offset);
      tire.pos.push(...rim.pos);tire.coords.push(...rim.coords);tire.colors.push(...rim.colors);
      tire.add(spin,matte,'轮组');
    }else rim.add(spin,gloss,'轮毂');
  }
  const driver=new T.Group();hull.add(driver);
  const head=new T.Mesh(new T.SphereGeometry(.144,18,15),new T.MeshStandardMaterial({color:car.trim,roughness:.26}));
  head.scale.set(.94,1.12,1.16);head.position.set(.354,eyeHeight(car)+.029,.308);
  driver.add(head);
  const visor=new Batch();visor.box(black,.354,eyeHeight(car)+.047,.185,.239,.076,.104);
  visor.box(coal,.354,base+.09,.318,.336,.219,.31);visor.add(driver,matte);

  function animateBody(run){
    const steeringAngle=run.steer*(.43/(1+.0031*run.speed*run.speed))-run.slip*.79;
    // Tyres remain on the road as the sprung body rolls and pitches.
    hull.rotation.z=clamp(run.turn*run.speed*.003,-.044,.044);
    hull.rotation.x=clamp(run.accel*.00154,-.021,.014);
    tailMat.color.setScalar(run.brake>.14||run.hand?2.4:.53);
    for(const {wheel,axle,spin} of wheels){
      if(axle<0)wheel.rotation.y=-steeringAngle;
      if(axle<0||!run.hand)spin.rotation.x=-run.tread/wheelR;
    }
    return steeringAngle;
  }
  if(rival){
    exterior.traverse(o=>o.layers.enable(8));
    return {root,update:animateBody,dispose(){plate.dispose();removeMeshes(root,true)}};
  }

  // A separate dashboard keeps the bonnet, pillars and wheel visible without
  // clipping into the exterior driver model or putting a glass plane over the eye.
  const seat=new T.Vector3(.354,eyeHeight(car),.255);
  const dash=new Batch(),hood=new Batch(),steering=new Batch(),mirrors=[];
  const dashH=seat.y-.235;
  dash.round(black,0,dashH-.144,-.498,car.width+.13,.267,.537,.088);
  dash.round(coal,0,dashH-.159,-.261,car.width+.1,.08,.099,.032);
  dash.round(0x121619,seat.x,dashH-.022,-.402,.478,.219,.23,.087);
  dash.oval(0x23292d,seat.x,dashH+.034,-.422,.434,.177,.264);
  dash.round(black,seat.x,dashH+.011,-.307,.391,.167,.095,.041);
  dash.round(black,-.246,dashH-.041,-.27,.43,.112,.116,.038);
  for(let i=0;i<7;i++)dash.box(0x484d50,-.246,dashH-.088+i*.013,-.208,.397,.005,.019);
  dash.round(0x8f2b23,-.246,dashH-.041,-.204,.054,.065,.017,.008);
  dash.round(0x55595a,0,dashH-.112,-.205,1.48,.009,.013,.004);
  for(const side of [-1,1]){
    const bottom=[side*.811,dashH-.092,-.561],top=[side*.621,seat.y+.279,-.088];
    dash.beam(coal,bottom,top,.078,.059);
    dash.beam(0x090e12,[side*.78,dashH-.092,-.561],[side*.59,seat.y+.279,-.088],.012,.021);
    dash.round(0x191c20,side*.773,dashH-.136,-.05,.151,.263,1.21,.045);
    dash.round(coal,side*.735,dashH-.087,-.112,.119,.061,.637,.029);
    const optics=mirrorOptics(side,seat);
    const lens=new T.Mesh(mirrorShell(dash,hood,side,paintColor,optics),mirrorGlass(optics,seat));
    lens.name=side>0?'右侧曲面后视镜':'左侧曲面后视镜';
    cockpit.add(lens);mirrors.push({optics,lens,side});
    hood.skin(12,8,(u,v)=>cap(body(-L+u*(L-.684)),v*side,.014),paintColor);
    dash.skin(12,1,(u,v)=>cap(body(-L+u*(L-.684)),side*(.72+.01*v),.018),black);
  }
  bonnet(hood,true);
  dash.add(cockpit,matte,'仪表台');hood.add(cockpit,pearly,'车头');
  // The rear-facing lenses see the painted exterior but never the dashboard.
  hull.children.slice(0,4).forEach(mesh=>mesh.layers.enable(8));
  const helm=new T.Group();
  helm.position.set(seat.x,seat.y-.262,-.209);cockpit.add(helm);
  const leather=canvasMap(1024,96,(ctx,w,h)=>{
    ctx.fillStyle='#24282b';ctx.fillRect(0,0,w,h);
    for(let row=0;row<12;row++)for(let x=(row%2)*4;x<w;x+=8){
      ctx.fillStyle='#434750';ctx.fillRect(x,row*8+2,3,2);
      ctx.fillStyle='#0b1013';ctx.fillRect(x,row*8,3,3);
    }
    // The centre tape is flush with the leather and rotates with the wheel.
    ctx.fillStyle='#111518';ctx.fillRect(242,0,28,h);
    ctx.fillStyle='#'+car.trim.toString(16).padStart(6,'0');ctx.fillRect(246,0,20,h);
  });
  const wheel=new T.Mesh(new T.TorusGeometry(.157,.017,14,64),new T.MeshStandardMaterial({map:leather,roughness:.62}));
  helm.add(wheel);
  steering.round(0x30363a,0,0,0,.137,.088,.051,.025);
  steering.oval(black,0,0,.029,.107,.078,.043);
  steering.oval(0x777f80,0,0,.047,.041,.041,.009);
  steering.oval(car.trim,0,0,.052,.032,.032,.006);
  steering.beam(coal,[0,-.025,0],[0,-.152,0],.032);
  steering.round(coal,0,.011,0,.307,.036,.033,.012);
  steering.quad([-.012,-.005,.056],[-.003,.007,.056],[.005,-.005,.056],[-.003,-.001,.056],black);
  steering.quad([.001,-.001,.056],[.006,.004,.056],[.012,-.005,.056],[.005,-.003,.056],black);
  const arms=[],up=new T.Vector3(0,1,0),hand=new T.Vector3(),axis=new T.Vector3();
  for(const sign of [-1,1]){
    steering.round(0x83847f,sign*.097,.011,.016,.081,.022,.006,.003);
    for(let i=0;i<3;i++)steering.oval(black,sign*(.075+i*.019),.011,.02,.011,.011,.005,0,8,4);
    glove(steering,sign,car.trim);
    const sleeve=new T.Mesh(new T.CylinderGeometry(.037,.063,1,12),new T.MeshStandardMaterial({color:0x973d23}));
    cockpit.add(sleeve);
    arms.push({sign,sleeve,elbow:new T.Vector3(seat.x+sign*.24,seat.y-.45,.048)});
  }
  for(let i=0;i<58;i++){
    const angle=i*2*pi/58;
    steering.oval(0x743327,.145*Math.cos(angle),.145*Math.sin(angle),.012,.003,.004,.002,0,5,4);
  }
  steering.add(helm,matte,'方向盘与手套');
  const rpmMax=1000*(1+Math.floor(car.redline/1000));
  const dial=canvasMap(768,288,ctx=>{
    ctx.fillStyle='#101619';ctx.fillRect(0,0,768,288);
    for(const left of [true,false]){
      const x=left?169:599,y=149;
      const ticks=left?rpmMax/200:40;
      const angle=i=>pi*(.76+1.48*i/ticks);
      const g=ctx.createRadialGradient(x,y,14,x,y,136);
      g.addColorStop(0,'#354047');g.addColorStop(.71,'#152329');g.addColorStop(1,'#111619');
      ctx.beginPath();ctx.arc(x,y,135,0,2*pi);ctx.fillStyle=g;ctx.fill();
      ctx.strokeStyle='#98a6a7';ctx.lineWidth=4;ctx.stroke();
      ctx.textAlign='center';
      if(left){
        ctx.strokeStyle='#df492f';ctx.lineWidth=6;
        ctx.beginPath();ctx.arc(x,y,128,angle(car.redline/200),angle(ticks));ctx.stroke();
      }
      for(let i=0;i<=ticks;i++){
        const a=angle(i);
        ctx.strokeStyle=left&&i*200>=car.redline?'#ff673d':'#e1e8d9';ctx.lineWidth=i%5===0?5:2;
        ctx.beginPath();ctx.moveTo(x+124*Math.cos(a),y+124*Math.sin(a));
        ctx.lineTo(x+(i%5?113:101)*Math.cos(a),y+(i%5?113:101)*Math.sin(a));ctx.stroke();
        if(i%5===0){
          ctx.fillStyle=ctx.strokeStyle;ctx.font='bold 23px Arial';
          ctx.fillText(left?i/5:i*5,x+81*Math.cos(a),y+81*Math.sin(a)+7);
        }
      }
      ctx.font='bold 20px Arial';ctx.fillStyle='#d7dcc8';ctx.fillText(left?'×1000':'km/h',x,y+66);
    }
    ctx.fillStyle=car.hue;ctx.font='bold italic 39px Arial';ctx.fillText(car.id,384,129);
    ctx.fillStyle='#b9d9d1';ctx.font='bold 24px Arial';ctx.fillText('SPORT',384,167);
  });
  const display=new T.Mesh(new T.PlaneGeometry(.352,.132),new T.MeshBasicMaterial({map:dial}));
  display.position.set(seat.x,dashH+.013,-.249);cockpit.add(display);
  const shift=new Batch();
  for(let i=0;i<12;i++)shift.box(i<6?0x52f8a4:i<9?0xffbd2f:0xff3526,
    seat.x+(i-5.5)*.011,dashH+.089,-.255,.009,.006,.006);
  const leds=shift.add(cockpit,lit,'换挡指示灯');
  const needles=[-1,1].map(sign=>{
    const g=new T.BoxGeometry(.053,.0029,.001);g.translate(.024,0,0);
    const needle=new T.Mesh(g,new T.MeshBasicMaterial({color:0xff633d}));
    needle.position.set(seat.x+sign*.0985,dashH+.011,-.245);cockpit.add(needle);
    return needle;
  });
  for(const assembly of [hull,cockpit]){
    let part=0;
    assembly.traverse(o=>{
      if(!o.geometry)return;
      o.geometry.name=o.name=root.name+'·'+assembly.name+'·'+(o.name||o.geometry.type)+'·'+(++part);
    });
  }
  function update(run,fp){
    const steeringAngle=animateBody(run);
    exterior.visible=!fp;cockpit.visible=fp;helm.rotation.z=clamp(-steeringAngle*2.69,-1.05,1.05);
    if(fp){
      const count=Math.round(clamp((run.rpm/run.car.redline-.35)/.6,0,1)*12);
      leds.geometry.setDrawRange(0,count*36);
      needles[0].rotation.z=-pi*(.76+1.48*clamp(run.rpm/rpmMax,0,1));
      needles[1].rotation.z=-pi*(.76+1.48*clamp(run.speed*3.6/200,0,1));
      for(const {sign,sleeve,elbow} of arms){
        hand.set(sign*.176,-.024,.047).applyQuaternion(helm.quaternion).add(helm.position);
        axis.subVectors(hand,elbow);
        sleeve.position.lerpVectors(hand,elbow,.5);
        sleeve.scale.y=axis.length();sleeve.quaternion.setFromUnitVectors(up,axis.normalize());
      }
    }
  }
  function dispose(){plate.dispose();dial.dispose();leather.dispose();removeMeshes(root,true)}
  return {root,seat,hull:exterior,cockpit,mirrors,update,dispose};
}
