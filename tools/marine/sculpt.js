import * as T from 'three'
import widths from './profile.json'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {cos,sin,PI,abs,max,min,sqrt,pow,exp}=Math, tau=PI*2, V=(...a)=>new T.Vector3(...a),C=c=>new T.Color(c)
const sat=x=>min(1,max(0,x)),smooth=(l,h,x)=>{let q=sat((x-l)/(h-l));return q*q*(3-2*q)},bell=x=>exp(-x*x)
const mix=(a,b,t)=>C(a).lerp(C(b),sat(t))
function sample(rows,t){
 let i=1;while(i<rows.length-1&&rows[i][0]<t)i++
 let a=rows[i-1],b=rows[i],p=rows[max(0,i-2)],q=rows[min(rows.length-1,i+1)],d=b[0]-a[0],s=sat((t-a[0])/d)
 return a.map((v,k)=>v+(b[k]-v)*s*s*(3-2*s)+d*s*(1-s)*((1-s)*(b[k]-p[k])/(b[0]-p[0])-s*(q[k]-v)/(q[0]-a[0])))
}
let parts=[],seed=54,volumeData
const rand=()=>((seed=seed*16807%2147483647)/2147483647)
function surface(n,m,fun,flip=false){
 const p=[],c=[],idx=[]
 for(let i=0;i<=n;i++)for(let j=0;j<m;j++){
  let [x,y,z,rgb]=fun(i/n,j*tau/m,i,j)
  p.push(x,y,z);C(rgb).toArray(c,c.length)
  if(i<n){let a=i*m+j,b=i*m+(j+1)%m;idx.push(a,b,a+m,b,b+m,a+m)}
 }
 if(flip)idx.reverse()
 let g=new T.BufferGeometry();g.setIndex(idx)
 for(let [name,a] of [['position',p],['color',c]])g.setAttribute(name,new T.Float32BufferAttribute(a,3))
 g.computeVertexNormals();parts.push(g)
}
function egg(x,y,z,w,h,d,color,rot=0,detail=18){
 surface(detail,detail*2,(t,a)=>{
  let u=-cos(PI*t)*w,v=sin(PI*t)*cos(a)*h,k=sin(PI*t)*sin(a)*d
  return [x+u*cos(rot)-v*sin(rot),y+u*sin(rot)+v*cos(rot),z+k,typeof color==='function'?color(t,a):color]
 })
}
function tube(path,r,color,n=20,m=9){
 let curve=new T.CatmullRomCurve3(path.map(a=>V(...a))),frames=curve.computeFrenetFrames(n,false)
 surface(n,m,(t,a,i)=>{
  let radius=typeof r==='function'?r(t):r
  let pos=curve.getPointAt(t).addScaledVector(frames.normals[i],radius*cos(a)).addScaledVector(frames.binormals[i],radius*sin(a))
  return [...pos.toArray(),typeof color==='function'?color(t,a):color]
 })
}
function wing(rows,dir,col,light,vertical=false){
 surface(40,32,(t,a)=>{
  let [,x0,x1,y,h]=sample(rows,t),x=x0+(x1-x0)*(.5-.5*cos(a)),v=y+h*sin(a)*(1+.35*cos(a)),w=t*dir
  let cl=mix(col,light,.16+.62*smooth(.4,-.65,sin(a))+.17*t)
  return vertical?[x,w,v,cl]:[x,v,w,cl]
 },vertical?dir<0:dir>0)
}
function eye(x,y,z,r,s){
 egg(x,y,z,r*1.45,r*.94,r*.76,0x283642,-.12)
 egg(x,y,z+s*r*.31,r,r*.80,r*.69,0x090f16)
 egg(x-r*.31,y+r*.26,z+s*r*.95,r*.17,r*.12,r*.08,0xc6f4ff,0,6)
}
const sides=[-1,1]
function cetacean(id){
 let blue=id===0,sp=id===1,orca=id===3,man=id===6,dolph=id===7
 const top=blue?0x526b80:sp?0x504e53:orca?0x101820:man?0x71695e:0x42677c
 const below=blue?0xc4d1d0:sp?0x948d8c:man?0xa89b89:0xe5e8dd
 const depth=[0,.014,.024,.037,.051,.059,.065,.066,.065,.061,.057,.051,.046,.041,.037,.031,.026,.021,.015,.009,.001]
 let profile=blue?[[0,0,0,0],[.003,.013,.005,-.001],[.013,.023,.009,-.002],...widths.map((v,i)=>[(i+1)*.05,v/2,depth[i+1],-.008*bell((i-3)/3)+.005*bell((i-13)/4)]),[.985,.01,.002,0],[1,.0001,.0001,0]]:
 sp?[[0,0,0,.024],[.008,.038,.045,.025],[.036,.064,.067,.023],[.1,.078,.076,.018],[.22,.079,.082,.009],[.31,.078,.087,.002],[.49,.069,.074,0],[.72,.04,.05,.006],[.91,.011,.021,.002],[.99,0,0,0]]:
 man?[[0,0,0,0],[.04,.076,.067,0],[.16,.092,.09,.007],[.27,.106,.104,0],[.48,.139,.144,-.019],[.64,.116,.118,-.021],[.81,.056,.05,0],[.9,.005,.005,0]]:
 orca?[[0,0,0,-.017],[.018,.034,.033,-.013],[.075,.062,.065,.003],[.18,.082,.094,.012],[.36,.09,.099,.008],[.49,.078,.087,.005],[.72,.046,.059,-.009],[.91,.011,.025,-.015],[.99,0,0,-.01]]:
 [[0,0,0,-.023],[.018,.016,.014,-.023],[.098,.026,.02,-.02],[.124,.042,.038,-.002],[.18,.064,.068,.012],[.32,.081,.086,.009],[.54,.068,.072,.001],[.75,.035,.046,-.008],[.93,.01,.022,-.01],[.99,0,0,0]]
 let volume=0,width=0
 for(let i=1;i<profile.length;i++){
   let [a,w,h]=profile[i-1],[b,u,v]=profile[i]
   volume+=Math.PI*(w*h+u*v)*.5*(b-a);width=Math.max(width,2*u)
 }
 volumeData={volume,width}
 function pt(u,a){
  let [,w,h,cy]=sample(profile,u),k=cos(a),z=sin(a),v=abs(a-PI),x=u-.5
  let col=mix(top,below,smooth(.05,-.97,k))
  if(blue){
   const mask=smooth(.02,.105,u)*smooth(.56,.39,u)*smooth(1.64,1.4,v)
   let crease=pow(.5+.5*cos(72*v*(1-.14*u)),5)*mask
   h-=crease*.00067;w-=crease*.00048
   h+=.0024*bell(z/.067)*smooth(.005,.06,u)*smooth(.24,.19,u)*max(0,k)
   col=mix(top,below,.14+.75*smooth(.16,-.84,k)+.1*mask)
   col.multiplyScalar(1-.34*crease-.18*bell((u-.17)/.1)*max(0,k))
  }
  if(blue){
    let f=sat((u-.001)/.2),dist=abs(a-PI)-(PI-1.2-.72*f**1.45),m=smooth(.214,.197,u)
    let ridge=(.0016*bell((dist+.114)/.091)-.001*bell(dist/.047))*m
    w+=ridge;h+=ridge
    col.multiplyScalar(1-.45*bell(dist/.06)*m)
  }
  if(orca){
   let patch=bell((u-.215)/.051)*bell((k-.12-(u-.21)*4)/.184)
   let saddle=bell((u-.585-.072*k)/.065)*smooth(.1,.7,k)
   let white=smooth(.32,.44,patch)+smooth(-.52,-.57,k+.29*bell((u-.43)/.13)-.53*bell((u-.64)/.07)+.16*bell((u-.81)/.12))
   col=mix(mix(top,0x868d99,saddle),below,white)
  }
  if(sp){let wr=sin(300*u+4*k+sin(69*u+13*k))*smooth(.3,.5,u)*smooth(.87,.65,u);w+=.0013*wr;col.multiplyScalar(1+.075*wr)}
  if(dolph)col=mix(top,below,.13+.8*smooth(.3,-.78,k-.22*sin(8*u)))
  return [x,cy+k*h,z*w,col]
 }
 surface(256,blue?410:116,(t,a)=>pt(t*profile.at(-1)[0],a))
 for(let s of sides){
  if(!man){
   let y=blue||sp?0:-.011,span=blue?.121:sp?.153:.146
   wing([[0, .415,.5,y,.010],[.09,.421,.506,y,.010],[.45,.446,.493,y+.005,.007],[.84,.489,.51,y+.009,.003],[1,.525,.525,y+.023,0]],span*s,top,orca?0x4a4c55:below)
   let u=blue?.212:sp?.262:dolph?.165:.139,ang=blue?1.81:1.68
   let [x,ey,ez]=pt(u,ang)
   if(blue)faceEye((x,a)=>pt(x+.5,a),u-.5,ang,.0027,s,top,true);else eye(x,ey,s*ez,sp?.0048:.0063,s)
   let lip=[]
   for(let i=0;i<=40;i++){
    let f=i/40,a=blue?1.2+.72*f**1.45:sp?2.64-.61*f:1.61+.44*sin(f*PI)
    let [x,y,z]=pt(.001+(u-.012)*f,a);lip.push([x,y,s*z])
   }
   tube(lip,t=>(blue?.00087:.00135)*pow(sin(PI*t),.31),0x222934,68)
   if(blue){
    let [bx,by]=pt(.195,0)
    egg(bx,by-.0022,s*.005,.016,.0032,.0065,0x566b78,.21)
    egg(bx,by+.0009,s*.0046,.010,.00061,.0018,0x1d2931,.21)
   }
  }else{
   egg(-.469,-.025,s*.03,.05,.056,.049,0x82796d);eye(-.394,.02,s*.084,.008,s)
   wing([[0,.26,.5,0,.025],[.58,.31,.48,0,.019],[1,.395,.395,0,0]],s*.115,top,below)
  }
  let fx=blue?-.223:sp?-.18:-.279,w=sample(profile,fx+.5)[1],long=blue?.16:orca?.207:man?.104:.129
  wing([[0,fx,fx+.08,-.015,.017],[.34,fx+.031,fx+.108,-.04,.015],[.76,fx+long*.64,fx+long,-.067,.008],[1,fx+long*1.14,fx+long*1.14,-.077,0]],s*(w+(blue?.087:orca?.139:.102)),top,orca?0x2c3846:below)
 }
 if(sp){
  egg(-.351,-.058,0,.144,.019,.024,0x8c8887,-.086)
  for(let i=0;i<7;i++)egg(.145+i*.038,.052-i*.004,0,.046-i*.004,.021-i*.002,.014,top)
 }else if(!man){
  let x=blue?.227:orca?-.095:-.048,h=blue?.014:orca?.19:.094,y=blue?.036:orca?.101:.072
  if(blue)wing([[0,.171,.289,0,.012],[.65,.193,.282,0,.009],[.78,.212,.266,0,.005],[.91,.23,.253,0,.003],[1,.26,.26,0,0]],.053,top,top,true)
  else wing([[0,x-.055,x+.1,0,.02],[.68,x-.021,x+.075,0,.013],[.85,x+.004,x+(orca?.053:.069),0,.008],[1,x+(orca?.028:.079),x+(orca?.028:.079),0,0]],y+h,top,top,true)
 }
 if(blue||sp){
  // lower jaw outline and creases are attached to the same deformed spine
 }
}

