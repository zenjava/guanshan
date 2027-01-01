import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
const {cos,sin,PI,abs,max,min,sqrt,pow,exp}=Math, tau=PI*2, V=(...a)=>new T.Vector3(...a),C=c=>new T.Color(c)
const sat=x=>min(1,max(0,x)),smooth=(l,h,x)=>{let q=sat((x-l)/(h-l));return q*q*(3-2*q)},bell=x=>exp(-x*x)
const mix=(a,b,t)=>C(a).lerp(C(b),sat(t))
function sample(rows,t){
 let i=1;while(i<rows.length-1&&rows[i][0]<t)i++
 let a=rows[i-1],b=rows[i],p=rows[max(0,i-2)],q=rows[min(rows.length-1,i+1)],d=b[0]-a[0],s=sat((t-a[0])/d)
 return a.map((v,k)=>v+(b[k]-v)*s*s*(3-2*s)+d*s*(1-s)*((1-s)*(b[k]-p[k])/(b[0]-p[0])-s*(q[k]-v)/(q[0]-a[0])))
}

// Longitudinal station measurements, normalized to body length. See docs/wukong-marine.md.
const widths = [0.076655, 0.104048, 0.115726, 0.12628, 0.128819, 0.130682, 0.123983, 0.119866, 0.112442, 0.106668, 0.096612, 0.087939, 0.078796, 0.066907, 0.054322, 0.044211, 0.033303, 0.023903, 0.040497]
// CodePawl World Fish, Galeocerdo cuvier (CC0). Each row is [x, centerY, halfWidth, halfHeight].
const rings = [
  [-0.5, 0.0027558, 0, 0.0],
  [-0.4993665, 0.0027558, 0.0008005, 0.0038116],
  [-0.4992144, 0.0027406, 0.0008209, 0.003908],
  [-0.4987582, 0.0026852, 0.0008847, 0.0042066],
  [-0.4979983, 0.0025978, 0.0010037, 0.004755],
  [-0.4969353, 0.0024776, 0.0011948, 0.0056125],
  [-0.49557, 0.0023657, 0.001475, 0.0068166],
  [-0.4939036, 0.0021699, 0.0018748, 0.00843],
  [-0.4919373, 0.0021117, 0.0023516, 0.0101457],
  [-0.4896727, 0.0020948, 0.0029013, 0.0118221],
  [-0.4871118, 0.0020549, 0.0035427, 0.0134134],
  [-0.4842564, 0.0017516, 0.0044217, 0.0153241],
  [-0.4811089, 0.0016539, 0.0054576, 0.0171005],
  [-0.4776719, 0.0017684, 0.0067304, 0.0189035],
  [-0.473948, 0.0023174, 0.0081686, 0.0204777],
  [-0.4699403, 0.002572, 0.0098936, 0.022139],
  [-0.4656519, 0.002736, 0.0118538, 0.0237791],
  [-0.4610863, 0.0018482, 0.0147001, 0.0266557],
  [-0.4562472, 0.0002518, 0.0182493, 0.0302785],
  [-0.4511384, -0.0005888, 0.0214925, 0.0331627],
  [-0.4457641, -0.0009339, 0.0244484, 0.0358264],
  [-0.4401284, -0.0010984, 0.0268617, 0.0384142],
  [-0.434236, -0.0010916, 0.0286488, 0.0409332],
  [-0.4280916, -0.000929, 0.0302552, 0.0432284],
  [-0.4217, -0.0006948, 0.0318806, 0.0455509],
  [-0.4150665, -0.0003892, 0.0334312, 0.0477663],
  [-0.4081963, 1.74e-05, 0.0349261, 0.0499023],
  [-0.4010948, 0.0004566, 0.0363927, 0.0519977],
  [-0.393768, 0.0009582, 0.0377638, 0.0539568],
  [-0.3862214, 0.0016513, 0.0390419, 0.0557829],
  [-0.3784613, 0.0021191, 0.0405176, 0.0578913],
  [-0.3704938, 0.0026333, 0.0416447, 0.0595017],
  [-0.3623254, 0.003782, 0.0424728, 0.060685],
  [-0.3539625, 0.0045203, 0.0434685, 0.0621075],
  [-0.3454119, 0.0053011, 0.0440734, 0.0629719],
  [-0.3366803, 0.0058199, 0.0450159, 0.0643185],
  [-0.3277749, 0.0061949, 0.0459806, 0.0656968],
  [-0.3187027, 0.006314, 0.0469211, 0.0670407],
  [-0.309471, 0.0063932, 0.0479046, 0.0684458],
  [-0.3000872, 0.0063562, 0.0488652, 0.0698184],
  [-0.2905589, 0.0061873, 0.0496953, 0.0710044],
  [-0.2808935, 0.0060395, 0.0505233, 0.0721875],
  [-0.271099, 0.0058705, 0.0513782, 0.073409],
  [-0.2611831, 0.0055761, 0.0521862, 0.0745633],
  [-0.2511537, 0.0048652, 0.0526837, 0.0752742],
  [-0.241019, 0.0041051, 0.0532157, 0.0760343],
  [-0.230787, 0.0032022, 0.0538476, 0.0769371],
  [-0.2204659, 0.0022124, 0.0545404, 0.077927],
  [-0.210064, 0.0013446, 0.0551477, 0.0787948],
  [-0.1995896, 0.0004351, 0.0557843, 0.0797043],
  [-0.1890512, -0.0004857, 0.0560543, 0.0800901],
  [-0.1784571, -0.001267, 0.0560888, 0.0801394],
  [-0.1678158, -0.0019968, 0.0558693, 0.0798257],
  [-0.1571359, -0.0025007, 0.0556687, 0.0795392],
  [-0.1464259, -0.0029402, 0.0553611, 0.0790997],
  [-0.1356944, -0.0033036, 0.0548539, 0.0783749],
  [-0.1249499, -0.0035375, 0.0542184, 0.077467],
  [-0.1142012, -0.0034945, 0.0534514, 0.076371],
  [-0.1034568, -0.0033576, 0.0525302, 0.0750549],
  [-0.0927253, -0.0031806, 0.051464, 0.0735315],
  [-0.0820153, -0.0030136, 0.0503182, 0.0718943],
  [-0.0713353, -0.0028055, 0.049028, 0.070051],
  [-0.0606941, -0.0024296, 0.0475946, 0.0680029],
  [-0.0501, -0.0027101, 0.0463194, 0.0661809],
  [-0.0395615, -0.0024854, 0.045366, 0.0648187],
  [-0.0290871, -0.0019286, 0.0441369, 0.0630626],
  [-0.0186852, -0.0015573, 0.0433299, 0.0619095],
  [-0.0083641, -0.0012344, 0.0420816, 0.0601259],
  [0.0018679, -0.0009355, 0.0408289, 0.0583361],
  [0.0120026, -0.0006969, 0.0395979, 0.0565772],
  [0.0220319, -0.0005801, 0.0385211, 0.0550388],
  [0.0319479, -0.000503, 0.0373645, 0.0533862],
  [0.0417424, -0.0002669, 0.03607, 0.0515366],
  [0.0514077, -0.0002133, 0.0346955, 0.0495727],
  [0.0609361, -6.6e-05, 0.0333189, 0.0476058],
  [0.0703199, 8.97e-05, 0.0320238, 0.0457555],
  [0.0795516, 0.000218, 0.0307031, 0.0438684],
  [0.0886238, 0.0002609, 0.0294928, 0.0421392],
  [0.0975292, 4.22e-05, 0.0281434, 0.0402112],
  [0.1062607, 9.47e-05, 0.0270259, 0.0386144],
  [0.1148114, 4.31e-05, 0.0258943, 0.0370631],
  [0.1231743, -5.95e-05, 0.0246769, 0.0355844],
  [0.1313427, -4.07e-05, 0.023441, 0.0342229],
  [0.1393102, -0.000113, 0.0221069, 0.0328106],
  [0.1470703, -8.66e-05, 0.0208056, 0.0314961],
  [0.1546168, -0.0001307, 0.0194227, 0.0300694],
  [0.1619437, -0.0002825, 0.0181477, 0.02879],
  [0.1690451, -0.0004894, 0.0169341, 0.0275678],
  [0.1759154, -0.0006518, 0.0158179, 0.0264472],
  [0.1825489, -0.000735, 0.0147591, 0.0253527],
  [0.1889405, -0.0008655, 0.0137391, 0.0242434],
  [0.1950849, -0.0009779, 0.0128058, 0.023198],
  [0.2009773, -0.0008869, 0.0119687, 0.0222369],
  [0.2066129, -0.0009878, 0.0112154, 0.0213424],
  [0.2119873, -0.0009847, 0.0105931, 0.0206132],
  [0.2170961, -0.0010559, 0.0099437, 0.0197499],
  [0.2219352, -0.0010105, 0.0094236, 0.0190656],
  [0.2265007, -0.000908, 0.009045, 0.0186015],
  [0.2307891, -0.0009292, 0.0086533, 0.0180508],
  [0.2347969, -0.0008288, 0.0083435, 0.0176169],
  [0.2385207, -0.0007391, 0.0080688, 0.01721],
  [0.2419578, -0.0007602, 0.0077994, 0.0167728],
  [0.2451053, -0.0007602, 0.0075549, 0.0163532],
  [0.2479606, -0.000718, 0.007381, 0.0160569],
  [0.2505216, -0.0006463, 0.0071644, 0.0156437],
  [0.2527862, -0.0004953, 0.0068361, 0.0149662],
  [0.2547524, -0.0003457, 0.006257, 0.0137226],
  [0.2564189, -0.0001683, 0.0054704, 0.0120107],
  [0.2577842, 1.37e-05, 0.004804, 0.0105544],
  [0.2588472, 0.0001271, 0.0042994, 0.0094489],
  [0.2596071, 0.0001917, 0.0039468, 0.008675],
  [0.2600633, 0.0002167, 0.0037415, 0.0082243],
  [0.2602154, 0.0002217, 0.0036746, 0.0080773],
  [0.2608489, 0.0002217, 0, 0.0]
]
const sides=[-1,1]
const geometryCache = new Map()

