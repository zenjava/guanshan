import * as T from 'three';
import {TAU,vec,randStream,cached,put,group,fabric as f,oval,mesh,tube,beam,batch,box,cyl,shade,glow,mat,pad} from './art';
import {A,clamp} from './physics';
function silkLeaf(root,s,color){
 const g=new T.PlaneGeometry(1,1,10,14),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  const u=p.getX(i)*2,t=p.getY(i)+.5;
  const width=Math.pow(Math.sin(t*Math.PI),.63)*.185;
  p.setXYZ(i,s*(.022+.47*t+Math.sin(t*2.8)*.064+u*width),-.645+.97*t-u*.06,.068+.272*Math.sin(t*Math.PI*.85)-.113*t-u*u*.066);
 }
 g.computeVertexNormals();
 const m=mat('leaf'+color,{color,side:T.DoubleSide,bumpMap:f.wool.bumpMap,bumpScale:.021});
 mesh(root,g,m);
 tube(root,'#bbdf43',[[s*.043,-.57,.12],[s*.18,-.344,.209],[s*.327,-.142,.266],[s*.463,.109,.182],[s*.493,.231,.131]],.012,10,5);
}
let earPrototype;
export function makeEar(scene,aura=true){
 if(!earPrototype){
  const shape=earPrototype=group(null);
  const rng=randStream(8690);
  oval(shape,'#e48006',0,.017,0,.295,.59,.295);
  const kernel=cached('kernel',()=>box(null,'#ffff00',0,0,0,.202,.178,.181,.071,1).geometry);
  for(let i=0;i<7;i++){
   const R=[.17,.229,.257,.261,.247,.212,.144][i],n=i===6?7:i<=1||i===5?9:10;
   for(let j=0;j<n;j++){
    const a=j*TAU/n+.083*i;
    const color=['#ffbe04','#ffcc15','#ffae00','#ffcf1d','#ffc310'][Math.floor(rng()*5)];
    const obj=mesh(shape,kernel,color,Math.sin(a)*R,-.443+.158*i,Math.cos(a)*R);
    obj.rotation.set((i-3)*.094,a,rng()*.05,'YXZ');obj.scale.x=R*.95+.749;
   }
  }
  oval(shape,'#ffce12',0,.55,0,.115,.086,.11);
  const husk=group(shape);
  silkLeaf(husk,-1,'#68ac16');silkLeaf(husk,1,'#89c116');
  for(const s of [-1,1]){
   const o=oval(husk,f.wool,s*.19,-.284,-.078,.114,.421,.242);
   o.rotation.z=-s*.50;
  }
  batch(shape);
 }
 const obj=put(scene,earPrototype.clone());
 if(aura)glow(obj,0,.04,-.23,0xffd635,2.41,.65);
 return obj;
}
export function carton(scene,b){
 const {x,y,z}=b.half,root=group(scene);
 const colors=[f.paper,f.paper,f.paper,f.paper,f.carton,f.carton];
 const shell=box(root,colors,0,0,0,x*2-.006,y*2-.006,z*2-.006,.049);
 // The top is split into two rounded flaps, joined with a length of packing tape.
 for(const s of [-1,1]){
  box(root,f.paper,s*(.5*x+.009),y-.014,0,x-.026,.049,2*z-.07,.017,1);
  box(root,'#b76a33',s*(x-.034),y-.071,0,.009,.024,2*z-.13,.009,1);
  box(root,'#99562c',s*(x-.003),y*.55,0,.012,.072,z*.6,.006,1);
 }
 box(root,'#eab468',0,y+.012,0,x*.386,.015,z*2-.064,.005,1);
 box(root,'#d69a50',0,y+.021,0,.013,.004,z*2-.107,.002,1);
 if(b.strap){
  for(const s of [-1,1]){
   box(root,'#dd4923',0,y*.04,z+.012,x*2.19,.111,.034,.015).rotation.z=s*.79;
   box(root,'#ff9666',0,y*.04,z+.031,x*2.16,.022,.004,.002).rotation.z=s*.79;
  }
  cyl(root,'#fef1c6',0,0,z+.04,.226,.056,'z');
  for(let i=0;i<2;i++)tube(root,'#9c4a22',[[-.057-i*.104,.092,z+.086],[.035-i*.104,0,z+.086],[-.057-i*.104,-.092,z+.086]],.021,7,7,true);
 }
 if(x>1.7){
  // Use two uninterrupted folds on the lintel rather than stretching a label.
  shell.material=[f.paper,f.paper,f.paper,f.paper,f.paper,f.paper];
  for(const s of [-1,1])box(root,'#edb05c',s*x*.63,.004,z,.282,y*2,.019,.008);
 }
 return batch(root,false);
}
export function logModel(scene,b){
 const root=group(scene),r=b.rad,d=1.22;
 cyl(root,f.bark,0,0,0,r,d,'y',46);
 for(let s of [-1,1]){
  cyl(root,f.end,0,s*(d*.5+.004),0,r*.877,.021,'y',46);
  const end=mesh(root,cached('treeRing'+r,()=>new T.TorusGeometry(r*.898,.036,8,44)),f.bark,0,s*d*.5,0);
  end.rotation.x=Math.PI/2;
 }
 const rnd=randStream(109);
 for(let i=0;i<19;i++){
  const a=TAU*i/19;
  const o=box(root,i%2?'#905233':f.bark,Math.sin(a)*(r-.019),.03*rnd(),Math.cos(a)*(r-.019),r*.314,1.19,.102,.046,1);
  o.rotation.y=a;
 }
 return batch(root);
}
const bandA='#c03a2b',bandB='#e84a2b';
export function sling(scene){
 // The fork is behind the shooting lane. Only the soft pouch follows the chick.
 const base=group(scene,A.x-.14,0,-1.09),wood=group(base);
 const anchors=[];
 const amber='#d77a28', cord='#198e8b';
 shade(base,.01,0,1.68,1.16,.48);
 function bind(x,y,z,rad,rot,thread,n,r){
  const g=group(wood,x,y,z);g.rotation.z=rot;
  for(let i=0;i<n;i++){
   const obj=mesh(g,cached('ring'+rad+'/'+r,()=>new T.TorusGeometry(rad,r,9,30)),thread,0,(i-(n-1)*.5)*r*1.69,0);
   obj.rotation.x=Math.PI/2+.041*Math.cos(i*1.3);
   obj.rotation.y=.032*Math.sin(i*1.75);
  }
 }
 const pts=[[.014,-.07,.008],[.042,.365,.003],[.011,.749,0],[0,1.051,0],[0,1.213,0]];
 tube(wood,f.wood,pts,.239,19,20,true);
 bind(.023,.604,0,.243,.023,'#ffcd76',6,.042);
 bind(.03,.302,0,.242,.023,cord,2,.045);
 const cradle=group(scene);
 const lines=[],inner=[];
 for(const s of [-1,1]){
  const z=s*-.118;
  const p=[[0,1.02,0],[s*.096,1.257,.004],[s*.53,1.518,z*.42],[s*.875,1.805,z*.85],[s*1.003,2.14,z],[s*1.041,2.415,z]];
  tube(wood,f.wood,p,.178,26,18,true);
  oval(wood,f.wood,s*1.039,2.427,z,.192,.178,.19,21);
  bind(s*1.012,2.233,z,.183,-s*.125,cord,3,.043);
  bind(s*1.007,2.061,z,.182,-s*.175,'#67d1b5',1,.025);
  const pin=vec(s*1.017,2.239,z);
  anchors.push(pin);
  const band=box(scene,s>0?bandA:bandB,0,0,0,.119,1,.098,.036);
  lines.push(band);
  inner.push(cyl(scene,s>0?'#802716':'#922f20',0,0,0,.025,1,'y',9));
 }
 // A gently curved saddle, low enough to keep the face and feet visible.
 tube(cradle,'#823e27',[[-.543,.123,0],[-.332,0,.009],[0,-.07,.035],[.259,-.035,.028],[.446,.019,-.068]],.093,12,10,true);
 tube(cradle,'#bc5731',[[-.543,.171,0],[-.319,.049,.009],[0,-.009,.05],[.253,.011,.043],[.434,.056,-.068]],.072,12,10,true);
 for(let i=-2;i<=2;i++)box(cradle,'#ffdb92',i*.145,-.025+i*i*.019,.125,.079,.024,.016,.008,1);
 batch(cradle);batch(wood);
 return {base,update(stretch,shotTime){
  const snap=stretch?0:Math.max(0,1-shotTime/.47)*Math.sin(shotTime*37)*.58;
  const x=stretch?stretch.x:A.x+snap,y=stretch?stretch.y-.741:2.02;
  const min=stretch?clamp((A.x-x)*2.05,0,1):0;
  cradle.position.set(x-.015-.054*min,y,.298+.089*min);
  for(let i=0;i<2;i++){
   const end=i===0?vec(cradle.position.x-.53,y+.131,cradle.position.z):vec(cradle.position.x+.42,y+.067,stretch?-.022:cradle.position.z-.07);
   const pole=base.localToWorld(anchors[i].clone());
   beam(lines[i],pole,end);
   beam(inner[i],pole.add(vec(0,-.056,.02)),end.add(vec(0,-.045,.02)));
  }
 }};
}