function pinniped(id){
 let lion=id===8,c=lion?0x72513c:0x868880
 let rows=[[0,0,0,.066],[.034,.051,.046,.073],[.1,.082,.082,.093],[.205,.081,.084,.053],[.39,.115,.12,.002],[.59,.116,.115,-.022],[.775,.073,.076,-.037],[.88,.013,.015,-.039],[.9,0,0,-.04]]
 surface(128,84,(t,a)=>{
  let [x,w,h,y]=sample(rows,.9*t)
  return [x-.5,y+cos(a)*h,zfix(w*sin(a)),mix(c,0xc4b8a2,smooth(.1,-1,cos(a))*.65)]
 })
 function zfix(x){return x}
 for(let s of sides){
  eye(-.424,.108,s*.067,.014,s)
  if(lion)egg(-.336,.097,s*.079,.02,.013,.01,c,.8)
  egg(-.49,.059,s*.024,.041,.035,.036,0xa9957e)
  egg(-.521,.078,s*.013,.015,.012,.016,0x312f30)
  for(let i=0;i<11;i++)tube([[-.51,.04+i*.003,.047*s],[-.525,.033+i*.004,.083*s],[-.506,.016+i*.006,s*(.1+rand()*.034)]],t=>.0012*(1-t),0xdbc9b2,9,5)
  wing([[0,-.25,-.12,-.03,.026],[.55,-.18,-.058,-.081,.021],[.85,-.087,.015,-.112,.013],[1,.041,.041,-.137,0]],s*(lion?.29:.187),c,0x8b7966)
  for(let i=0;i<5;i++)tube([[.282,-.035,.02*s],[.38,-.038,s*(.023+i*.011)],[.483+abs(i-2)*.009,-.068,s*(.03+.019*i)]],t=>.021*(1-t**6),c,14)
 }
}
function clown(){
 surface(264,128,(t,a)=>{
  let w=pow(sin(PI*t),.65),k=cos(a),m=min(abs(t-.245+k*.052),abs(t-.55-.072*bell((k-.24)*3)),abs(t-.91))
  return [t*.86-.5,w*.207*k,.104*w*sin(a),mix(mix(0xf7ead9,0x191b21,smooth(.049,.061,m)),mix(0xed4606,0xff9727,-k),smooth(.069,.081,m))]
 })
 for(let s of sides){
  eye(-.354,.034,s*.07,.023,s)
  wing([[0,-.245,-.141,0,.023],[.78,-.152,-.025,-.066,.011],[1,-.108,-.108,-.088,0]],s*.192,0xfd6c08,0x111420)
  wing([[0,-.286,.271,0,.017],[.73,-.178,.224,0,.012],[1,.035,.035,0,0]],s*(s>0?.277:.22),0xfd800d,0x272428,true)
 }
 egg(.366,0,0,.134,.131,.018,(t,a)=>t>.84?0x231e21:0xff7213)
}
function ceph(id){
 let squid=id===15,c=squid?0xa94838:0x944331
 let start=squid?-.5:-.138
 egg(start+.118,0,0,.118,squid?.033:.106,squid?.034:.097,(t,a)=>mix(c,0xd78054,.5-.45*cos(a)))
 egg(start+.248,0,0,.047,squid?.035:.081,squid?.041:.096,c)
 for(let s of sides){
  if(squid)wing([[0,-.493,-.389,0,.01],[.62,-.474,-.424,0,.007],[1,-.448,-.448,0,0]],s*.072,c,0xf68a6e)
  eye(start+.248,.012,s*(squid?.038:.089),squid?.013:.023,s)
 }
 for(let i=0;i<(squid?10:8);i++){
  let a=tau*i/(squid?10:8),long=i>7,path=[]
  for(let k=0;k<=14;k++){
   let t=k/14,b=a+.32*sin(t*5+a),r=.014+.053*t
   path.push(squid?[start+.241+t*(long?.735:.223),cos(a)*r+.028*sin(9*t+a)*t,sin(a)*r]:[.106*(1-t)+(.034+.462*t)*cos(b),-.028-.15*sin(t*2.3)+.053*t*sin(10*t+a),(.034+.461*t)*sin(b)])
  }
  let rad=t=>squid?.011*(1-t)+.003+(long?.011*bell((t-.953)*24):0):.047*(1-t)**1.08+.001
  tube(path,rad,(t,b)=>mix(c,0xf0b78b,.32+.32*sin(b)),56,15)
  if(!squid)for(let j=2;j<27;j++)for(let s of sides){
    let t=j/28,q=new T.CatmullRomCurve3(path.map(p=>V(...p))).getPointAt(t),r=rad(t)
    egg(q.x+s*.39*r*sin(a),q.y-.85*r,q.z-s*.39*r*cos(a),.30*r,.18*r,.30*r,0xf3b281,0,5)
  }
 }
}
function shell(id){
 let fan=id===24,oval=id===26,ab=id===25
 surface(165,214,(t,a)=>{
  let u=-cos(t*PI),r=sin(t*PI),k=cos(a),s=sin(a),h=oval?.36:ab?.183:.17
  let rib=fan?sin(48*Math.atan2(s*r,1.08+u)):sin(64*t+5*s+4*sin(3*a))
  if(id===23)r*=1+.085*sin(6*a+3*t)+.07*rib
  let y=r*k*h*(1+(oval?0:.13)*rib)
  return [.5*u,y,r*s*(fan?.38*(1+u*.64):oval?.318:.331),oval?mix(0xf7dba5,0x6a3423,smooth(.52,.84,sin(53*t+cos(6*a))*cos(19*a+sin(42*t)))):mix(fan?0xa43624:ab?0x436d69:0x73716a,fan?0xf29651:0xc3ae94,.51+.32*rib+.16*sin(24*t))]
 })
 if(ab)for(let i=0;i<7;i++){let x=i*.08-.3;egg(x,.125,.18,.025,.014,.025,0x1c3633)}
}
function crust(id){
 let crab=id<=18,king=id===17,lob=id===19,c=king?0xa64226:id===21?0xe2987f:lob?0x874027:id===18?0x973b22:0xc97f63
 if(crab){
  let w=king?.176:.5
  egg(0,0,0,w*.76,w*.366,w,(t,a)=>mix(c,0xe18b53,.31+.22*sin(8*a)+.13*sin(27*t)))
  for(let j=0;j<85;j++){
    let x=rand()-.5,z=(rand()-.5)*1.6,y=.33*sqrt(max(0,1-(x/.76)**2-z*z))
    tube([[x*w,y*w,z*w],[(x-.05)*w,w*(y+rand()*.14),z*w*1.08]],t=>.04*w*(1-t),0xce754d,5,6)
  }
  for(let s of sides){
   eye(-.64*w,.162*w,s*.34*w,w*.087,s)
   for(let i=0;i<(king?3:4);i++){
    let x=(i-1)*.39*w,l=king?.5:w*1.94
    let joint=[x*1.8,.43*w,s*l*.64]
    tube([[x,0,.55*w*s],joint,[x*2.6,.064*w,s*l*.88],[x*3,-.579*w,s*l]],t=>w*(.107*(1-t**3)+.027*bell((t-.48)*16)),(t,a)=>mix(c,0xf9e0aa,.27+.21*sin(a)+.37*bell((t-.56)*42)),22)
   }
   tube([[-.3*w,0,.5*w*s],[-.65*w,.09*w,1.34*w*s],[-1.12*w,.1*w,.96*w*s]],.131*w,c)
   egg(-1.24*w,.1*w,s*w,.32*w,.202*w,.18*w,c)
   for(let k of sides)tube([[-1.26*w,.13*w,s*w],[-1.52*w,(.13+.14*k)*w,.89*w*s],[-1.83*w,(.1+.038*k)*w,.74*w*s]],t=>w*.094*(1-t**2),0xa6472c)
  }
 }else{
  let arch=id===22?.32:.132
  for(let i=0;i<=10;i++){
   let t=i/10,r=.121*(1-.46*t)
   egg(-.339+.744*t,arch*sin(PI*t),0,i===0?.17:.098,r,r*.83,(u,a)=>mix(c,0xfcd7b3,.12+.44*u+.21*cos(9*a)),.44*cos(PI*t))
  }
  for(let s of sides){
   eye(-.468,.06,s*.077,.037,s)
   for(let j=0;j<2;j++)tube([[-.451,.059,s*.06],[-.65,.21,s*.137],[-(lob?1.36:.91)+j*.21,.25-.2*j,s*(.302+j*.11)]],t=>(1-t)*(lob?.015:.006),c)
   for(let i=0;i<9;i++){
    let x=-.36+.076*i,y=arch*sin(i*.31)
    tube([[x,y,s*.06],[x-.024,y-.06,.165*s],[x+.062*i/7,y-.195,.239*s],[x+.102,y-.24,.204*s]],t=>(1-t)*(lob?.026:.014),c)
   }
   for(let i=0;i<3;i++)egg(.45,-.044,s*.044*i,.093,.022,.059,c,-.56)
  }
 }
}
function radial(id){
 let urch=id===28
 if(urch)egg(0,0,0,.222,.19,.222,0x3d2449)
 else{egg(0,-.098,0,.172,.196,.172,0x9d443f);egg(0,0,0,.331,.072,.331,0xd87451)}
 let n=urch?440:172
 for(let i=0;i<n;i++){
  let a=i*2.399963,b=i/n*1.55,r=urch?.35+.15*rand():.1+.35*sqrt(i/n),y=.15+.21*rand()
  if(urch)tube([[.16*cos(a)*sin(b),.145*cos(b),.16*sin(a)*sin(b)],[cos(a)*r*sin(b),r*cos(b),sin(a)*r*sin(b)]],t=>.009*(1-t*t),t=>mix(0x1c1632,0xa5628b,t**3),4,5)
  else tube([[.65*r*cos(a),0,.65*r*sin(a)],[.8*r*cos(a+.23),y*.52,.8*r*sin(a+.23)],[r*cos(a),y,r*sin(a)]],t=>.018*(1-t**9),t=>mix(0xb73537,0xffcc87,t),16,7)
 }
}
function horse(){
 let c=0xc67c29,p=[[-.10,.325,0],[.08,.286,0],[.124,.107,0],[.061,-.11,0],[.087,-.278,0]]
 for(let i=0;i<45;i++){let a=.22*i,r=.155*(1-i/50);p.push([-.057+r*cos(a),-.287-r*sin(a),0])}
 tube(p,t=>(.046+.058*bell((t-.21)*9))*(1-t**1.5)*(1+.084*sin(234*t)),(t,a)=>mix(0x865022,0xfcc552,.42+.28*sin(234*t)+.16*cos(a*9)),230,32)
 egg(-.038,.338,0,.126,.092,.076,c,.17)
 tube([[-.087,.321,0],[-.237,.255,0]],.029,c)
 for(let s of sides)eye(-.094,.356,.067*s,.021,s)
 for(let i=0;i<8;i++)tube([[.1,.32-i*.039,0],[.195,.365-i*.04,0]],t=>.018*(1-t),c)
}

