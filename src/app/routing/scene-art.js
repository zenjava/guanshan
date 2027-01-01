// Painted at menu open, without another WebGL renderer or external images.
const {PI,cos,sin}=Math, TAU=2*PI;
function seed(x){return ()=>((x=(Math.imul(x,1664525)+1013904223)>>>0)/4294967296)}
const colors={
 village:['#244e58','#81a596','#ffd393','#3d635c','#102f34'],
 woods:['#2d5349','#9ba475','#ffe5a9','#536e4e','#162e2b'],
 ocean:['#255e78','#6baab3','#ffe9c3','#447580','#0a465e'],
 lake:['#123f48','#79a797','#ffde9d','#396a68','#0e4143'],
 raft:['#254853','#789d83','#ffcb91','#345955','#163f4b'],
 sky:['#17486d','#82bcd3','#ffe2a5','#556d8b','#1d4361'],
 heaven:['#3a4c75','#a3989f','#ffe0a1','#5f647f','#212d4b'],
 night:['#061429','#172f57','#91b4c5','#213451','#071828'],
 deep:['#13758c','#185d70','#063144','#063443','#061727'],
 cave:['#080e21','#323345','#db8d52','#463742','#0c1118'],
 field:['#2d4548','#9c9f78','#ffd7a4','#7d7656','#383b33'],
 alleys:['#413639','#b9735e','#ffd8a6','#805447','#412c2a'],
 port:['#263845','#7696ab','#f3d6ae','#4c6174','#283641'],
 race:['#334442','#b79469','#ffe0ad','#78613f','#33352c'],
 road:['#3d3a59','#be766d','#ffc290','#6c5058','#292736'],
 snow:['#264662','#8ab6c4','#ffebd2','#7c949e','#495c74'],
 fleet:['#203b51','#6892a7','#f5ceab','#435965','#102e40'],
 court:['#283d54','#6a879d','#ffbc82','#565971','#242940'],
}
const coast=['lake','ocean','fleet','raft','port']
export function sceneArt(s,w=200,h=112){
 const cv=document.createElement('canvas');cv.width=w;cv.height=h
 const c=cv.getContext('2d'),style=s.style, id=s.parent||s.id
 let n=[...s.id].reduce((n,k)=>n*33+k.charCodeAt(0)|0,8421),rng=seed(n)
 const [top,haze,horizon,mid,low]=colors[style],night=style==='night',under=style==='deep',coastal=coast.includes(style)
 const large=w>500, detail=large?1:.32
 c.scale(w/1600,h/900)
 const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
 const poly=(pts,col,stroke=0)=>{c.beginPath();c.moveTo(...pts[0]);for(let j=1;j<pts.length;j++)c.lineTo(...pts[j]);if(stroke){c.lineWidth=stroke;c.strokeStyle=col;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}}
 const disc=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill()}
 const grad=c.createLinearGradient(0,0,0,765);grad.addColorStop(0,top);grad.addColorStop(.38,haze);grad.addColorStop(.75,horizon);grad.addColorStop(1,mid)
 rect(0,0,1600,900,grad)
 function mist(x,y,w,h,col){
  c.save();c.translate(x,y);c.scale(w,h)
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');rect(-1,-1,2,2,g);c.restore()
 }
 if(night)for(let i=0;i<1500*detail;i++)disc(1600*rng(),rng()*520,.25+1.35*rng(),'#fff8d7b2')
 const sunX=large?1192:1050+400*rng(),sunY=large?239:220+110*rng()
 if(!under&&style!=='cave'){
  mist(sunX,sunY,420,386,night?'#92deff60':'#ffdc948d')
  mist(sunX,sunY,172,172,night?'#cbedff60':'#ffebad99')
  disc(sunX,sunY,large?52:99,night?'#e2f5fc':'#fff0c5')
  for(let i=0;i<39;i++)mist(rng()*1600,130+rng()*280,70+rng()*440,2+rng()*18,'#fff3cc2a')
 }
 const mountain=(j,x)=>{
  const u=x/1600,a=j*1.771+n*.0001
  let y=283+72*j+75*sin(15*u+a)+54*cos(20*u+j)+17*cos(43*u+2*a)+11*sin(x*.1+a)+5*cos(x*.34+a)+3*sin(x*.65+a)
  if(style==='snow')y-=110
  if(style==='sky'||style==='heaven')y+=112
  if(coastal)y+=142
  return y-113*(Math.abs(2*u-1)**2)+50*Math.exp(-(((x-sunX)/190)**2))
 }
 function pine(x,y,r,col){
  c.save();c.translate(x,y);c.scale(r,r)
  poly([[-3,0],[0,-122],[4,0]],col)
  for(let j=0;j<10;j++){
   const h=-115+j*10,w=8+2.3*j
   poly([[0,h-15],[w*(1+rng()*.35),h+20],[3,h+15],[0,h+25],[-w*(1+rng()*.35),h+22]],col)
  }c.restore()
 }
 for(let j=0;j<5;j++){
  if(under&&j<3)continue
  const color=j<2?mid:j===2?mid:low
  c.globalAlpha=[.35,.57,.8,.73,.91][j]
  const pts=[[0,900]]
  for(let x=0;x<=1604;x+=large?2:5)pts.push([x,mountain(j,x)+rng()*4])
  poly([...pts,[1600,900]],color)
  if(j>=2&&!coastal)for(let k=0;k<100*detail;k++){let x=rng()*1600;pine(x,mountain(j,x)+10,(.06+rng()*.24)*j/5,color)}
  c.globalAlpha=1
  for(let k=0;k<15;k++)mist(rng()*1600,343+67*j+109*rng(),180+340*rng(),11+52*rng(),horizon+'2b')
 }
 if(coastal||under){
   let g=c.createLinearGradient(0,590,0,900);g.addColorStop(0,mid);g.addColorStop(1,low)
   rect(0,590,1600,310,g)
   for(let i=0;i<1580*detail;i++){
    let x=rng()*1600,y=592+rng()*310
    rect(x,y,6+rng()*55,rng()*2.3,Math.abs(x-sunX)<rng()*200?'#ffe49d70':'#f0fff529')
   }
 }
 function pagoda(x,y,scale,storeys=3){
  c.save();c.translate(x,y);c.scale(scale,scale)
  for(let j=0;j<storeys;j++){
    const w=144-j*15,t=-j*105
    rect(-w,t-103,w*2,103,low)
    for(let k=-2;k<=2;k++)for(let z=0;z<4;z++){
     let a=k*w*.347+(z-1.5)*w*.056;rect(a,t-71,w*.04,47,rng()<.19?'#a87845':'#ecc17a')
    }
    const d=w*1.52
    poly([[-d,t-121],[-d*.8,t-114],[-w,t-114],[-.62*w,t-133],[0,t-190],[.62*w,t-133],[w,t-114],[d*.8,t-114],[d,t-121],[d*.86,t-93],[0,t-92],[-d*.86,t-93]],low)
    poly([[-d,t-121],[-d*.8,t-114],[-w*.5,t-141],[0,t-190],[w*.5,t-141],[d*.8,t-114],[d,t-121]],'#f6d592bb',3)
    for(let k of [-1,1]){rect(k*(d-36),t-95,3,31,low);disc(k*(d-36),t-63,10,'#eb8652')}
  }
  rect(-3,-storeys*105-137,6,62,low);disc(0,-storeys*105-128,10,low)
  c.restore()
 }
 if(['village','heaven','night','alleys'].includes(style)){
  pagoda(large?340:1060,large?542:685,large?.45:1,style==='heaven'?5:3)
  for(let i=0;i<11;i++){
    const x=rng()*1600,y=580+rng()*105
    pagoda(x,y,.24+rng()*.45,1)
  }
  mist(720,513,1181,85,horizon+'3e')
 }
 if(['woods','village','field','snow','race','road','court'].includes(style)){
   for(let j=0;j<31*detail;j++){
    const x=(j%2?1600:0)+(j%2?-1:1)*rng()*510
    pine(x,741,1.1+2.6*rng(),low)
   }
 }
 if(['fleet','port','ocean'].includes(style)){
  const x=large?476:1010,y=large?601:669,q=large?.39:1.1
  c.save();c.translate(x,y);c.scale(q,q)
  poly([[-240,-80],[240,-80],[158,0],[-190,0]],low)
  if(style==='ocean'){poly([[-141,-89],[0,-310],[0,-89]],'#ffda9c');poly([[15,-271],[160,-95],[15,-95]],'#ffeccc')}
  else {rect(-113,-120,245,42,low);rect(-43,-170,132,55,low);rect(13,-230,9,74,low);rect(-43,-191,90,6,low)}
  c.restore()
 }
 if(style==='cave'||under){
  const count=156
  for(let i=0;i<count;i++){
    let x=1600*i/count
    const v=(.3+.7*(Math.abs(x/800-1)**2))*(.2+.8*rng())
    if(!under)poly([[x-62,0],[x,553*v+74],[x+99,0]],low)
    poly([[x-53,900],[x,805-300*v],[x+29,900]],low)
  }
  if(under)for(let i=0;i<18;i++){
    const x=rng()*1600,y=rng()*720,w=6+27*rng()
    poly([[x,y],[x+w,y-w*.34],[x+w*2,y],[x+2.6*w,y-.35*w],[x+2.6*w,y+.35*w],[x+2*w,y],[x+w,y+w*.34]],'#042d3ba0')
  }
  mist(783,360,390,420,under?'#36cccc40':'#ff8d3733')
 }
 if(id==='drones')for(let j=0;j<4;j++){
   const x=570+750*rng(),y=150+180*rng(),r=83+103*rng()
   for(let i=0;i<36;i++){let a=i*TAU/36;poly([[x+r*.25*sin(a),y+r*.25*cos(a)],[x+r*sin(a),y+r*cos(a)]],j%2?'#ffbf72':'#8df9f2',3)}
 }
 if(!large&&id==='person'){pine(1290,745,2.2,low);pine(1460,775,4,low)}
 if(!under&&style!=='cave'&&!night)for(let j=0;j<8;j++){
  const x=672+240*rng(),y=173+103*rng(),r=5+rng()*12
  poly([[x-r,y],[x-r*.2,y+2],[x,y+4],[x+r,y-2],[x+r*.2,y+6],[x,y+10]],low+'90')
 }
 return cv
}