// Build once on first use. The local nose points along -X, the visitor faces +Z.
export function marineGeometry(id,length){
 if(geometryCache.has(id))return geometryCache.get(id)
 const parts=[]
 if(id==='giantSquid')squidFine()
 else if(id==='blueWhale')blueWhale()
 else tigerShark()
 const g=mergeGeometries(parts)
 for(const part of parts)part.dispose()
 g.computeBoundingBox()
 // The fluke tips extend behind the blue whale's tail notch.
 const size=length/(id==='blueWhale'?1:g.boundingBox.getSize(V()).x)
 g.scale(size,size,size)
 g.computeBoundingSphere()
 g.boundingSphere.radius+=.09*length
 geometryCache.set(id,g)
 return g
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
  function signed(n,p){return Math.sign(n)*abs(n)**p}
  function loft(rows,color,detail=136,segments=68,alter=null){
   let lo=rows[0][0],range=rows.at(-1)[0]-lo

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
  function squidFine(){
   const c=0x8a3128
   loft([[-.5,.016,.001,.001],[-.477,.011,.012,.011],[-.428,.006,.026,.024],[-.352,.003,.034,.036],[-.289,.001,.036,.037],[-.245,0,.032,.033],[-.237,0,.033,.034],[-.235,0,.023,.024]],(x,a)=>mix(c,0xe19e78,.21-.21*cos(a)+.1*sin(a*15)+.058*sin(201*x+a)),154,88,(p,x,a)=>{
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



  function blueWhale(){
   const top=0x526b80,below=0xc4d1d0
   const depth=[0,.014,.024,.037,.051,.059,.065,.066,.065,.061,.057,.051,.046,.041,.037,.031,.026,.021,.015,.009,.001]
   const profile=[[0,0,0,0],[.003,.013,.005,-.001],[.013,.023,.009,-.002],...widths.map((v,i)=>[(i+1)*.05,v/2,depth[i+1],-.008*bell((i-3)/3)+.005*bell((i-13)/4)]),[.985,.01,.002,0],[1,.0001,.0001,0]]
   function pt(u,a){
    let [,w,h,cy]=sample(profile,u),k=cos(a),z=sin(a),v=abs(a-PI),x=u-.5
    let col=mix(top,below,smooth(.05,-.97,k))
    {
     const mask=smooth(.02,.105,u)*smooth(.56,.39,u)*smooth(1.64,1.4,v)
     let crease=pow(.5+.5*cos(72*v*(1-.14*u)),5)*mask
     h-=crease*.00067;w-=crease*.00048
     h+=.0024*bell(z/.067)*smooth(.005,.06,u)*smooth(.24,.19,u)*max(0,k)
     col=mix(top,below,.14+.75*smooth(.16,-.84,k)+.1*mask)
     col.multiplyScalar(1-.34*crease-.18*bell((u-.17)/.1)*max(0,k))
    }
    {
      let f=sat((u-.001)/.2),dist=abs(a-PI)-(PI-1.2-.72*f**1.45),m=smooth(.214,.197,u)
      let ridge=(.0016*bell((dist+.114)/.091)-.001*bell(dist/.047))*m
      w+=ridge;h+=ridge
      col.multiplyScalar(1-.45*bell(dist/.06)*m)
    }
    return [x,cy+k*h,z*w,col]
   }
   surface(256,410,pt)
   for(const s of sides){
     const y=0,span=.121,u=.212,ang=1.81
     wing([[0,.415,.5,y,.010],[.09,.421,.506,y,.010],[.45,.446,.493,y+.005,.007],[.84,.489,.51,y+.009,.003],[1,.525,.525,y+.023,0]],span*s,top,below)
     faceEye((x,a)=>pt(x+.5,a),u-.5,ang,.0027,s,top,true)
     const lip=[]
     for(let i=0;i<=40;i++){
      const f=i/40,a=1.2+.72*f**1.45
      const [x,y,z]=pt(.001+(u-.012)*f,a)
      lip.push([x,y,s*z])
     }
     tube(lip,t=>.00087*pow(sin(PI*t),.31),0x222934,68)
     const [bx,by]=pt(.195,0)
     egg(bx,by-.0022,s*.005,.016,.0032,.0065,0x566b78,.21)
     egg(bx,by+.0009,s*.0046,.010,.00061,.0018,0x1d2931,.21)
     const fx=-.223,w=sample(profile,fx+.5)[1],long=.16
    wing([[0,fx,fx+.08,-.015,.017],[.34,fx+.031,fx+.108,-.04,.015],[.76,fx+long*.64,fx+long,-.067,.008],[1,fx+long*1.14,fx+long*1.14,-.077,0]],s*(w+(.087)),top,below)
   }
    wing([[0,.171,.289,0,.012],[.65,.193,.282,0,.009],[.78,.212,.266,0,.005],[.91,.23,.253,0,.003],[1,.26,.26,0,0]],.053,top,top,true)

  }
  function tigerShark(){
   const center=sample(rings,-.19)[1],tip=.274
   const profile=rings.filter(r=>r[0]>-.435&&r[0]<tip-.03).map(([x,y,w,h])=>[x,(y-center)*.63,w*1.02,h*.97,1])
   profile.unshift([-.5,.009,.001,.001,1],[-.488,.011,.019,.01,1],[-.459,.009,.029,.026,1])
   profile.push([tip,-.008,.013,.017,1],[tip+.04,.004,0,0,1])
   const dorsal=0x5b6059,belly=0xd7d4bd
   function point(x,a){
     let [,y,w,h,shape]=sample(profile,x),v=cos(a),z=sin(a)
     const base=-.325
     let stripe=0
     for(let j=0;j<5;j++){
      let dx=x-base-.018*j+.007*v*v+.008*v,width=(.0016),cut=bell(dx/width)*smooth(.875,.55,abs(v+.01))
      w+=.0022*bell((dx+.004)/.0038)*smooth(.96,.49,abs(v))-.0034*cut
      stripe+=cut
     }
     let seam=v+.31+.07*sin(x*17)+.02*sin(127*x)+.03*sin(x*239)
     let tone=mix(dorsal,belly,smooth(.03,-.094,seam))
     tone.multiplyScalar(1-.92*stripe)
     tone.multiplyScalar(1-.48*smooth(.05,.48,v)*smooth(.37,.84,sin(116*x+v*1.97+sin(x*29)*1.63)))
     return [x,y+h*signed(v,shape),w*signed(z,shape),tone]
   }
   surface(462,132,(u,a)=>point(-.5+u*(tip+.54),a))
   function blade(rows,start,end){
    surface(55,26,(t,a)=>{
     let [,x1,x2,h]=sample(rows,t)
     return [x1+(x2-x1)*(.5-.5*cos(a)),start+(end-start)*t,h*sin(a)*(1+.36*cos(a)),mix(dorsal,0x263441,.27*t)]
    },end<start)
   }
   let dx=-.184
   blade([[0,dx-.061,dx+.121,.019],[.48,dx-.035,dx+.08,.014],[.71,dx-.004,dx+.056,.009],[.91,dx+.024,dx+.053,.005],[1,dx+.045,dx+.045,0]],.019,.166)
   blade([[0,tip-.106,tip-.012,.006],[.78,tip-.069,tip-.046,.004],[1,tip-.046,tip-.046,0]],0,.058)
   blade([[0,tip-.127,tip-.029,.007],[.65,tip-.077,tip-.042,.005],[1,tip-.03,tip-.03,0]],-.016,-.065)
   blade([[0,tip-.044,tip+.053,.014],[.32,tip+.014,tip+.067,.011],[.68,tip+.066,.453,.006],[.91,.464,.481,.003],[1,.5,.5,0]],-.018,.162)
   blade([[0,tip-.019,tip+.059,.013],[.39,tip+.022,tip+.063,.009],[.76,tip+.067,tip+.096,.005],[1,tip+.119,tip+.119,0]],.018,-.088)
   for(let s of sides){
    faceEye(point,-.414,1.42,.009,s,dorsal,false,0x654635)
    seam(point,-.462,-.349,t=>PI-.83*t**.51+.19*sin(PI*t),.0025,0x2a2626,s)
    wing([[0,-.252,-.088,-.012,.021],[.38,-.219,-.09,-.039,.016],[.69,-.146,-.071,-.072,.009],[.88,-.098,-.054,-.093,.006],[1,-.028,-.028,-.105,.0001]],s*(.198),dorsal,0x929da1)
    wing([[0,.014,.124,-.021,.01],[.6,.069,.136,-.067,.007],[1,.145,.145,-.078,0]],s*.091,dorsal,0x949491)
   }
  }

}