// Smooth anatomical section lofts. X from nose to tail, Y up, Z lateral.
const signed=(n,p)=>Math.sign(n)*abs(n)**p
function loft(rows,color,detail=136,segments=68,alter=null){
 let lo=rows[0][0],range=rows.at(-1)[0]-lo
 if(range>.7)integrate(rows)
 function pt(x,a){
  let [,y,w,h,sh=1]=sample(rows,x)
  let p=[x,y+signed(cos(a),sh)*h,signed(sin(a),sh)*w,typeof color==='function'?color(x,a):color]
  if(alter)alter(p,x,a)
  return p
 }
 surface(detail,segments,(t,a)=>pt(lo+range*t,a))
 return pt
}
function skin(c,light){return (x,a)=>mix(c,light,smooth(.24,-.95,cos(a)))}
function vine(points,r,c,n=15,m=8){
 let cv=new T.CatmullRomCurve3(points.map(p=>V(...p))),ff=cv.computeFrenetFrames(n,false)
 surface(n,m,(u,a,i)=>{
  let [w,h]=r(u),q=cv.getPointAt(u).addScaledVector(ff.normals[i],cos(a)*w).addScaledVector(ff.binormals[i],sin(a)*h)
  return [...q.toArray(),typeof c==='function'?c(u,a):c]
 })
}
function filament(path,r,c){tube(path,t=>r*(1-t)**.76,c,11,5)}
function seam(pt,from,to,angle,r,c,sgn){
 let path=[]
 for(let i=0;i<=38;i++){
  let t=i/38,[x,y,z]=pt(from+(to-from)*t,angle(t));path.push([x,y,z*sgn])
 }
 tube(path,t=>r*pow(sin(t*PI),.41),c,48,8)
}
function iris(x,y,z,r,s,ring=0x644427,pupil=.62){
 // orbit, limbus, radial iris and corneal reflection
 egg(x,y,z,r*1.35,r*1.15,r*.64,0x201e1b,.12,14)
 surface(28,50,(u,a)=>{
   let v=u*PI*.56,rr=sin(v),c=rr<pupil?0x04090c:rr>.94?0x0c1113:mix(ring,0x201d16,.37+.25*sin(51*a)+.17*cos(81*a))
   return [x+rr*cos(a)*r,y+rr*sin(a)*r*.94,z+s*(.51+.41*cos(v))*r,c]
 },s>0)
 egg(x-r*.24,y+r*.35,z+s*.87*r,.225*r,.093*r,.045*r,0x91c1ce,.27,7)
 egg(x-r*.34,y+r*.31,z+s*.91*r,.08*r,.065*r,.031*r,0xf3f6e5,0,5)
}
function faceEye(pt,x,ang,r,s,c,lids=true,ring=0x554228){
 let [,y,z]=pt(x,ang)
 iris(x,y,z*s,r,s,ring)
 if(!lids)return
 for(let k of sides)for(let j=0;j<2;j++){
  let path=[]
  for(let i=0;i<=16;i++){
   let f=i/16,a=ang-.012*k*j
   let [xx,yy,zz]=pt(x+(f-.5)*r*(2.8+j*.62),a)
   path.push([xx,yy+k*r*(.88+j*.32)*sin(PI*f)**.85+.26*(f-.5)*r,s*(zz+r*(.44-j*.34)*sin(PI*f))])
  }
  tube(path,t=>r*(.245-.085*j)*sin(PI*t)**.55,mix(c,0x292725,.4-j*.13),22,8)
 }
}
function paddle(path,s,c,claws=false){
 // section stations [t,x,y,z,half chord,thickness,tilt], sculpt webbing at tips
 surface(62,64,(t,a)=>{
  let [,x,y,z,r,h,b]=sample(path,t),v=cos(a),k=sin(a)
  let edge=pow(abs(v),.61),ridge=sin(PI*(v*4.6+.5))
  let skin=mix(c,0x191d21,.27*(1-k)+.19*edge+.24*t)
  skin.multiplyScalar(1+.14*ridge*t*t)
  return [x+v*r*cos(b),y+v*r*sin(b)+k*h*(1+.088*ridge*t),s*(z+.0027*ridge*t**6),skin]
 },s<0)
 if(claws)for(let i=0;i<4;i++){
   let [,x,y,z,r,h,b]=sample(path,.87),v=(i-1.5)*.48
   let X=x+v*r*cos(b),Y=y+v*r*sin(b)
   tube([[X,Y+h*.8,s*z],[X+.009,Y+.004,s*(z+.014)],[X+.014,Y-.004,s*(z+.025)]],t=>.0028*(1-t*t),0x655245,12,8)
 }
}
function manatee(){
 let c=0x736f61
 let pt=loft([[-.5,-.026,.001,.001,1],[-.491,-.022,.043,.039,.8],[-.469,-.012,.072,.06,.82],[-.427,-.003,.081,.069,.86],[-.383,.005,.089,.089,.98],[-.331,.008,.094,.093,1],[-.285,.004,.089,.091,1],[-.209,-.004,.106,.115,1],[-.094,-.014,.136,.149,1],[.03,-.016,.143,.154,1],[.144,-.018,.122,.131,1],[.255,-.015,.087,.093,1],[.323,-.013,.049,.044,1],[.39,-.006,.034,.019,1],[.443,0,0,0,1]],skin(c,0xb3a998),245,112,(p,x,a)=>{
   let t=bell((x+.282)/.059)+.6*bell((x-.275)/.052),r=sin(x*460+5*cos(a)+sin(67*x))+.4*sin(x*810+3*cos(a))
   p[1]+=.00132*t*r*cos(a);p[2]+=.00154*t*r*sin(a);p[3].multiplyScalar(1+.11*r*t)
 })
 // tail: one continuous rounded lobe
 loft([[.26,-.014,.019,.027],[.316,-.008,.055,.03],[.368,.003,.092,.023],[.443,.016,.121,.016],[.495,.024,.116,.011],[.54,.029,.079,.006],[.558,.031,.001,.001]],skin(0x696759,0x888175),90,80,(p,x,a)=>{p[1]+=.00095*sin(150*p[2])*smooth(.36,.5,x)})
 for(let s of sides){
  faceEye(pt,-.397,1.42,.0085,s,0x796f61)
  egg(-.32,.011,.093*s,.004,.004,.0018,0x393531)
  egg(-.482,-.031,s*.033,.042,.049,.042,0x807565,-.29,30)
  egg(-.494,.009,s*.024,.018,.007,.013,0x62594e,.64)
  egg(-.497,.014,s*.024,.010,.0024,.0052,0x221e1b,.6)
  tube([[-.523,-.051,.001*s],[-.509,-.07,.035*s],[-.467,-.071,.056*s],[-.439,-.054,.071*s]],t=>.0029*sin(PI*t),0x2f2921)
  for(let j=0;j<93;j++){
   let a=rand()*2.42-1.24,b=rand()*1.21-.39
   let x=-.482-.041*cos(a)*cos(b),y=-.03+.047*sin(a),z=(.033+.041*sin(b)*cos(a))*s
   filament([[x,y,z],[x-.004,y-.001,z+.002*s],[x-.008-rand()*.008,y-.008*rand(),z+s*rand()*.006]],.00064,rand()<.5?0xb6aa87:0x413d31)
  }
  paddle([[0,-.242,-.019,.049,.048,.025,-.4],[.28,-.216,-.053,.09,.049,.021,-.62],[.53,-.192,-.086,.114,.036,.015,-.7],[.81,-.166,-.121,.141,.052,.012,-.3],[.96,-.15,-.141,.15,.036,.006,-.22],[1,-.148,-.146,.154,.002,.001,-.21]],s,c,true)
 }
 egg(-.464,-.067,0,.042,.023,.048,0x655f51,-.1)
}
function dolphin(){
 let c=0x455968
 let pt=loft([[-.5,-.032,0,0],[-.495,-.03,.011,.009],[-.47,-.026,.016,.012],[-.411,-.023,.025,.016],[-.388,-.019,.032,.021],[-.376,-.008,.04,.035],[-.358,.003,.048,.051],[-.328,.01,.058,.064],[-.269,.014,.067,.073],[-.166,.013,.079,.084],[-.042,.01,.077,.079],[.08,.004,.065,.064],[.219,-.006,.043,.046],[.351,-.017,.021,.031],[.422,-.018,.011,.019],[.478,-.017,.007,.007],[.493,-.016,0,0]],
 (x,a)=>{
   let k=cos(a),t=x+.5,v=k+.37*bell((x+.32)/.11)-.24*sin(5*t)
   let col=mix(0x283946,0x9da6a6,smooth(.84,-.26,v))
   col.lerp(C(0xe1d9cb),smooth(-.21,-.81,k+.15*sin(x*12)))
   col.multiplyScalar(1-.45*bell((k+.12+1.35*(x+.344))/.11)*bell((x+.3)/.095))
   return col
 },247,128)
 for(let s of sides){
  faceEye(pt,-.339,1.79,.0068,s,c,true)
  seam(pt,-.5,-.354,t=>1.59+.47*sin(PI*t)-.015*t,.00165,0x171d20,s)
  wing([[0,-.244,-.107,-.018,.019],[.31,-.225,-.121,-.04,.014],[.53,-.185,-.106,-.065,.011],[.8,-.116,-.076,-.09,.006],[1,-.051,-.051,-.098,0]],s*.164,0x354754,0x75858a)
  wing([[0,.379,.475,-.017,.013],[.12,.392,.488,-.018,.011],[.46,.421,.478,-.021,.008],[.82,.464,.482,-.02,.004],[1,.499,.499,-.012,0]],s*.124,0x374a59,0x6f818b)
 }
 wing([[0,-.086,.1,0,.021],[.49,-.058,.084,0,.015],[.67,-.036,.048,0,.012],[.82,-.006,.044,0,.008],[.96,.041,.067,0,.004],[1,.077,.077,0,.0001]],.169,c,0x334755,true)
 let [,y]=pt(-.29,0)
 egg(-.29,y,0,.013,.002,.009,0x27343b,.14)
}
function pinnipedFine(lion){
 let c=lion?0x66452f:0x7f817c,light=lion?0xb28a5f:0xd4cab7
 let rows=lion?[[-.522,.145,0,0],[-.509,.146,.033,.027],[-.477,.148,.046,.035],[-.446,.158,.05,.046],[-.417,.16,.066,.067],[-.372,.148,.074,.079],[-.323,.106,.077,.102],[-.277,.067,.086,.108],[-.216,.027,.101,.119],[-.114,.003,.115,.124],[.026,-.018,.108,.112],[.169,-.037,.077,.081],[.273,-.048,.042,.041],[.337,-.045,.019,.017],[.361,-.047,0,0]]:
 [[-.52,.057,0,0],[-.503,.063,.048,.037],[-.474,.077,.073,.065],[-.431,.083,.089,.087],[-.39,.082,.093,.09],[-.317,.055,.089,.105],[-.26,.03,.096,.118],[-.139,.011,.126,.137],[-.001,-.004,.123,.131],[.143,-.013,.094,.1],[.29,-.018,.055,.054],[.365,-.02,.03,.029],[.388,-.022,0,0]]
 let pt=loft(rows,skin(c,light),229,124,(p,x,a)=>{
   let q=bell((x+.276)/.095),r=.0014*q*sin(x*277+7*cos(a)+sin(x*78+a*5)*1.9)
   p[1]+=r*cos(a);p[2]+=r*sin(a);p[3].multiplyScalar(1+r*26)
 })
 for(let s of sides){
  let y=lion?.147:.064
  let ex=lion?-.443:-.464
  faceEye(pt,ex,1.32,lion?.012:.014,s,c,true,0x493524)
  if(lion){
   egg(-.35,.154,.073*s,.019,.009,.006,0x503928,-.57)
   egg(-.352,.155,.078*s,.014,.004,.002,0x251e17,-.57)
  }else egg(-.365,.093,.089*s,.005,.004,.003,0x333432)
  let muzzle=lion?0x977357:0xb9afa1
  egg(-.493,y-.007,.021*s,.039,.028,.03,mix(c,muzzle,.58),.03,24)
  if(s===1)loft([[-.541,y+.011,.001,.001],[-.537,y+.014,.015,.011],[-.528,y+.017,.023,.015],[-.511,y+.017,.024,.014],[-.503,y+.015,.017,.008]],skin(0x252321,0x383430),32,52)
  egg(-.537,y+.021,.01*s,.004,.008,.004,0x07080a,-.55)
  tube([[-.531,y-.022,0],[-.51,y-.029,.03*s],[-.485,y-.028,.045*s],[-.467,y-.023,.05*s]],t=>.00175*sin(PI*t)**.49,0x251e17)
  for(let i=0;i<30;i++){
   let a=.39+i%10*.18,b=-.6+Math.floor(i/10)*.29+rand()*.18
   let x=-.493-.039*cos(a)*cos(b),Y=y-.007+.027*sin(b),z=s*(.021+.029*sin(a)*cos(b))
   let len=.029+.052*rand(),off=rand()*.048
   filament([[x,Y,z],[x-.024*cos(a),Y+b*.026,z+s*.031],[x-.041*cos(a)+.007,Y+b*.041-.005,z+s*len*.81],[x-.05*cos(a)+off,Y+b*.052-.026,z+s*len]],.00057,rand()<.68?0xbaa884:0x453426)
  }
  if(lion)paddle([[0,-.208,0,.059,.074,.03,0],[.34,-.152,-.049,.127,.057,.016,-.25],[.59,-.108,-.104,.196,.047,.011,-.35],[.91,-.041,-.166,.294,.034,.006,-.6],[1,.024,-.18,.347,.002,.001,0]],s,0x433126)
  else paddle([[0,-.253,0,.043,.044,.023,-.6],[.48,-.19,-.046,.126,.046,.018,-.82],[.86,-.123,-.099,.174,.04,.007,-.41],[1,-.094,-.116,.195,0,0,-.1]],s,0x787772,true)
  let Y=lion?-.05:-.02
  surface(56,70,(t,a)=>{
   let k=cos(a),v=sin(a),r=(.019+.036*t)*pow(1-t**17,.43),x=.244+t*(.23+.036*abs(k)**2+.006*cos(4*PI*k))
   return [x,Y-.032*t+.016*k*t+v*(.021-.017*t)*(1+.14*cos(4*PI*k)),s*(.017+.054*t+k*r),mix(lion?0x35241c:0x504f4d,c,.15+.38*cos(4*PI*k)+.28*(1-t))]
  },s>0)
 }
 egg(-.494,(lion?.147:.064)-.029,0,.029,.015,.033,light,.1)
}


