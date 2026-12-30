import { Color } from 'three';
import { sides, tau, smoothstep, lerp } from './ride-beast-mesh.js';

const {sin, cos, abs, pow}=Math;
const whisker=0xe3be76, gold=0xe7af55, scarlet=0x813f21, flame=0xc76524;
const jade=0x1f796e, pine=0x0f483e, ivory=0xe9d4af;
const point=t=>.025+.975*(1-smoothstep(t,.11,1));
const lens=t=>.035+.965*pow(sin(Math.PI*t),.54);
const zAxis=[0,0,1];
const blend=(a,b,t)=>new Color(a).lerp(new Color(b),t);
// The cornea sits inside a recessed almond-shaped orbit. Model the upper
// and lower lids separately so that the raised brow shadows the iris.
function eyeSocket(kit,head,s) {
  const {strand,bone,grid,vertex,oval}=kit;
  const eye=bone('Eye',s*.317,2.156,3.416,head);
  strand(head,0x163e38,[[s*.351,2.189,3.301],[s*.328,2.165,3.351],
    [s*.28,2.154,3.414],[s*.215,2.132,3.473]],.059,{n:10,depth:.063});
  function patch(a,b,scale=1,depth=0) {
    const w=.121*scale*a, h=Math.max(0,1-a*a);
    const f=.024*h*(1-b*b)+depth;
    return [s*(.318-.636*w+.775*f),2.156-.031*a+scale*h*(b>0?.039:.046)*b,3.416+.775*w+.636*f];
  }
  grid(22,10,1,(u,t)=>{
    const a=2*u-1,b=2*t-1;
    const p=patch(a,b);
    const offset=a-.087;
    const radius=Math.hypot(2.26*offset,b-.53*a);
    const ray=.077*cos(29*Math.atan2(b-.53*a,2.26*offset)+radius*.85);
    const pupil=Math.hypot(offset*6.6,(b-.53*a)*1.151);
    const color=blend(0xe4a84c,0x844017,smoothstep(radius,.36,1.17));
    color.lerp(new Color(0x321e12),smoothstep(radius,.951,1.208));
    color.lerp(new Color(0x0e1412),1-smoothstep(pupil,.79,1.058));
    vertex(eye,color,...p,u,t,1+ray-.36*smoothstep(t,.65,1));
  },false,s>0);
  oval(eye,0xfff3cb,patch(-.086,.317,1,.004),[.005,.007,.008],1,6,4);
  for(const k of [-1,1]) {
    const edge=[], ridge=[];
    for(let i=0;i<=10;i++) {
      const a=i*.2-1;
      edge.push(patch(a,k,1,.003));
      ridge.push(patch(a,1.27*k,1.172,-.004));
    }
    strand(eye,0x17241f,edge,k>0?.011:.007,{shape:t=>.49+.48*sin(t*Math.PI),steps:10});
    strand(head,k>0?0x114138:0xb99748,ridge,k>0?.031:.017,{shape:lens,n:7,steps:10});
  }
  return eye;
}

