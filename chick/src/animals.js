import * as T from 'three';
import {TAU,vec,randStream,cached,put,group,fabric as f,oval,mesh,tube,batch,box,shade,glow} from './art';
import {makeEar} from './props';
import {clamp} from './physics';

// A coat of tapered threads. Both endpoints are lit by the same scene lights as
// the rounded toy under them. One buffer per coat, independent of the frame rate.
const fibers=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
// Short fibers have the same outward normal on either side.
fibers.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;');
};
function fleece(obj,hex,count=5400,len=.045,seed=35){
 const geo=cached(['hair',hex,count,len,seed].join('/'),()=>{
  const r=randStream(seed),tone=new T.Color(hex);
  const pos=new Float32Array(9*count),normal=new Float32Array(9*count),color=new Float32Array(9*count);
  const tangent=vec(),normal0=vec(),tip=vec(),wind=vec();
  for(let i=0;i<count;i++){
   const y=r()*2-1,angle=r()*TAU,rad=Math.sqrt(1-y*y),x=Math.cos(angle)*rad,z=Math.sin(angle)*rad;
   normal0.set(x,y,z);
   tangent.set(r()-.5,r()-.5,r()-.5).cross(normal0).normalize().multiplyScalar(.007+r()*.006);
   const w=.83+r()*.29;
   wind.set(.37*Math.sin(x*10+y*4)+r()*.58-.29,-.72+.26*r(),.23*Math.sin(z*16)+r()-.5);
   tip.copy(normal0).addScaledVector(wind,len*.79).addScaledVector(normal0,len*(.41+r()*.81));
   const lift=1+.1*r();
   for(let k=0;k<3;k++){
    const j=i*9+k*3;
    if(k===2)tip.toArray(pos,j);
    else {
     const sign=k?1:-1;
     pos[j]=x*.991+sign*tangent.x;
     pos[j+1]=y*.991+sign*tangent.y;
     pos[j+2]=z*.991+sign*tangent.z;
    }
    const wgt=k===2?lift*w:w*.89;
    color[j]=tone.r*wgt;color[j+1]=tone.g*wgt;color[j+2]=tone.b*wgt;
    normal0.toArray(normal,j);
   }
  }
  const g=new T.BufferGeometry();
  for(const [n,a] of [['position',pos],['color',color],['normal',normal]])g.setAttribute(n,new T.BufferAttribute(a,3));
  return g;
 });
 const threads=mesh(obj,geo,fibers,0,0,0,false);
 threads.receiveShadow=false;return threads;
}
function eyes(root,x,y,z,r){
 const e=group(root,x,y,z);
 oval(e,f.eye,0,0,0,r,.127*r/.114,r*.67,24);
 oval(e,f.glint,-r*.27,r*.42,r*.575,r*.315,r*.32,r*.115,13);
 oval(e,f.glint,r*.35,-r*.26,r*.615,r*.105,r*.12,r*.09,10);
 return e;
}
function feathers(root){
 const tuft=group(root,0,.669,.042);
 for(const s of [-1,0,1]){
  const base=group(tuft,s*.046,0,0);
  base.rotation.z=-s*.77-.1;base.rotation.x=-.35;
  const h=s===0?.233:.186;
  const tip=oval(base,f.gold,0,h*.80,0,.103,h,.102);
  tip.rotation.z=s*.14;fleece(tip,'#ffcd45',740,.081);
 }
 return batch(tuft,false);
}
function wing(root,s){
 const g=group(root,s*.755,-.09,.039);
 const w=group(g);w.rotation.z=s*.4;
 const cap=oval(w,f.gold,s*.027,-.11,.008,.185,.285,.205,23);
 cap.rotation.z=.12*s;fleece(cap,'#ffdd59',1400,.067);
 for(let i=0;i<3;i++){
  const x=(.021+i*.022)*s;
  oval(w,f.gold,x,-.277-i*.013,.102-i*.109,.118,.175,.103,16).rotation.x=.22;
 }
 return batch(g,false);
}
function toes(root,s){
 const g=group(root,s*.294,-.661,.068);
 oval(g,f.leg,0,-.06,0,.088,.159,.083);
 oval(g,f.leg,0,-.158,.074,.149,.094,.166);
 for(let i=-1;i<=1;i++){
  const t=oval(g,f.leg,i*.096,-.157,.181,.077,.081,i?.132:.159);
  t.rotation.y=i*.45;
 }
 return batch(g);
}
function beak(parent){
 const root=group(parent,0,-.095,.782);
 const lip=oval(root,'#ed6710',0,-.062,.048,.122,.073,.122);
 const top=oval(root,'#ff8a14',0,.009,.058,.168,.085,.148,26);
 const mouth=oval(root,f.mouth,0,-.055,.078,.115,.14,.086);
 const tongue=oval(root,'#ff8b70',0,-.125,.147,.079,.047,.03);
 for(const s of [-1,1])oval(root,'#d96d13',s*.05,.048,.181,.012,.007,.012,8);
 return (air,happy,time)=>{
  lip.position.y=air?-.188:happy?-.116:-.067;
  top.rotation.x=air?-.16:0;top.position.y=.014+(air?.013*Math.sin(time*28):0);
  mouth.visible=tongue.visible=air||happy;
  mouth.scale.y=air?.138:.076;mouth.position.y=air?-.069:-.045;
  tongue.position.y=air?-.155:-.083;
 };
}
export function chicken(scene){
 const root=group(scene),pose=group(root),plume=group(pose);
 const body=oval(pose,f.chick,0,0,0,.877,.796,.801,46);
 fleece(body,'#ffe68a',29800,.033);
 const tummy=oval(pose,f.chest,0,-.407,.45,.526,.363,.251,24);
 tummy.rotation.x=.59;
 const hair=feathers(plume);
 const face=group(pose,0,.023,.018),bill=beak(face);
 const halves=[];
 for(const s of [-1,1]){
  const eye=eyes(face,s*.316,.049,.762,.121);
  const happyEye=group(face,s*.32,.031,.769);
  happyEye.rotation.y=.35*s;
  tube(happyEye,f.black,[[-.094,-.018,0],[-.06,.034,.009],[0,.054,.01],[.06,.035,.009],[.095,-.018,0]],.027,14,9,true);
  batch(happyEye);
  const brow=group(face,s*.317,.211,.735);
  brow.rotation.order='YXZ';brow.rotation.y=s*.34;
  tube(brow,f.black,[[-.126,0,0],[0,.017,.012],[.126,.006,0]],.039,10,10,true);
  batch(brow);
  const cheek=group(face,s*.516,-.104,.61);
  cheek.rotation.y=.63*s;cheek.rotation.x=.155;
  oval(cheek,f.blush,0,0,0,.174,.103,.061);
  for(let i=-1;i<=1;i++)oval(cheek,'#ffd29b',i*.055,.006,.064,.008,.034,.007,9).rotation.z=-.31;
  batch(cheek);
  const w=wing(pose,s),foot=toes(root,s);
  halves.push({s,eye,happyEye,brow,cheek,w,foot});
 }
 const corn=makeEar(pose,false);corn.position.set(0,-.415,.791);corn.rotation.z=-1.03;corn.scale.setScalar(.81);
 let stampIndex=0;
 function update(time,mode,lean=0,force=0,shake=0,stomp=null){
  const air=mode==='air',happy=mode==='happy',aim=mode==='aim',idle=mode==='idle',land=mode==='land';
  const breath=Math.sin(time*3.9),tick=time*1.42,index=Math.floor(tick),u=tick-index;
  const stamp=idle&&index%5!==4?Math.sin(Math.PI*clamp(u*1.52,0,1))**1.65:0;
  const s0=index%2?1:-1;
  if(idle&&u>.65&&index!==stampIndex){stampIndex=index;if(index%5!==4)stomp?.(s0)}
  const shimmy=shake*Math.sin(time*55),hop=happy?Math.abs(Math.sin(time*4.2))*.073:0;
  pose.position.y=(.016*breath+stamp*.042+hop)+(aim?-.063:.024);
  pose.rotation.y=(air?.65:happy?.015:.37)+(aim?-.13:0)+shimmy*.175;
  pose.rotation.z=(air?lean:idle?s0*stamp*.067:aim?-.103:happy?.04*breath:0)+shimmy*.13;
  pose.rotation.x=air?-.035:aim?-.033:-.10;
  const bulge=(aim?.045+.05*force:0)+(land?.032*shake:0);
  pose.scale.set(1+bulge-.012*breath,1-bulge*.85+.014*breath,1+bulge*.4);
  hair.rotation.z=Math.sin(time*(air?22:4))*(air?.29:.10)+shimmy*.31+(aim?.26:0);
  hair.rotation.x=air?-.5:.07;
  corn.visible=happy;
  const blink=(time%3.73)>3.58;
  for(const {s,eye,happyEye,brow,cheek,w,foot} of halves){
   const close=happy||shake>.4;
   eye.visible=!close;happyEye.visible=close;
   eye.scale.set(air?1.16:1,(blink&&!air)?.08:aim?.84:air?1.23:1,1);
   brow.visible=!happy;brow.rotation.z=s*(air?-.34:aim?.49:.36);
   brow.position.y=air?.289:aim?.191:.233+breath*.011;
   brow.position.z=air?.717:.738;
   cheek.scale.setScalar(aim?1.36:air?.91:happy?1.07:1);
   const flap=air?Math.sin(time*34):0;
   w.rotation.order='ZXY';
   w.rotation.z=s*(air?1.26+flap*.78:happy?-.98:aim?-.31:.31+stamp*.13+shimmy*.38);
   w.rotation.x=happy?-.71:air?-.1:aim?-.49:-.68;
   w.position.set(s*(happy?.547:.766),happy?-.187:air?0:-.024,happy?.618:air?.023:.187);
   const up=idle&&s===s0?stamp:0;
   foot.position.y=(air?-.506:land?-.54:-.697)+up*.148+hop;
   foot.position.z=(air?-.143:.405)+up*.12+(aim?.083:0);
   foot.rotation.set(air?.43+Math.sin(time*21+s)*.24:up*.18,s*.215+(air?1:.2),s*(air?.4:.08));
   foot.position.x=s*(air?.246:.285)+(air?-.369:.12);
  }
  bill(air,happy,time);
 }
 return {root,update};
}