function horseFine(){
 let coral=0x99461e,cream=0xf1b44f
 // Arch of the neck follows one uninterrupted spine into the tightly coiled tail.
 let spine=[[.053,.333,0],[.129,.291,0],[.13,.21,0],[.086,.156,0],[.048,.076,0],[.041,-.025,0],[.07,-.128,0],[.096,-.219,0]]
 for(let i=0;i<=44;i++){let a=i*.22,r=.151*(1-.0197*i);spine.push([-.041+r*cos(a),-.285-r*sin(a),0])}
 let cv=new T.CatmullRomCurve3(spine.map(p=>V(...p)))
 function radius(t){return (.042+.058*bell((t-.215)/.096)+.012*bell((t-.036)/.04))*(1-t**1.34)+.003}
 function point(t,a){
  let pt=cv.getPointAt(t),d=cv.getTangentAt(t),rib=pow(.5+.5*cos(2*PI*(31*t+13*t*t)),6),k=cos(a),v=sin(a)
  let corner=pow(.5+.5*cos(a*6),4),r=radius(t)*(1+.079*rib+.14*corner+.13*corner*rib)
  pt.x+=-d.y*k*r;pt.y+=d.x*k*r;pt.z+=v*r*.7
  return [...pt.toArray(),mix(coral,cream,.22+.35*corner+.18*rib+.18*sin(47*t+2*k)+.14*cos(9*a))]
 }
 surface(512,64,point)
 for(let j=1;j<18;j++){
  let t=(sqrt(961+52*j)-31)/26
  for(let a of [0,PI/3,-PI/3]){
   let r=radius(t),p=point(t,a).slice(0,3),tip=[p[0]+r*.29*cos(a),p[1]+.17*r,p[2]+r*.21*sin(a)]
   filament([p,tip],r*.095,0xe2a151)
  }
 }
 let head=loft([[-.226,.224,.018,.021],[-.219,.227,.023,.024],[-.195,.24,.018,.02],[-.121,.273,.025,.028],[-.097,.286,.041,.046],[-.058,.306,.062,.064],[.013,.322,.072,.079],[.072,.323,.054,.062],[.106,.31,.005,.008]],(x,a)=>mix(0x8f4218,0xf4b759,.52+.17*sin(64*x+4*a)+.18*cos(7*a)),112,72)
 egg(-.225,.223,0,.004,.016,.016,0x422212,.38)
 for(let s of sides){
  faceEye(head,-.061,1.28,.024,s,coral,false,0xf1ac37)
  seam(head,-.224,-.124,t=>1.82+.16*sin(PI*t),.0025,0x512410,s)
  tube([[.021,.372,.03*s],[.04,.423,.042*s],[.059,.447,.047*s]],t=>.016*(1-t),cream)
  for(let j=0;j<6;j++){
   let a=j/5
   tube([[.044,.296,.048*s],[.077,.289-a*.039,.079*s],[.115,.285-a*.046,.108*s]],t=>.006*(1-t*.73),mix(0xb46326,0xffce77,a))
  }
  for(let j=0;j<8;j++)seam(head,-.047,.05,t=>1.7+.097*j-.37*t,.0013,0xf9d88a,s)
 }
 for(let j=0;j<4;j++){let x=.012+j*.021;filament([[x,.362,0],[x+.016,.407,.002],[x+.024,.445+rand()*.014,.003]],.014,0xc17b35)}
 surface(62,28,(t,a)=>{
  let x=.143+.07*sin(PI*t)*(1+cos(a))*.5
  return [x,.135-.164*t-.017*cos(a),.005*sin(a)+.008*sin(t*14),mix(0x8e4e21,0xf7c97b,.5+.46*cos(112*t))]
 })
}
function squidFine(){
 const c=0x8a3128
 let shell=loft([[-.5,.016,.001,.001],[-.477,.011,.012,.011],[-.428,.006,.026,.024],[-.352,.003,.034,.036],[-.289,.001,.036,.037],[-.245,0,.032,.033],[-.237,0,.033,.034],[-.235,0,.023,.024]],(x,a)=>mix(c,0xe19e78,.21-.21*cos(a)+.1*sin(a*15)+.058*sin(201*x+a)),154,88,(p,x,a)=>{
  p[0]-=.004*bell((x+.239)/.012)*cos(a*3)
  p[3].multiplyScalar(1-.55*bell((x+.243)/.002))
 })
 loft([[-.249,0,.021,.018],[-.226,0,.022,.024],[-.208,0,.033,.029],[-.19,.002,.031,.031],[-.173,0,.023,.023],[-.154,0,.006,.008]],skin(0x9a4635,0xe0aa8d))
 for(let s of sides){
  wing([[0,-.502,-.39,.013,.009],[.28,-.492,-.385,.013,.007],[.73,-.463,-.401,.016,.004],[1,-.437,-.437,.019,0]],s*.067,0xa74433,0xe3a585)
  egg(-.204,.003,.027*s,.022,.021,.013,0x954535)
  iris(-.204,.003,.033*s,.0124,s,0xada485,.77)
  for(let k of sides){
   let path=[]
   for(let j=0;j<=18;j++){
    let b=PI*j/18;path.push([-.204+.016*cos(b),.003+.014*k*sin(b),s*(.036+.003*sin(b))])
   }
   tube(path,t=>.0026*pow(sin(PI*t),.38),0x7c402e,20,9)
  }
 }
 tube([[-.245,-.02,0],[-.226,-.027,0],[-.211,-.033,0]],t=>.011-.005*t,0xd2a386)
 for(let i=0;i<10;i++){
  let a=(i+.44)*PI/4,long=i>=8,k=i===8?1:-1,path=[]
  for(let j=0;j<=23;j++){
   let t=j/23,d=.013+.048*sin(PI*t*.91)+.027*t,r=a+.38*sin(t*6+a)
   path.push(long?[-.175+.675*t,.01*k+.049*sin(6.1*t)*t+.066*k*t,.013*k+.078*k*t+.045*t*sin(8*t)]:[-.189+t*(.224+.052*sin(3*a))+.018*t*sin(8*t+a),cos(r)*d+.021*t*sin(9*t+2*a),sin(r)*d])
  }
  let cv=new T.CatmullRomCurve3(path.map(p=>V(...p))),rad=t=>long?.0033+.008*bell((t-.918)/.047)-.003*smooth(.986,1,t):.012*(1-t)**.91+.0006
  vine(path,t=>[rad(t),rad(t)*(long?.72:.96)],(t,b)=>mix(0x8d3428,0xe2a88b,.27+.19*cos(b)+.18*t),96,16)
  for(let j=0;j<21;j++){
   let t=long?.862+.134*j/21:.22+.72*j/21,q=cv.getPointAt(t),r=rad(t)
   for(let side of sides){
    let y=long?-k:cos(a),z=long?0:sin(a)
    let p=[q.x,q.y+r*(y*.84+side*.34*z),q.z+r*(z*.84-side*.34*y)]
    egg(...p,.29*r,.38*r,.38*r,0xe4ba99,0,6)
    egg(p[0],p[1]+y*r*.32,p[2]+z*r*.32,.14*r,.12*r,.12*r,0x75271f,0,4)
   }
  }
 }
}


