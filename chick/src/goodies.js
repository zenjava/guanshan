import * as T from 'three';
import {TAU,group,box,oval,mesh,mat,cyl,glow,cached,tube,batch,fabric as f} from './art';
import {carton,logModel,makeEar} from './props';
import {IDS,ITEMS} from './items';

function heartShape(){
 const h=new T.Shape();
 h.moveTo(0,-.231);
 h.bezierCurveTo(-.039,-.175,-.248,-.047,-.244,.081);
 h.bezierCurveTo(-.241,.242,-.088,.26,0,.145);
 h.bezierCurveTo(.088,.26,.241,.242,.244,.081);
 h.bezierCurveTo(.248,-.047,.039,-.175,0,-.231);
 return h;
}
function flashShape(){
 const h=new T.Shape();
 for(const [i,p] of [[.012,.26],[-.174,-.024],[-.025,-.024],[-.085,-.264],[.184,.062],[.048,.062],[.142,.26]].entries()){
  if(!i)h.moveTo(...p);else h.lineTo(...p);
 }
 h.closePath();return h;
}
function raised(parent,pts,color,z=.09,depth=.04){
 const shape=new T.Shape(pts.map(p=>new T.Vector2(...p)));
 shape.closePath();
 return mesh(parent,new T.ExtrudeGeometry(shape,{depth,bevelSize:.009,bevelThickness:.012,bevelSegments:2}),color,0,0,z);
}
function powerFace(badge,id){
 if(id==='bomb'){
  const fruit=group(badge,-.036,-.055,.143);
  oval(fruit,mat('pop',{color:'#413252',roughness:.46}),0,0,0,.203,.197,.134,22);
  oval(fruit,'#dbccf5',-.086,.072,.113,.063,.027,.011,12).rotation.z=.67;
  cyl(fruit,'#543753',.064,.187,0,.065,.085,'y',14).rotation.z=-.42;
  tube(fruit,'#704029',[[.082,.209,0],[.13,.278,0],[.204,.249,0]],.023,7,7);
  const a=[];for(let j=0;j<12;j++){
   const d=j%2?.047:.12;
   a.push([.17+Math.sin(j*TAU/12)*d,.19+Math.cos(j*TAU/12)*d]);
  }
  raised(badge,a,'#fff283',.18,.013);
  oval(badge,'#fffdeb',.17,.19,.218,.041,.041,.012,10);
 }else if(id==='split'){
  for(const [x,y] of [[-.142,-.071],[.142,-.071],[0,.125]]){
   const g=group(badge,x,y,.13);
   oval(g,'#ffde59',0,0,0,.133,.123,.08,18);
   for(const s of [-1,1]){
    oval(g,'#52271b',s*.052,.005,.078,.019,.023,.012,9);
    oval(g,'#ffe862',s*.023,.112,0,.024,.046,.022,9).rotation.z=-s*.45;
   }
   oval(g,'#f28013',0,-.038,.087,.039,.019,.025,9);
  }
 }else if(id==='pierce'){
  for(const [j,x] of [-.145,.035].entries()){
   raised(badge,[[x-.105,.194],[x+.006,.194],[x+.197,0],[x+.006,-.194],[x-.105,-.194],[x+.007,0]],j?'#fffad0':'#ffe480',.104+j*.041);
  }
 }else return false;
 return true;
}
export function tokenModel(scene,id){
 const token=ITEMS[id],root=group(scene),h=id==='heart';
 const outer=token.color,fill=token.face;
 const badge=group(root);
 cyl(badge,outer,0,0,-.044,.427,.126,'z',40);
 cyl(badge,fill,0,0,.031,.39,.048,'z',40);
 mesh(badge,cached('bezel',()=>new T.TorusGeometry(.396,.044,9,44)),'#fff2bd',0,0,.041);
 for(let j=0;j<20;j++){
  const a=j*TAU/20;
  box(badge,token.thread,.334*Math.cos(a),.334*Math.sin(a),.062,.045,.014,.009,.004,1).rotation.z=a+Math.PI*.5;
 }
 if(!powerFace(badge,id)){
 const shape=h?heartShape():flashShape();
 const face=new T.ExtrudeGeometry(shape,{depth:.067,bevelEnabled:true,bevelSegments:4,bevelThickness:.042,bevelSize:h?.039:.016,curveSegments:16});
 mesh(badge,face,mat(h?'berry':'electric',{color:h?'#ff3457':'#ffda13',emissive:h?'#700d26':'#8a4303',emissiveIntensity:.36,roughness:.38}),0,h?.007:-.008,.087);
 if(h)oval(badge,'#ffd7cc',-.123,.124,.201,.058,.026,.008,12).rotation.z=.68;
 else box(badge,'#fff4a6',-.045,.116,.202,.138,.019,.007,.002,1).rotation.z=.98;
 }
 batch(badge);
 glow(root,0,0,-.15,token.glow,1.51,.42);
 return {root,id};
}
export function specials(scene){
 const icons=IDS.map(id=>tokenModel(scene,id));
 const light=glow(scene,0,0,0,0xffb017,3.96,.77);
 return (t,match,yaw,hero,tilt)=>{
  const firing=match.status==='flight',s=match.shot;
  const aura=['pierce','bomb','split','bolt'].find(id=>firing?(id==='bolt'?s?.boost:s?.[id]):match.active(id));
  light.visible=!!aura&&hero.visible;
  if(light.visible){
   light.material.color.setHex(ITEMS[aura].glow);
   light.position.copy(hero.position).z-=.52;
  }
  for(const {root,id} of icons){
   const token=match.tokens.find(p=>p.id===id);
   root.visible=!!token&&!match.taken.has(id)&&match.status==='idle';
   if(!root.visible)continue;
   const phase=token.index*2;
   root.position.x=token.x;
   root.rotation.set(-.265,Math.atan2(Math.sin(yaw)*20-token.x,Math.cos(yaw)*20)+.13*Math.sin(t*2+phase),.08*Math.sin(t*2.5+phase),'YXZ');
   root.position.y=token.y+.038*Math.cos(3.2*t+phase);
   root.scale.setScalar(1+.038*Math.sin(t*3.1+phase)+tilt*.03);
  }
 };
}

