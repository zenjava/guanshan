import { Color, Vector3 } from 'three';
import { spellPulses } from '../sky-skills.js';

const {PI,min,max,sin,cos,sqrt}=Math, TAU=PI*2;
const V=()=>new Vector3(),C=c=>new Color(c);
const ivory=C('#fffee0'),gilt=C('#ffc143'),copper=C('#b65e28'),blue=C('#188da8'),jade=C('#87f8be');
const spectrum=['#ff7555','#58eac9','#f9d67c','#c6aeff','#7fd0fc'].map(C);
const clamp=x=>min(1,max(0,x));

// Inlaid faces behind the existing wire silhouettes. Only the player's
// travelling skill gets a wind-up; an opponent's warning remains unobscured.
export function treasureStrokes({add,beam,tint,glow,polar}){
  const a=V(),b=V(),c=V(),d=V(),p=V(),q=V(),r=V(),x=V(),y=V(),z=V();
  function tier(at,h,radius,top,height,n,angle,color,alpha){
    for(let i=0;i<n;i++){
      const phi=angle+i*TAU/n,next=phi+TAU/n;
      polar(a,at,phi,radius,h);
      polar(b,at,next,radius,h);
      polar(c,at,next,top,h+height);
      polar(d,at,phi,top,h+height);
      tint.quad(a,b,c,d,i%2?color:copper,alpha*.82,alpha*.6);
      beam(a,b,.037,ivory,.9*alpha);
      beam(b,c,.032,color,alpha,alpha*.46);
    }
  }
  function sigil(id,at,h,t,color,alpha){
    if(id==='ziya'){
      const angle=t*.61+PI/4;
      tier(at,h,1.57,1.57,.31,4,angle,color,alpha);
      tier(at,h+.31,1.64,1.19,.17,4,angle,gilt,alpha);
      tier(at,h+.48,1.19,.53,.18,4,angle,color,alpha);
      for(let i=0;i<4;i++){
        const phi=angle+i*PI*.5;
        polar(a,at,phi,.5,h+.59);
        for(let j=1;j<=10;j++){
          const k=j/10;
          polar(b,at,phi,.5*(1-k),h+.59+.71*sin(k*PI*.5));
          beam(a,b,.18,j%4?color:ivory,alpha);a.copy(b);
        }
      }
    }else for(let k=0;k<7;k++){
      const radius=1.57-.162*k,y=h+k*.52;
      tier(at,y+.084,radius,radius*.64,.31,6,0,color,alpha);
      for(let j=0;j<6;j++){
        polar(a,at,j*TAU/6,radius,y+.095);
        polar(b,at,j*TAU/6,1.11*radius,y+.221);
        beam(a,b,.061,ivory,alpha);
      }
    }
  }
  function ray(id,from,to,u,t,color,alpha){
    p.copy(from);p.y+=id==='yang'?1.38:1.15;
    q.copy(to);q.y+=id==='yang'?1.07:.96;
    z.subVectors(q,p).normalize();x.set(-z.z,0,z.x).normalize();
    if(!x.lengthSq())x.set(1,0,0);
    y.crossVectors(x,z).normalize();
    r.lerpVectors(p,q,u);
    if(id==='yang')for(let side=-1;side<=1;side+=2){
      for(let i=0;i<=18;i++){
        const j=i/18;
        b.copy(p).addScaledVector(x,(2*j-1)*.71).addScaledVector(y,side*.29*sin(j*PI));
        if(i)beam(a,b,.067,i%3?color:ivory,alpha);a.copy(b);
      }
    }
    for(let sign=-1;sign<=1;sign+=2){
      const width=id==='qiong'?.68:id==='huang'?.32:.23;
      for(let i=0;i<=22;i++){
        const f=i/22,phi=t*13+sign*PI*.5+f*6.28;
        const rad=width*(.37+.69*sin(f*PI));
        c.lerpVectors(p,r,f).addScaledVector(x,cos(phi)*rad).addScaledVector(y,sin(phi)*rad);
        d.copy(c).addScaledVector(y,.19*sign*sin(PI*f));
        if(i){
          tint.quad(a,b,d,c,color,.42*alpha,.56*alpha);
          beam(a,c,.04,ivory,.76*alpha,.68*alpha);
        }
        a.copy(c);b.copy(d);
      }
    }
    if(id==='huang'){
      for(let i=0;i<8;i++){
        const phi=i*PI/4;
        a.copy(r).addScaledVector(z,-1.18).addScaledVector(x,.25*cos(phi)).addScaledVector(y,.25*sin(phi));
        b.copy(a).addScaledVector(z,-.76).addScaledVector(y,.28*sin(7*t+i));
        beam(r,a,.084,ivory,alpha);
        beam(a,b,.12,i%2?gilt:copper,alpha,0);
      }
    }
  }
  function storm(id,at,t,u,color,alpha){
    for(let i=0;i<5;i++){
      const phi=i*2.39996,shift=sin(11*i+t*8)*.4;
      polar(a,at,phi,.03,id==='lei'?(1-u)*6.2+2.6:.74);
      for(let j=1;j<=7;j++){
        const k=j/7;
        polar(b,at,phi+shift*cos(j*3.1+t*11),k*2.86,a.y-at.y+.131*sin(i+j)-.078);
        beam(a,b,.073*(1-.7*k),j%3?color:ivory,alpha*(1-k*.8));
        if(j%3===0){
          polar(c,at,phi+.39,k*3.38,b.y-at.y+.49);beam(b,c,.029,ivory,alpha*.72,0);
        }
        a.copy(b);
      }
    }
  }
  function petals(id,at,t,u,color,alpha){
    const water=id==='longji',fire=id==='taiyi',pearls=id==='gongming';
    const count=fire?9:pearls?24:water?32:16;
    for(let i=0;i<count;i++){
      const phi=TAU*i/count+t*(fire?2.2:pearls?1.98:.83);
      const life=(t*1.63+i*.395)%1;
      const radius=fire?2.5+.6*u:pearls?4.32-3.3*u+.23*(i%3):water?.52+3.7*u:.48+2.2*u;
      const h=water?.23:pearls?.58+(1-u)*3+u*.48*(i%3):.14;
      polar(a,at,phi,radius,h);
      polar(b,at,phi+.087,radius+.19,h+.22);
      polar(c,at,phi+.12,radius+.08,h+.49);
      polar(d,at,phi-.048,radius-.16,h+.27);
      if(fire){
        polar(c,at,phi+.68,radius*.66,2.18+.92*sin(3*phi+t*9));
        polar(d,at,phi-.15,radius,.32);
      }else if(water){
        polar(c,at,phi+.18,radius+.48*life,.27+1.38*life*(1-life));
        polar(d,at,phi-.07,radius-.18,.44);
      }else if(pearls){
        a.y-=.13;b.y-=.28;c.y-=.27;d.y-=.12;
      }else if(id==='tuxing'){
        polar(c,at,phi,radius+.33,.45+1.15*sin(i*1.9)**2);
        polar(d,at,phi-.15,radius,.22);
      }else{
        polar(c,at,phi+.11,radius+1.41*life,h+.92*sin(i+t*7));
      }
      const col=id==='deng'?spectrum[i%5]:fire&&i%2?gilt:water&&i%2?blue:color;
      tint.quad(a,b,c,d,col,alpha*.57,alpha*.28);
      beam(b,c,.04,water||pearls?ivory:col,alpha,.21*alpha);
      if(water||fire||pearls){
        p.copy(c);p.y+=.065+life*.073;
        beam(c,p,.067,ivory,alpha*(1-life));
      }
    }
  }
  function cast(skill,from,to,delay,color){
    if(!skill)return;
    const id=skill.id,span=skill.shield?.51:spellPulses(skill).at(-1).delay+.54;
    add(span,f=>{
      const t=f*span,u=clamp(t/max(.02,delay)),alpha=min(1,t*16,2.1*(1-f));
      // Short converging strokes tie every distant strike to its caster.
      if(t<.38){
        const k=t/.38;
        for(let i=0;i<6;i++){
          const phi=i*PI/3+t*6;
          polar(a,from,phi,(1-k)*.76,.41+1.08*k);
          polar(b,from,phi+.54,(1-k)*.97,.26+k);
          beam(a,b,.064,color,alpha*(1-k),0);
        }
      }
      if(id==='ziya'||id==='jing')sigil(id,to,(1-u*u)*6+.1,t,color,alpha);
      else if(id==='yang'||id==='qiong'||id==='huang')ray(id,from,to,u,t,color,alpha);
      else if(id==='lei'||id==='wenzhong')storm(id,to,t,u,color,alpha);
      else if(id!=='yun')petals(id,to,t,u,color,alpha);
    });
  }
  function ward(at,t,alpha){
    for(let i=0;i<12;i++){
      const phi=i*PI/6+t*.48;
      polar(a,at,phi,1.14,1.06);
      polar(b,at,phi+PI/12,.91,.49);
      polar(c,at,phi+PI/6,1.14,1.06);
      polar(d,at,phi+PI/12,.87,1.82);
      tint.quad(a,b,c,d,jade,.077*alpha,.027*alpha);
      glow.quad(a,b,c,d,jade,.075*alpha,.014*alpha);
      const blink=(.61+.34*cos(i*.52-t*3))*alpha;
      beam(d,a,.031,jade,blink);beam(a,b,.024,gilt,blink);
    }
  }
  return {cast,ward};
}