function segment(p,q,r,R,c,tip,spiny=0,flatness=.8){
 let a=V(...p),b=V(...q),v=b.clone().sub(a),dir=v.clone().normalize()
 let side=V(0,1,0).cross(dir).normalize();if(side.length()<.01)side=V(1,0,0)
 let up=dir.clone().cross(side)
 surface(17,16,(t,z)=>{
   let radius=(r+(R-r)*t)*(.74+.23*sin(t*PI)**.48+.16*bell((t-.88)/.068)+.105*bell((t-.12)/.06))
   let pos=a.clone().lerp(b,t).addScaledVector(side,radius*cos(z)).addScaledVector(up,flatness*radius*sin(z)+.16*r*sin(t*PI))
   let col=mix(c,tip,.09+.63*smooth(.19,-.98,sin(z))+.24*bell((t-.82)/.049)+.15*sin(z*3))
   col.multiplyScalar(1-.39*bell((t-.025)/.055)-.36*bell((t-.985)/.055))
   return [...pos.toArray(),col]
 })
 if(R>.0009)egg(...q,R*.85,R*.81,R*.85,mix(c,tip,.32),0,7)
 for(let i=0;i<spiny;i++){
   let t=(i+.6)/(spiny+.5),f=r+(R-r)*t
   let root=a.clone().lerp(b,t).addScaledVector(up,.48*f)
   let end=root.clone().addScaledVector(up,f*(.7+rand()*.64)).addScaledVector(dir,.76*f)
   filament([root.toArray(),end.toArray()],f*.36,tip)
 }
}
function crabFine(id){
 let king=id===17,w=king?.145:.226,c=king?0xb0391c:0x554736,light=king?0xffbb7a:0xaeb29b
 let shell=(x,a)=>{
  let b=x/w,t=cos(a),f=sin(a),u=(b+.801)/1.525
  let z=(king?.68+.49*u:1.08-.19*u)*pow(max(0,sin(u*PI)),king?.58:.39)
  let v=.34+.065*cos(8*b+sin(a*5))+.028*cos(24*b+3*a)+.038*sin(a*12)
  let height=(t>0?v:.226)*w*signed(t,.81)*pow(max(0,sin(u*PI)),.52)
  let shade=.22+.23*sin(11*b+7*t)+.09*cos(38*a+24*b)+.3*smooth(.15,-.72,t)
  return [x,height,w*z*f,mix(c,light,shade)]
 }
 surface(116,164,(t,a)=>shell(w*(1.525*t-.801),a))
 for(let j=0;j<(king?168:68);j++){
  let x=(rand()*1.32-.715)*w,a=(rand()-.5)*2.91,[X,Y,Z]=shell(x,a),r=w*(.018+rand()*(king?.054:.018))
  let normal=V(.52*x/w,cos(a),sin(a)*.76).normalize()
  let p=V(X,Y,Z),length=r*(king?1.5+rand()*2:.79)
  tube([p.clone().addScaledVector(normal,-.24*r).toArray(),p.clone().addScaledVector(normal,.2*length).toArray(),p.clone().addScaledVector(normal,length).toArray()],t=>r*(1-t)**1.31,t=>mix(c,king?0xffc089:0x9c8e67,.24+.64*t),7,7)
 }
 for(let s of sides){
  const P=(x,y,z)=>[x*w,y*w,z*s*w]
  for(let j=0;j<9;j++){
   let x=w*(-.57+.127*j),p=shell(x,s*PI/2),end=V(...p.slice(0,3)).add(V(-.051*w,.043*w,s*w*(.104+(j===4&&!king?.195:0))))
   filament([p.slice(0,3),end.toArray()],w*.068,c)
  }
  for(let k=0;k<4;k++){
   let o=.055+k*.06
   tube([P(-.61,-.08,o),P(-.794,-.093,o*1.25),P(-.84,-.05,.13)],t=>w*.032*(1-.72*t),light,11,7)
  }
  segment(P(-.61,.029,.28),P(-.797,.101,.416),.067*w,.054*w,c,light)
  egg(...P(-.814,.11,.431),w*.072,w*.074,w*.061,0x111413,0,14)
  egg(...P(-.839,.153,.463),w*.013,w*.017,w*.013,0xabcdd4,0,6)
  for(let j=0;j<2;j++)filament([P(-.641,.031,.16),P(-.906,.061,.24),P(-1.12-.14*j,.105,.34-.18*j)],w*.013,0xab6831)
  for(let j=0;j<(king?3:4);j++){
    let i=king?j-1:j-1.5,J=king?1:.58
    let pts=[P(i*.298,-.11,.46),P(i*.395,-.115,.904),P(i*(king?.956:.82)+.21,.697*J,1+J*(1.23-.17*abs(i))),P(i*(king?1.29:.94)+.29,.413*J,1+J*1.663),P(i*(king?1.57:1.09)+.3,-.212,1+J*(2.03-.15*abs(i))),P(i*(king?1.61:1.17)+.33,-.87*J,1+J*(2.36-.38*abs(i)))]
    let rs=[.14,.144,.106,.092,.054,.00001]
    for(let k=0;k<5;k++)segment(pts[k],pts[k+1],w*rs[k],w*rs[k+1],k===4?0x542918:king?c:0x496472,light,king&&k<4?[2,6,2,3][k]:0,k===1?1.01:.83)
  }
  let k=king?(s>0?1.16:.84):1.09
  let arm=[P(-.42,-.04,.49),P(-.664,-.082,.96),P(-.94,.084,1.386),P(-1.21,.137,1.041)]
  for(let i=0;i<3;i++)segment(arm[i],arm[i+1],w*.157*k,w*.17*k,king?c:0x606f72,light,king?4:0)
  let palm=king?0xc45527:0x508193
  egg(...P(-1.399,.157,.934),.341*w*k,.238*w*k,.19*w*k,(t,a)=>mix(palm,light,.32-.29*cos(a)),.11,24)
  for(let j=0;j<2;j++){
   let b=j?1:-1
   let p=[P(-1.47,.16+.088*k*b,.93),P(-1.663,.169+.143*k*b,.829),P(-1.887,.199+.15*k*b,.682),P(-2.037,.22+.054*k*b,.58)]
   tube(p,t=>w*k*.113*(1-t**1.7),t=>mix(palm,king?0x361910:0xc63a16,smooth(.36,.93,t)),32,14)
   for(let l=0;l<5;l++){
    let x=l/5
    filament([P(-1.69-.247*x,.18+b*.139*k,.81-.156*x),P(-1.71-.247*x,.18+b*.063*k,.797-.156*x)],w*.029,0xb7987a)
   }
  }
 }
}
function shrimpFine(id){
 let lobster=id===19,c=lobster?0x77331f:0xbe836e,light=lobster?0xe8b572:0xf3dfb8
 let arch=lobster?.024:.099,back=t=>arch*sin(PI*t+.12)-.087*t**4
 let head=loft([[-.488,.004,.007,.02],[-.454,.012,.069,.061],[-.412,.021,.093,.089],[-.332,.034,.108,.102],[-.245,.036,.102,.098],[-.14,.029,.092,.093],[-.103,.025,.085,.084],[-.1,.025,.072,.076]],(x,a)=>{
   let lines=sin(35*x+7*sin(a))
   return mix(c,light,.11+.29*smooth(0,-1,cos(a))+.29*smooth(.62,.99,lines))
 },106,96,(p,x,a)=>{p[1]+=(lobster?0:.025)*smooth(-.29,-.11,x);p[3].multiplyScalar(1-.32*bell((x+.121)/.008))})
 if(lobster)for(let j=0;j<120;j++){
   let x=-.456+rand()*.319,a=(rand()-.5)*3.57,p=head(x,a).slice(0,3),r=.003+.006*rand()
   let tip=V(...p).addScaledVector(V(-1,cos(a),sin(a)),r*2.5)
   filament([p,tip.toArray()],r,rand()<.66?0xcc7844:0xead095)
 }
 else{
  tube([[-.367,.079,0],[-.49,.103,0],[-.587,.148,0]],t=>.018*(1-t),0xc08352)
  for(let j=0;j<8;j++)filament([[-.405-j*.02,.096+j*.004,0],[-.428-j*.02,.115+j*.004,0]],.006,0xc0866a)
 }
 function center(t){return -.143+.532*t}
 for(let i=5;i>=0;i--){
  let t=i/6,R=(lobster?.093:.083)*(1-.48*t)
  surface(36,52,(a,q)=>{
   let f=t+a*.18,x=center(f),edge=smooth(.89,1,a),shape=(.88+.151*sin(a*PI)+.057*bell((a-.79)/.053))*(1-.105*edge),h=R*shape
   let base=lobster?mix(0x6a261b,0xa14c24,t):mix(0xc9826a,0xe2c296,a)
   let col=mix(base,light,.15+.19*sin(q*5)+.48*bell((a-.77)/.054)+.16*cos(16*q))
   col.multiplyScalar(1-.56*edge-.25*bell((a-.7)/.038))
   return [x-.018*cos(q)+.017*sin(q)**4,back(f)+.028+h*cos(q),sin(q)*h*(lobster?1:.73),col]
  })
 }
 for(let s of sides){
  for(let j=0;j<2;j++){
   let az=s*(.19+.067*j)
   let p=[[-.376,.046,s*.046],[-.469,.078,s*.085],[-.555,.124,az*.6]]
   for(let i=0;i<2;i++)segment(p[i],p[i+1],(lobster?.023:.008)*(1-.24*i),lobster?.016:.004,c,light,lobster?4:0)
   let end=lobster?1.18:1.008
   tube([p[2],[-.712,.216+(.052*j),az],[-end*.86,.211-.126*j,az*1.61],[-end+j*.193,.041-.122*j,az*1.69]],t=>(lobster&&j===0?.013:.0036)*(1-t)**.74,(t,a)=>mix(lobster?0x813522:0xb86b3c,light,.13+.49*pow(.5+.5*cos(t*214),7)),137,9)
  }
  if(lobster)filament([[-.398,.083,.045*s],[-.459,.152,.063*s],[-.503,.181,.062*s]],.022,0xb87139)
  segment([-.436,.038,.034*s],[-.483,.031,.081*s],.018,.015,c,light)
  iris(-.485,.037,.081*s,.018,s,0x684626,.8)
  for(let j=0;j<6;j++){
   let z=s*(.014+.006*j)
   filament([[-.41,-.014,z],[-.492,-.036,z*1.2],[-.541,-.099+.016*j,z*1.4]],.0067,light)
  }
  for(let j=0;j<5;j++){
   let x=-.409+.058*j,d=(j-2)*.065,h=lobster?.25:.165
   let p=[[x,-.014,s*.062],[x+d*.12,-.068,s*.1],[x+d*.63,-.03,s*h*.746],[x+d,-.086,s*h],[x+1.19*d,-.18,s*h*1.21],[x+d+.03,-.224,s*h*1.17]]
   for(let i=0;i<5;i++)segment(p[i],p[i+1],(lobster?.021:.008)*(1-i*.139),i===4?0:(lobster?.017:.006)*(1-i*.125),c,light,lobster?2:0)
   let t=.083+j*.163,u=center(t),y=back(t)-.02
   vine([[u,y,.03*s],[u+.012,y-.058,.041*s],[u+.073,y-.124,.056*s]],t=>[.014*sin(PI*t)**.5,.004],light,10)
   for(let k=0;k<6;k++)filament([[u+.02+.006*k,y-.066-k*.008,.047*s],[u+.059+.007*k,y-.146+k*.003,.066*s]],.00125,light)
   if(lobster)egg(u,back(t)+.023,s*(.087-.007*j),.011,.012,.005,0xe6c991)
  }
 }
 let tip=back(1)+.039
 for(let i=-2;i<=2;i++){
  surface(28,36,(t,a)=>{
   let r=sin(PI*t)**.58,b=.046*cos(a)*r
   return [.352+.156*t-.017*abs(i)*t,tip-.027*t+.037*abs(i)*t+.009*sin(a)*r+.002*sin(b*436),i*(.011+.061*t)+b,mix(c,light,.12+.27*sin(17*a)+.46*t)]
  })
 }
}