export function hamster(scene,grey=false){
 const root=group(scene),rig=group(root),body=group(rig,0,.603,0);
 const col=grey?f.grey:f.oat, coat=grey?'#b7ada7':'#e9a972';
 const mass=oval(body,col,0,-.086,0,.568,.533,.479,26);
 fleece(mass,coat,3800,.048);
 const head=oval(body,col,0,.205,.064,.501,.447,.435,25);
 fleece(head,coat,5600,.042);
 const details=group(body);
 oval(details,f.cream,0,-.146,.267,.457,.415,.239);
 const set=[];
 for(const s of [-1,1]){
  const ear=oval(details,col,s*.336,.504,.025,.173,.184,.108);ear.rotation.z=s*-.33;
  oval(details,'#fa9e87',s*.337,.504,.094,.122,.128,.063);
  const pad=oval(details,f.cream,s*.243,.069,.307,.311,.197,.191);
  pad.rotation.z=s*.16;
  oval(details,'#ffae93',s*.384,.115,.441,.077,.044,.022).rotation.y=.52*s;
  oval(details,f.cream,s*.074,.132,.473,.108,.089,.075);
  const eye=eyes(body,s*.187,.249,.462,.073);
  const arm=group(body,s*.306,-.094,.382);
  oval(arm,col,0,0,0,.092,.19,.094).rotation.z=-s*.09;
  oval(arm,'#ffb094',-.026*s,.126,.057,.082,.091,.082);
  arm.rotation.z=s*.58;arm.rotation.x=.4;
  oval(details,'#ffb599',s*.263,-.505,.264,.133,.099,.129);
  for(let i=-1;i<=1;i++)oval(details,'#ffb59e',s*.266+.059*i,-.482,.347,.042,.057,.067,10);
  set.push({eye,arm,s});
 }
 oval(details,f.nose,0,.164,.546,.062,.046,.046);
 oval(details,f.mouth,0,.052,.482,.087,.072,.045);
 oval(details,'#ff8978',.005,.016,.517,.048,.022,.014);
 box(details,'#fffae3',0,.071,.526,.065,.067,.034,.012);
 if(grey){
  const leaf=oval(details,f.wool,.085,.633,.16,.211,.053,.128);
  leaf.rotation.z=.33;leaf.rotation.x=-.44;leaf.rotation.y=.36;
  tube(details,'#a5d348',[[-.061,.596,.263],[.12,.693,.196],[.296,.738,.087],[.342,.795,.024]],.016,10,5,true);
 }
 batch(details,true);
 const blob=shade(root,0,0,1.62,1.27,.55);
 return {root,update(t,scare){
  const phase=grey?.7:0,tt=t+phase;
  rig.rotation.y=grey?-.5:-.60;
  rig.rotation.z=.047*Math.sin(tt*2.55)-scare*.121;
  rig.scale.y=1+Math.sin(tt*3.81)*.025-scare*.182;
  rig.position.y=scare*.46;
  blob.material.opacity=.55-.26*scare;
  for(const {eye,arm,s} of set){
   eye.scale.y=tt%3.05>2.89?.09:1+scare*.24;
   arm.rotation.z=s*(.59-.17*Math.sin(tt*5.43)-scare*1.5);
   arm.position.y=-.156+Math.sin(tt*5.43)*.026+scare*.24;
  }
 }};
}