function iceModel(scene,b){
 const {x,y,z}=b.half,obj=group(scene);
 const material=mat('frost',{color:'#64cce6',roughness:.3,bumpMap:f.cream.bumpMap,bumpScale:.007});
 box(obj,material,0,0,0,x*2,y*2,z*2,.09);
 box(obj,'#c6eeff',0,y-.075,0,x*2+.028,.163,z*2+.019,.078);
 for(let i=-2;i<=2;i++)oval(obj,'#e1f8ff',x*.36*i,y-.075,z-.082,.16,.123+.056*Math.cos(i*2),.12,11);
 for(let k=0;k<6;k++){
  const g=group(obj,0,-.01,z+.012);g.rotation.z=k*TAU/6;
  box(g,'#e8ffff',0,.131,0,.034,.271,.018,.008,1);
  for(let s of [-1,1])box(g,'#e8ffff',s*.041,.2,0,.025,.122,.019,.008,1).rotation.z=-s*.74;
 }
 return batch(obj);
}
function springModel(scene,b){
 const {x,y,z}=b.half,obj=group(scene);
 box(obj,'#9a3823',0,-.084,0,2*x,.146,2*z,.068);
 box(obj,'#ff5e42',0,.044,0,2*x+.04,.23,2*z+.034,.112);
 for(let j=-2;j<=2;j++){
  oval(obj,'#ffeed3',j*.29,.04,z+.01,.065,.059,.017,12);
  oval(obj,'#ffeed3',j*.29,.16,-.51,.076,.016,.069,11);
 }
 for(const a of [-1,1])for(const s of [-1,1]){
  box(obj,'#ffec8d',a*.152,.17,s*.155,.394,.034,.079,.012,1).rotation.y=a*.69;
  box(obj,'#fff0ac',s*.195,.049,z+.027,.157,.038,.026,.012,1).rotation.z=a*.51;
 }
 return batch(obj);
}
function balloon(parent){
 const b=group(parent,0,.63,-.055);
 tube(b,'#9a6438',[[.02,-.16,0],[.07,.045,0],[.006,.289,.001]],.013,7,5);
 cyl(b,'#c4353a',0,.267,0,.063,.084,'y',12,.026);
 oval(b,mat('balloon',{color:'#ff5864',roughness:.33}),0,.59,0,.297,.353,.291,21);
 oval(b,'#ffd8ca',-.112,.727,.246,.042,.074,.015,14).rotation.z=-.44;
 batch(b);
 return b;
}
function objectFor(root,b){
 if(b.kind==='log')return logModel(root,b);
 if(b.kind==='corn')return makeEar(root);
 if(b.skin==='ice')return iceModel(root,b);
 if(b.skin==='spring')return springModel(root,b);
 const obj=carton(root,b);
 if(b.skin==='fragile'){
  const {x,y,z}=b.half;
  const pink=mat('rosePaper',{color:'#fa8791',bumpMap:f.paper.map,bumpScale:.022});
  box(obj,pink,0,.015,0,2*x+.019,2*y+.021,2*z+.02,.049);
  const sticker=group(obj,0,.025,z+.017);
  for(let i=-4;i<=4;i++){
   const d=i*.129;
   box(sticker,'#a83a46',d,(i%2===0?1:-1)*.028,0,.106,.027,.021,.008,1).rotation.z=i%2?.43:-.43;
  }
  for(let i=0;i<5;i++)oval(sticker,'#ffe8c3',(i-2)*.18,.34,.014,.027,.026,.008,9);
  for(let i=0;i<5;i++){
   const a=i*TAU/5;
   oval(sticker,'#ffeed4',.084*Math.cos(a),-.282+.08*Math.sin(a),.019,.067,.065,.018,10);
  }
  oval(sticker,'#f29829',0,-.282,.034,.046,.046,.016,10);
  batch(sticker);
 }
 return obj;
}
// Recycle identical cuts, disconnected layouts never keep a physics world alive.
export class ToyShelf {
 constructor(scene,shadow){
  this.shelf=new Map();this.root=group(scene);this.shadow=shadow;this.pieces=[];
 }
 load(match){
  const counts=new Map();
  for(const a of this.pieces){a.parent.visible=false;a.b=null}
  // A resumed shot can already have a chick. It has its own animated rig.
  this.pieces=match.layoutBodies.map((b,index)=>{
   const w=b.half?.x*2||b.rad*2||.84;
   const k=[b.kind,b.skin,b.float,w,b.half?.y,b.half?.z].join(',');
   const i=counts.get(k)||0;counts.set(k,i+1);
   const key=k+'-'+i;
   if(!this.shelf.has(key)){
    const parent=group(this.root),obj=objectFor(parent,b);
    const spot=this.shadow(parent,w,false),extra=b.kind==='corn'&&!b.float?this.shadow(parent,w,true):null;
    const float=b.float?balloon(parent):null;
    this.shelf.set(key,{parent,obj,spot,extra,w,float});
   }
   const a=this.shelf.get(key);a.parent.visible=true;a.b=b;a.index=index;
   a.obj.scale.setScalar(1);a.bounce=-10;
   return a;
  });
 }
}