function sharkFine(id,g){
 const whale=id===2,white=id===4,L=g.boundingBox.getSize(V()).x
 const {position:p,_fin:f,uv}=g.attributes,ring=new Map()
 for(let i=0;i<p.count;i++)if(f.getX(i)===0){
  let u=uv.getX(i),r=ring.get(u)||[p.getX(i)/L,Infinity,-Infinity,0]
  r[1]=min(r[1],p.getY(i)/L);r[2]=max(r[2],p.getY(i)/L);r[3]=max(r[3],abs(p.getZ(i))/L);ring.set(u,r)
 }
 let profile=[...ring.values()].sort((a,b)=>a[0]-b[0]).map(([x,y0,y1,w])=>[x,(y0+y1)/2,w,(y1-y0)/2,1])
 let center=sample(profile,-.19)[1],tip=whale?.362:white?.356:.274
 profile=profile.filter(r=>r[0]>(whale?-.309:-.435)&&r[0]<tip-.03)
 for(let r of profile){r[1]=(r[1]-center)*.63;r[2]*=whale?1.22:1.02;r[3]*=whale?.91:.97}
 profile.unshift(...(whale?[[-.5,.001,.001,.001,.69],[-.497,.002,.036,.012,.64],[-.484,.003,.066,.026,.74],[-.437,.003,.087,.045,.77],[-.37,.001,.089,.066,.84]]:
 [[-.5,.009,.001,.001,1],[-.488,.011,white?.009:.019,.01,1],[-.459,.009,white?.02:.029,.026,1]]))
 profile.push([tip,-.008,.013,.017,1],[tip+.04,.004,0,0,1])
 let dorsal=whale?0x284456:white?0x485869:0x5b6059,belly=0xd7d4bd
 function point(x,a){
   let [,y,w,h,shape]=sample(profile,x),v=cos(a),z=sin(a)
   let k=whale?1:.68,base=whale?-.335:-.325
   let stripe=0
   for(let j=0;j<5;j++){
    let dx=x-base-.018*j+.007*v*v+.008*v,width=(whale?.0023:.0016),cut=bell(dx/width)*smooth(.875,.55,abs(v+.01))
    w+=.0022*bell((dx+.004)/.0038)*smooth(.96,.49,abs(v))-.0034*cut
    stripe+=cut
   }
   if(whale)for(let j=0;j<3;j++)w+=.0033*bell((v-.15-.31*j-.08*sin(6*x))/.051)*smooth(-.32,-.19,x)*smooth(.35,.12,x)
   let seam=v+.31+.07*sin(x*17)+.02*sin(127*x)+.03*sin(x*239)
   let tone=mix(dorsal,belly,smooth(whale?-.03:.03,whale?-.19:-.094,seam))
   tone.multiplyScalar(1-.92*stripe)
   if(!whale&&!white)tone.multiplyScalar(1-.48*smooth(.05,.48,v)*smooth(.37,.84,sin(116*x+v*1.97+sin(x*29)*1.63)))
   return [x,y+h*signed(v,shape),w*signed(z,shape),tone]
 }
 surface(462,132,(u,a)=>point(-.5+u*(tip+.54),a))
 integrate(profile)
 function blade(rows,start,end){
  surface(55,26,(t,a)=>{
   let [,x1,x2,h]=sample(rows,t)
   return [x1+(x2-x1)*(.5-.5*cos(a)),start+(end-start)*t,h*sin(a)*(1+.36*cos(a)),mix(dorsal,0x263441,.27*t)]
  },end<start)
 }
 let dx=whale?-.005:white?-.075:-.184
 blade([[0,dx-.061,dx+.121,.019],[.48,dx-.035,dx+.08,.014],[.71,dx-.004,dx+.056,.009],[.91,dx+.024,dx+.053,.005],[1,dx+.045,dx+.045,0]],.019,whale?.167:white?.199:.166)
 blade([[0,tip-.106,tip-.012,.006],[.78,tip-.069,tip-.046,.004],[1,tip-.046,tip-.046,0]],0,.058)
 blade([[0,tip-.127,tip-.029,.007],[.65,tip-.077,tip-.042,.005],[1,tip-.03,tip-.03,0]],-.016,-.065)
 blade([[0,tip-.044,tip+.053,.014],[.32,tip+.014,tip+.067,.011],[.68,tip+.066,.453,.006],[.91,.464,.481,.003],[1,.5,.5,0]],-.018,whale?.181:white?.17:.162)
 blade([[0,tip-.019,tip+.059,.013],[.39,tip+.022,tip+.063,.009],[.76,tip+.067,tip+.096,.005],[1,tip+.119,tip+.119,0]],.018,whale?-.158:white?-.146:-.088)
 for(let s of sides){
  faceEye(point,whale?-.449:-.414,whale?1.65:1.42,whale?.0062:.009,s,dorsal,false,0x654635)
  if(whale)seam(point,-.5,-.462,t=>1.52+.36*t,.0029,0x181d1d,s)
  else seam(point,-.462,-.349,t=>PI-.83*t**.51+.19*sin(PI*t),.0025,0x2a2626,s)
  wing([[0,-.252,-.088,-.012,.021],[.38,-.219,-.09,-.039,.016],[.69,-.146,-.071,-.072,.009],[.88,-.098,-.054,-.093,.006],[1,-.028,-.028,-.105,.0001]],s*(whale?.207:.198),dorsal,whale?0x657984:0x929da1)
  wing([[0,.014,.124,-.021,.01],[.6,.069,.136,-.067,.007],[1,.145,.145,-.078,0]],s*.091,dorsal,0x949491)
 }
}