// Two much smaller plush toys share the main chick's fabrics and fur buffer.
// Keep the wings on separate pivots so each can flap and come to rest.
export function miniChick(scene,side){
 const root=group(scene),body=group(root),wings=[],shadow=shade(scene,0,0,1.12,.95,.33);
 const ribbon=side>0?'#fb787f':'#1bb68e';
 const head=oval(body,f.chick,0,0,0,.48,.448,.445,24);
 fleece(head,'#ffe68a',4200,.052,202);
 oval(body,f.chest,0,-.207,.258,.273,.196,.137,16).rotation.x=.46;
 for(const s of [-1,0,1]){
  oval(body,f.gold,s*.063,.452,0,.044,s?.106:.144,.053,12).rotation.z=-.67*s-.16;
  if(!s)continue;
  eyes(body,s*.17,.044,.416,.071);
  oval(body,f.blush,s*.252,-.054,.371,.074,.039,.022,14).rotation.y=s*.59;
  const wing=group(root,s*.405,-.02,.017);
  oval(wing,f.gold,s*.098,-.083,0,.164,.09,.108,15).rotation.z=-s*.49;
  wings.push({wing,s});
  oval(body,f.leg,s*.15,-.415,.037,.093,.053,.125,14);
 }
 oval(body,f.leg,0,-.04,.467,.088,.047,.068,15);
 oval(body,f.mouth,0,-.088,.455,.058,.046,.038,12);
 for(const s of [-1,1])oval(body,ribbon,s*.077,-.218,.399,.089,.055,.047,12).rotation.z=s*.3;
 oval(body,'#fff8bd',0,-.217,.439,.042,.042,.04,10);
 batch(body);
 return (bird,t,yaw,scale)=>{
  root.visible=shadow.visible=!!bird&&!bird.removed&&scale>.01;
  if(!root.visible)return;
  const {position:p,velocity:v}=bird;
  const grounded=bird.resting||p.y<.51;
  root.position.copy(p);root.scale.setScalar(scale);
  root.rotation.set(-.095,yaw+.28,clamp(.052*v.y,-.39,.48),'YXZ');
  for(const {wing,s} of wings)wing.rotation.z=s*(grounded?-.6:.53+.77*Math.sin(t*27+side));
  shadow.position.x=p.x;shadow.material.opacity=scale*.43/(1+p.y);
 };
}
