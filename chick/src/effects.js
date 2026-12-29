import {clamp,predict,BLAST} from './physics';
import {ITEMS} from './items';
import {TAU,randStream} from './art';
const rnd=randStream(9392);
const flares={blast:['#ff8231','#fff674',BLAST],split:['#18ca91','#aaffd9',1.03],pierce:['#b26aff','#f7deff',1.16]};
const pickupColor={heart:'#ff6d78',bolt:'#ffdb2d',bomb:'#ff862a',split:'#49e3a8',pierce:'#c384ff'};
const trails=['#7ef1c7','#ffb1b3'];
const confetti=['#ffe562','#f77953','#fff9e0','#ffadd0','#66d5b9','#ff9d29'];
const bits=['#ffdaa1','#d78741','#ffe2b1','#efab62','#f6c088'];
function circle(c,x,y,r,col){
 c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill();
}
function sparkle(c,x,y,r,a=0,color='#fff8ae',shape=4){
 c.save();c.translate(x,y);c.rotate(a);c.beginPath();
 for(let i=0;i<shape*2;i++){
  const ang=i*Math.PI/shape,d=i%2===0?r:r*(shape===4?.35:.55);
  c.lineTo(Math.sin(ang)*d,-Math.cos(ang)*d);
 }
 c.closePath();c.fillStyle=color;c.fill();c.restore();
}
const smooth=x=>x*x*(3-2*x);
export class Effects{
 constructor(ctx,field,cornIcon){
  this.c=ctx;this.field=field;this.icon=cornIcon;
  this.clear();
  this.dust=Array.from({length:27},()=>[rnd(),.19+rnd()*.54,rnd()+.68,rnd()*12]);
 }
 clear(){this.bits=[];this.tail=[];this.path=[];this.tickets=[];this.start=null;this.blink=0;this.rings=[];this.waves=[];this.lastTail=[]}
 aim(s,match){
  this.path=s?.valid?predict(s,match.bodies):[];
 }
 emit(kind,p,time){
  const pickup=kind==='pickup',spring=kind==='bounce',get=kind==='get',land=kind==='land',happy=kind==='happy',burst=kind==='burst',foot=kind==='foot';
  if(get){
   this.tickets.push({p,start:time,carry:p.carried});
   this.blink=time+.3;
  }
  const flare=flares[kind];
  if(flare)this.waves.push({p,start:time,flare});
  if(kind==='launch'){this.tail=[];this.lastTail=[];return}
  if(kind==='ready'){this.tail=[];return}
  if(kind==='impact'&&p.kind==='soft')return;
  if(!flare&&!pickup&&!spring&&!get&&!land&&!burst&&!happy&&!foot&&kind!=='impact')return;
  const paper=p.kind==='paper'||p.kind==='wood'||burst;
  const n=flare?(kind==='blast'?28:17):pickup?17:spring?12:land?10:get?13:happy?34:burst?34:foot?4:Math.floor(clamp(p.speed*1.31,5,16));
  if(pickup||spring||get||paper)this.rings.push({x:p.x,y:p.y,z:p.z||0,start:time,large:burst});
  const scale=flare?flare[2]*.92:foot?.37:happy?1.86:get?.86:1;
  for(let i=0;i<n;i++){
   const ang=rnd()*(flare?TAU:Math.PI),len=(1.2+rnd()*2.7)*scale;
   const star=!land&&!foot&&!happy&&(i%4===0||get||flare&&i%3===1);
   const color=flare?flare[i%2]:pickup?pickupColor[p.id]:star?(i%2?'#fff18a':'#fffbe7'):paper?bits[i%bits.length]:happy?confetti[i%confetti.length]:'#fff9dc';
   this.bits.push({x:p.x+(rnd()-.5)*.55,y:land?Math.max(.07,p.y-.646):p.y,z:(p.z||0)+.38,
    vx:Math.cos(ang)*len,vy:Math.sin(ang)*len*(foot?.68:1)+(land?.21:.5),
    gravity:(foot?4:land?5:9.65),type:star?'star':land||foot?'puff':'piece',
    radius:star?.06+rnd()*.062:(.031+rnd()*.071)*(foot?.61:1),color,spin:rnd()*TAU,vel:rnd()*9,
    born:time,life:foot?.24+rnd()*.16:happy?.74+rnd()*.49:.33+rnd()*.46});
  }
  if(this.bits.length>145)this.bits.splice(0,this.bits.length-145);
 }
 draw(match,t,s){
  const {c,field}=this,{width:w,height:h,px}=field;c.clearRect(0,0,w,h);
  c.save();
  const unit=clamp(px/100,.56,1.45);
  for(const [x,y,size,phase] of this.dust) {
   c.globalAlpha=.27+.21*Math.sin(phase+t*1.8);
   circle(c,(x*w+t*(8+phase*.8))%w,y*h+15*Math.cos(phase+t),size*unit*1.71,'#fffddd');
  }
  c.globalAlpha=1;
  if(match.status==='idle')this.medallions(match,t,unit,s);
  for(const {b,index} of field.set.pieces){
   if(b.kind!=='corn'||b.removed)continue;
   const p=b.position;
   if(match.status==='idle'&&b.obscured){
    const target=field.project(p.x,p.y+.24,0),radius=Math.max(11,px*.5);
    c.save();c.translate(target.x,target.y);c.globalAlpha=.78;
    circle(c,0,0,radius,'#733f2899');c.lineWidth=1.85*unit;
    c.setLineDash([5*unit,4*unit]);c.strokeStyle='#fff6b9';c.stroke();c.globalAlpha=.94;
    c.drawImage(this.icon,-radius*.57,-radius*.77,radius*1.14,radius*1.54);c.restore();
   }
   for(let j=0;j<5;j++){
    const angle=j*TAU/5+t*.36+index;
    const seg=field.project(p.x+.714*Math.cos(angle),p.y+.23+.759*Math.sin(angle),p.z+.15);
    const k=.5+Math.sin(t*4+2.5*j)*.5;
    c.globalAlpha=.45+k*.55;
    sparkle(c,seg.x,seg.y,(6.1+k*9)*unit,.24,'#ffbc06');
    sparkle(c,seg.x,seg.y,(4.13+k*7)*unit,.24,'#fffbe0');
   }
  }
  c.globalAlpha=1;
  if(match.status==='flight')for(const [i,bird] of match.flock.entries()){
   if(bird.removed||bird.landed)continue;
   const p=bird.position,a=this.lastTail[i];
   if(!a||Math.hypot(a.x-p.x,a.y-p.y)>.18){
    const color=i?trails[i-1]:bird.layers?'#efbaff':bird.bomb?'#ffac52':match.powered?'#ffd52d':'#fffae8';
    const dot={x:p.x,y:p.y,z:p.z,born:t,color,mini:!!i};
    this.tail.push(dot);this.lastTail[i]=dot;
   }
  }
  this.tail=this.tail.filter(a=>t-a.born<.31);
  for(const a of this.tail){
   const p=field.project(a),k=1-(t-a.born)/.31;
   if(k>.82)continue;
   c.globalAlpha=.74*k;circle(c,p.x,p.y,(2.2+10*k)*unit*(a.mini?.72:1),a.color);
   if(match.powered&&!a.mini)sparkle(c,p.x,p.y-14*unit,(4+12*k)*unit,t*3);
  }
  for(let i=this.waves.length-1;i>=0;i--){
   const wave=this.waves[i],k=clamp((t-wave.start)/.46,0,1);
   if(k>=1){this.waves.splice(i,1);continue}
   const p=field.project(wave.p),[hue,light,extent]=wave.flare;
   const radius=px*extent*(1-(1-k)**3);
   c.save();c.translate(p.x,p.y);
   c.globalAlpha=.22*(1-k);circle(c,0,0,radius,light);
   c.globalAlpha=.92*(1-k);c.lineWidth=(16-12*k)*unit;c.strokeStyle=hue;c.stroke();
   c.strokeStyle='#fffde1';c.lineWidth=4*unit;c.stroke();
   for(let j=0;j<10;j++){
    const a=j*TAU/10+.23*k;
    sparkle(c,Math.cos(a)*radius,Math.sin(a)*radius,(14-7*k)*unit,a,light,5);
   }
   c.restore();
  }
  for(let i=this.rings.length-1;i>=0;i--){
   const ring=this.rings[i],k=(t-ring.start)/.28;
   if(k>=1){this.rings.splice(i,1);continue}
   const p=field.project(ring);c.globalAlpha=1-k;
   c.beginPath();c.arc(p.x,p.y,px*(.19+.77*Math.sqrt(k))*(ring.large?1.53:1),0,TAU);c.lineWidth=unit*5*(1-k);c.strokeStyle='#ffffbd';c.stroke();
  }
  for(let i=this.bits.length-1;i>=0;i--){
   const b=this.bits[i],d=t-b.born,k=d/b.life;
   if(k>=1){this.bits.splice(i,1);continue}
   const p=field.project(b.x+b.vx*d,b.y+b.vy*d-b.gravity*d*d/2,b.z+d*.2);
   const r=b.radius*px*(1-.36*k),angle=b.spin+b.vel*d;
   c.globalAlpha=clamp((1-k)*2.36,0,1);
   if(b.type==='puff'){
    c.globalAlpha*=.53;circle(c,p.x,p.y,r*(1+2.21*k),b.color);
   }else if(b.type==='piece'){
    c.save();c.translate(p.x,p.y);c.rotate(angle);c.fillStyle=b.color;
    c.fillRect(-r,-r*.48,r*2,r*(.32+.97*Math.abs(Math.cos(17*d))));c.restore();
   }else{
    sparkle(c,p.x,p.y,r*1.23,angle,'#ffa82d',5);sparkle(c,p.x,p.y,r,angle,b.color,5);
   }
  }
  c.globalAlpha=1;
  for(let i=this.tickets.length-1;i>=0;i--){
   const e=this.tickets[i],k=(t-e.start)/.75;
   if(k>=1){this.tickets.splice(i,1);continue}
   const p=field.project(e.p),end=e.carry?field.project(field.bird):this.target;
   const x=p.x+(end.x-p.x)*smooth(k),y=p.y+(end.y-p.y)*smooth(k)-Math.sin(k*Math.PI)*Math.min(141,h*.22);
   const r=px*(.83-k*.51);
   c.save();c.translate(x,y);c.rotate(.39+Math.sin(Math.PI*k)*.53);
   c.globalAlpha=clamp((1-k)*5,0,1);c.drawImage(this.icon,-r*.5,-r*.68,r,r*1.36);c.restore();
  }
  if(s?.valid)this.dots(s,t,unit);
  c.restore();
 }
 medallions(match,t,unit,s){
  const c=this.c,f=this.field,small=f.width<540;
  for(const item of match.tokens){
   if(match.taken.has(item.id))continue;
   const pos=f.project(item);
   const sc=clamp(f.px*.011,.49,1.55),r=clamp(f.px*.476,13,64);
   c.save();
   const {color:ink,label:text}=ITEMS[item.id];
   const size=clamp(sc*17.5,10,25);
   c.font='900 '+size+'px ui-rounded,"Arial Rounded MT Bold",sans-serif';c.textBaseline='middle';c.textAlign='center';
   const y=pos.y+r*.86;
   const w=c.measureText(text).width+size*.86,h=size*1.25;
   c.translate(pos.x,y);
   c.fillStyle=ink;c.strokeStyle='#fff7c9';c.lineWidth=1.8*unit;
   c.beginPath();c.roundRect(-w/2,-h/2,w,h,h/2);c.fill();c.stroke();
   c.fillStyle='#fff9da';c.fillText(text,0,.04*size);
   c.restore();
   if(!small&&!s){
    const x=pos.x-r*.72,z=pos.y-r*.63,k=(Math.sin(4*t+item.index*2)*.34+.78)*unit;
    sparkle(c,x,z,10*k,.17,'#fff8cc');
   }
  }
 }
 dots(s,t,u){
  const c=this.c,f=this.field,path=this.path;
  c.save();
  const paths=[path,...(path.branches||[])];
  if(s.bomb)for(const line of paths){
   const end=line.at(-1);if(!end?.hit)continue;
   const p=f.project(end);
   c.save();circle(c,p.x,p.y,f.px*BLAST,'#ff963424');
   c.lineWidth=2.5*u;c.setLineDash([7*u,6*u]);c.lineDashOffset=-t*13;
   c.strokeStyle='#fffbcc';c.stroke();c.lineDashOffset+=7*u;c.strokeStyle='#ef7920';c.stroke();c.restore();
  }
  c.shadowColor='rgba(99,54,26,.43)';c.shadowOffsetY=u*2;c.shadowBlur=2*u;
  for(const [j,line] of paths.entries()){
   const hue=j?trails[j-1]:s.pierce?'#dfafff':s.bomb?'#ffad53':s.boost?'#ffdc28':'#fffdf1';
   for(let i=0;i<line.length;i++){
    const node=line[i],p=f.project(node),k=i/line.length;
    const r=(6.9-3*k)*u*(j?.74:1);
    c.globalAlpha=1;
    if(node.hit){
     c.lineWidth=(j?2:3.5)*u;c.strokeStyle='white';c.beginPath();
     c.arc(p.x,p.y,((j?9:13.3)+Math.sin(t*5)*1.52)*u,0,TAU);c.stroke();
     circle(c,p.x,p.y,(j?4.4:6)*u,j?hue:'#ffb625');
    }else if(node.pierced){
     sparkle(c,p.x,p.y,16*u,.2,'#a65bfa');sparkle(c,p.x,p.y,10*u,.2,'#fffdea');
    }else{
     c.globalAlpha=.85+.15*Math.sin(k*15-t*9);
     circle(c,p.x,p.y,r,hue);
     if(hue!=='#fffdf1')circle(c,p.x,p.y,r*.54,'#fff9d9');
    }
   }
  }
  c.restore();
 }
}