function integrate(rows){
 let volume=0,width=0
 for(let i=1;i<rows.length;i++){
   let [a,,w,h]=rows[i-1],[b,,u,v]=rows[i]
   volume+=Math.PI*(w*h+u*v)*.5*(b-a);width=Math.max(width,2*u)
 }
 if(!volumeData)volumeData={volume,width}
}

export function sculpture(id,L,raw){
 parts=[];seed=128;volumeData=null
 if(id===14)horseFine(id,raw)
 else if(id===15)squidFine(id,raw)
 else if(id===17)crabFine(id,raw)
 else if(id===18)crabFine(id,raw)
 else if(id===19)shrimpFine(id,raw)
 else if(id===20)shrimpFine(id,raw)
 else if(id===2)sharkFine(id,raw)
 else if(id===4)sharkFine(id,raw)
 else if(id===5)sharkFine(id,raw)
 else if(id===6)manatee()
 else if(id===7)dolphin()
 else if(id===8||id===9)pinnipedFine(id===8)
 else if(id<8)cetacean(id)
 else if(id<=9)pinniped(id)
 else if(id===13)clown()
 else if(id===14)horse()
 else if(id<17)ceph(id)
 else if(id<23)crust(id)
 else if(id<27)shell(id)
 else radial(id)
 let g=mergeGeometries(parts);parts.forEach(p=>p.dispose());parts=[];g.computeBoundingBox()
 let axis=id===14?'y':[17,24,27,28].includes(id)?'z':'x'
 let scale=L/(id===0?1:id===18?.451:id===19?.997:id===20?1.095:id>=21&&id<=22?1.052:g.boundingBox.getSize(V())[axis])
 g.scale(scale,scale,scale);g.computeBoundingBox();if(volumeData)g.userData={vol:volumeData.volume*scale**3,width:volumeData.width*scale}
 return new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:id===26?.22:.52}))
}