export function dragonHead(kit,neck) {
  const {oval,bone,strand,loft}=kit;
  const head=bone('Crown',0,2.032,2.931,neck);
  const jaw=bone('Mandible',0,1.916,3.298,head);
  const beard=bone('Beard',0,1.726,3.791,jaw);
  const barbels=[],locks=[],eyes=[];
  // A crested skull tapering into a broad and slightly upturned snout.
  loft(head,jade,[
    [0,2.032,2.676,.129,.156],[0,2.064,2.854,.329,.318],[0,2.102,3.018,.399,.395],
    [0,2.094,3.198,.434,.382],[0,2.058,3.35,.389,.313],[0,2.029,3.465,.281,.226],
    [0,2.004,3.588,.233,.166],[0,2.004,3.687,.223,.153],[0,2.029,3.826,.241,.151],
    [0,2.061,3.931,.264,.182],[0,2.078,4.013,.222,.137],[0,2.068,4.076,.094,.073],[0,2.06,4.087,.003,.003]
  ],{n:32,axis:zAxis,uvScale:1.8,section(p,t,u,s,f){return .9+.134*f},
    paint(p,t,u,s,f){return f<-.54?0x91c087:t>.72?pine:jade}});
  loft(jaw,0xb99151,[
    [0,1.893,3.123,.209,.104],[0,1.86,3.31,.316,.176],[0,1.788,3.495,.266,.129],
    [0,1.747,3.716,.207,.094],[0,1.766,3.88,.195,.11],[0,1.786,3.955,.153,.104],[0,1.806,4.006,.073,.061],
    [0,1.821,4.021,.002,.002]
  ],{n:22,axis:zAxis,mat:1,paint(p,t,u,s,f){
    return blend(0x3e6347,0xcfb577,.61-.38*f+.07*cos(13*t));
  }});
  oval(jaw,0x381414,[0,1.837,3.615],[.191,.049,.322],1,17,8);
  oval(jaw,0x993f39,[0,1.845,3.751],[.137,.032,.187],1);
  oval(head,0x561d1e,[0,1.885,3.778],[.211,.046,.243],1);
  oval(head,0xa4381d,[0,2.388,3.359],[.099,.126,.084],2);
  oval(head,0xffd373,[0,2.409,3.419],[.044,.056,.035],2);
  for(const s of sides) {
    // Curved deer antlers with two tines, chased root bands, fine grain.
    const main=[[s*.249,2.292,3.048],[s*.328,2.531,2.902],[s*.412,2.716,2.68],
      [s*.456,2.786,2.406],[s*.536,2.834,2.178],[s*.591,3.027,2.023]];
    const tines=[
      [[s*.357,2.601,2.823],[s*.386,2.788,2.866],[s*.376,2.946,2.858],[s*.444,3.106,2.782]],
      [[s*.445,2.78,2.46],[s*.62,2.811,2.368],[s*.689,2.973,2.306],[s*.739,3.014,2.206]]
    ];
    for(const [i,path] of [main,...tines].entries()) {
      const r=i?.057:.092;
      strand(head,i?0xffdf98:0xe7ad56,path,r,{n:12,mat:2,steps:i?7:14,
        shape:t=>(1-.33*t)*(.05+.95*(1-smoothstep(t,.55,1)))*(1+.062*cos(t*34)),
        paint:(p,t,u)=>blend(0x8e4c1e,0xf2d79f,.128+.732*t+.074*sin(u*34)),
        shade:t=>.71+.423*t+.071*sin(t*27)});
      for(let j=0;j<4;j++) {
        const a=tau*j*.25;
        const edge=path.map(([x,y,z],k)=>[x+r*.889*cos(a)*(1-k/(path.length-1)),y+r*.925*sin(a)*(1-k/(path.length-1)),z]);
        strand(head,ivory,edge,.004,{shape:point,n:4,shade:t=>.35+.59*t});
      }
    }
    for(let j=0;j<3;j++)oval(head,j===1?pine:gold,[s*(.269+.015*j),2.383+.044*j,3.001-.031*j],
      [.117-.01*j,.054,.119-.01*j],2,12,7);
    // Ears fan out behind the eyes, kept clear of the antler tips.
    const ear=[[s*.316,2.206,3.048],[s*.517,2.352,2.917],[s*.641,2.398,2.742],[s*.671,2.471,2.625]];
    strand(head,pine,ear,.115,{depth:.054,shape:point,n:9});
    strand(head,0xa6dbb8,ear.map(([x,y,z])=>[x+s*.028,y+.036,z]),.064,{depth:.034,shape:point});
    eyes.push(eyeSocket(kit,head,s));
    const brow=[[s*.149,2.171,3.566],[s*.264,2.192,3.479],[s*.366,2.277,3.369],[s*.458,2.331,3.19],
      [s*.587,2.442,3.049]];
    strand(head,0x295638,brow,.064,{shape:point,n:8,shade:t=>.779+.2*t});
    for(let j=0;j<5;j++) {
      const layer=brow.map(([x,y,z],k)=>[x+s*(.024+.026*sin(j*1.77+k)),y+.022+.014*j+k*.016*j,z-.021*j]);
      strand(head,j%2?gold:flame,layer,.017,{shape:point,n:6,shade:t=>.61+.41*t});
    }
    // The cheekbone closes the rear of the jaw instead of leaving a
    // bright empty gap behind the tongue in profile.
    oval(head,0x286248,[s*.249,1.966,3.288],[.157,.194,.214],0,16,10);
    strand(head,0xcaa761,[[s*.183,2.097,3.546],[s*.311,2.042,3.43],[s*.383,2.05,3.362],[s*.448,2.109,3.168]],
      .025,{shape:t=>.44+.56*sin(Math.PI*t)});
    for(let j=0;j<4;j++){
      const row=[[s*.208,2.087-.026*j,3.538-.029*j],[s*.321,2.015-.026*j,3.43-.024*j],
        [s*.418,2.014-.017*j,3.325-.025*j],[s*.475,2.087-.025*j,3.158-.033*j]];
      strand(head,j===2?0x577753:0x416d49,row,.014,{shape:lens,n:5});
    }
    // Split nostril, rolled cheek, rows of hooked upper and lower teeth.
    oval(head,0x0a2924,[s*.158,2.151,4.004],[.061,.044,.045],1);
    strand(head,0x66845a,[[s*.076,2.183,4.02],[s*.134,2.197,4.001],[s*.197,2.158,3.994],
      [s*.239,2.076,3.966]],.021,{shape:t=>.37+.63*sin(Math.PI*t)});
    strand(head,0x706241,[[s*.391,2.051,3.287],[s*.351,1.907,3.374],[s*.221,1.891,3.471],
      [s*.159,1.899,3.665],[s*.216,1.956,3.89],[s*.164,1.994,4.017],[0,1.992,4.04]],.029,
      {shade:t=>.64+.409*t,n:8});
    strand(jaw,0x7f4530,[[s*.272,1.891,3.314],[s*.237,1.843,3.486],[s*.183,1.817,3.716],
      [s*.165,1.834,3.916],[0,1.843,4.008]],.018);
    for(let i=0;i<6;i++) {
      const z=3.49+i*.085,w=.177+.021*cos(i*1.16),h=i===4?.183:.07+.032*sin(i);
      const x=s*w,y=1.913+.007*i;
      strand(head,ivory,[[x,y,z],[x*.996,y-.59*h,z-.008],[x*.97,y-h,z-.043]],i===4?.042:.029,
        {shape:point,n:6,shade:t=>.49+.6*t});
      const d=i===2?.118:.073;
      strand(jaw,ivory,[[x*.924,1.827,z-.034],[x*.9,1.827+.68*d,z-.027],[x*.887,1.827+d,z-.048]],.024,
        {shape:point,shade:t=>.49+.6*t});
    }
    // Long, independently hinged trailing barbels. A short coil remains
    // around each upper lip while the ends stream behind in flight.
    const root=bone('Whisker root',s*.236,2.015,3.89,head);
    const end=bone('Whisker tip',s*1.201,1.937,3.283,root);
    barbels.push({root,end,s});
    const curl=[[s*.221,2.011,3.871],[s*.431,2.112,4.126],[s*.713,2.105,4.136],
      [s*1.012,1.968,3.873],[s*1.223,1.92,3.34],[s*1.331,2.003,2.903],
      [s*1.417,2.306,2.689],[s*1.577,2.403,2.475],[s*1.706,2.321,2.201]];
    strand((x,y,z)=>[root,end,smoothstep(abs(x),1.023,1.39)],whisker,curl,.024,
      {shape:t=>.07+.93*(1-t)**.74,steps:35,n:8,
        paint:(p,t,u)=>blend(0x7a3f17,whisker,.29+.7*sin(Math.PI*t*.73))});
    const cheek=bone('Cloud mane',s*.349,2.084,3.132,head);
    locks.push(cheek);
    const bind=(x,y,z)=>[head,cheek,1-smoothstep(z,2.765,3.21)];
    // Locks of different lengths flow around the cheek and split into
    // finer wisps. A darker undercoat shows through near the ear.
    for(let i=0;i<27;i++) {
      const a=(i/26-.5)*2.513, phase=i*2.39+s*.231;
      const d=.749+.189*sin(phase)+.159*cos(i*1.193), p=sin(a), q=cos(a);
      const x=.366+.115*q+.048*sin(phase);
      const path=[[s*(.242+.06*q),2.076+.277*p,3.351+.045*sin(phase)],
        [s*x,2.046+.365*p+.048*sin(phase),3.188+.061*cos(phase)],
        [s*(x+.065),2.032+.463*p+.067*sin(phase+.83),3.083-d*.196],
        [s*(x+.074+.051*cos(phase)),2.093+.522*p+.099*sin(i*.88),3.111-d*.5],
        [s*(x+.147+.053*sin(phase)),2.133+.584*p+.12*sin(.88*i),3.114-d*.791],
        [s*(x+.166*cos(i*.73)),2.25+.489*p+.103*sin(phase)+.119*sin(.88*i),3.118-d]];
      const w=.054+.014*cos(phase);
      const hair=blend(0x9f401a,0xe4a64e,.48+.325*sin(phase));
      strand(bind,hair,path,w,{depth:w*.793,shape:t=>.61*point(t)+.475*lens(t),n:6,steps:12,
        paint:(p,t,u)=>blend(0x5c2815,hair,.162+.746*smoothstep(t,0,.76)+.071*sin(u*29+i)),
        shade:t=>.634+.391*t});
      if(i%2===0)strand(bind,gold,path.map(([x,y,z],k)=>[x+s*w*.819,y+.013*sin(k+i),z-.022*k]),.012,
        {shape:lens,n:4,shade:t=>.28+.64*t});
    }
  }
  for(let i=0;i<14;i++) {
    const a=tau*i/14;
    const x=.147*cos(a),z=3.83+.117*sin(a);
    strand(beard,i%3?0xc98b3c:0xa6642c,[[x,1.733,z],[x*1.25,1.592,z],
      [x*1.145,1.479+.066*cos(i),z-.103],[x*1.31,1.38+.106*cos(i),z-.347],
      [x*1.827,1.31+.126*sin(i),z-.571-.211*cos(i)]],.036,{shape:point,n:6,shade:t=>.413+.8*t});
  }
  return (t,steer,flight,airflow,climb,roar=0)=>{
    head.rotation.set(.046*sin(t*2.39)-.064*flight-.17*climb,.23*steer+.052*sin(1.714*t),.05*steer);
    jaw.rotation.x=.027+.023*sin(t*3.024)+.114*airflow+.085*climb+.39*roar;
    head.rotation.x-=roar*.067;
    beard.rotation.x=.183*airflow+.12*sin(4.36*t);
    for(let i=0;i<2;i++) {
      eyes[i].scale.y=1-.933*pow(Math.max(0,cos(1.435*t+1.837+.014*i)),263);
      const {root,end,s}=barbels[i];
      root.rotation.set(.039*sin(t*3.52+s),-.154*s*airflow,.099*sin(t*2.66+s));
      end.rotation.set(.116*sin(t*3.17+s),.177*sin(t*2.632+s),s*.11*cos(t*3.79+s));
      locks[i].rotation.set(.053*sin(t*4.695+s),s*(.104*airflow+.019*cos(t*5.17)),s*.052*sin(t*4.12+s));
    }
  };
}
