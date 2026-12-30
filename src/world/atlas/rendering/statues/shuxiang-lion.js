// H026–H029. The head turns to the statue's left. The body advances
// under the saddle, with the forelegs bearing on either side of the bib.
import {sin,cos,PI,TAU,span,stroke,profile,L,sides,petals,move} from './gold-craft.js';
import {gilt as g,lion} from './wenshu-pigments.js';
import {lionHead,mane} from './shuxiang-head.js';
import {cast} from './gold-fabric.js';
import {tint} from './mesh.js';

const {blue,sky,red,moss:leaf,pine:deep}=lion;

function leg(k,s,front,detail){
  const x=s*(front?8.11:7.63)-1.16,z=front?10.91:-8.54;
  const curve=profile([
    [1.52,2.73,2.24,1.04,.05],[3.1,2.31,2.31,.85,-.18],[5.57,2.08,2.12,.68,-.35],
    [10.81,2.44,2.62,.19,front?-.63:-1.51],[13.67,2.84,2.91,.21,front?-.12:-2.84],
    [16.74,3.07,3.12,.48,front?.07:-1.44],[20.27,3.46,3.37,.24,.38],
    [24.1,3.88,3.84,-.34,.16],[28.53,4.19,4.38,-1.82,-1.26],[32.12,3.22,3.91,-2.63,-1.71],
    [34.24,.36,.31,-3.7,-1.82]
  ]);
  function at(a,t,extra=0){
    const [y,w,h,u,v]=curve(L(1.52,34.24,t));
    return [x+s*u+(w+extra)*sin(a),y,z+v+(h+extra)*cos(a)];
  }
  const d=detail?41:13;
  cast(k,d,detail?51:16,(a,t)=>at(a,t),(a,t)=>{
    // White-on-cobalt roundels under the glaze, following the leg.
    const j=t*12.38,q=a*8/TAU+.5*(Math.round(j)%2);
    return tint(blue,.85+.18*sin(a+.82)+.45*Math.exp(-18*((q-Math.round(q))**2+(j-Math.round(j))**2)));
  });
  k.oval(x+s*.97,1.769,z+1.05,3.43,1.59,3.85,blue,0,d);
  for(let j=-1;j<=1;j++){
    const a=x+s*.97+j*1.763;
    k.oval(a,1.24,z+3.46,1.28,1.24,1.84,sky,[0,j*.23,0],detail?19:7);
    if(detail)stroke(k,[[a,1.64,z+4.28],[a+.22*j,1.37,z+5.12],[a+.28*j,.54,z+5.51]],[.599,.47,.039],lion.ivory,10,9);
  }
  if(!detail)return;
  // The white motifs are painted into a feathered blue surround. Conform
  // each patch to the leg instead of adding two projecting beads per dot.
  k.indexed((put,tri)=>{
    for(let i=1;i<11;i++){
      const t=i/12.38,r=.381+t*.291,[,w,h]=curve(L(1.52,34.24,t));
      for(let j=0;j<8;j++){
        const a=TAU*(j+.5*(i%2))/8;
        const arc=Math.hypot(w*cos(a),h*sin(a));
        const center=put(at(a,t,.074),lion.foam);
        let last;
        for(const [size,color,d] of [[.63,0xc5d3e0,.065],[1.02,0x7994bc,.057],[1.39,blue,.039]]){
          const ring=span(9,u=>{
            const b=TAU*u*.9;
            return put(at(a+size*r*cos(b)/arc,t+size*r*sin(b)/32.72,d),color);
          });
          for(let m=0;m<10;m++){
            const next=(m+1)%10;
            if(!last)tri(center,ring[m],ring[next]);
            else{tri(last[m],ring[m],ring[next]);tri(last[m],ring[next],last[next])}
          }
          last=ring;
        }
      }
    }
  });
}

function bib(k,detail){
  const curve=(u,row)=>{
    const a=(u-.5)*2.38,r=11.22-.96*row;
    return [-1.57+r*sin(a),21.73+8.41*row+(row?6.93:10.66)*(1-cos(a))+.637*sin(2*a),
      9.61+(6.13-.973*row)*cos(a)];
  };
  for(const row of [0,1]){
    stroke(k,span(31,t=>curve(t,row)),row?.59:.996,red,detail?12:6,detail?32:14);
    stroke(k,span(31,t=>move(curve(t,row),0,-.86,.015)),.279,g.raised,6,28);
    if(detail)for(let j=1;j<12;j++){
      const [x,y,z]=curve(j/12,row),size=j%3?.58:.837;
      k.oval(x,y+.21,z+.91,size*.66,size*.81,.28,g.raised,0,10);
      k.ring(x,y-1.14,z+.47,size,.11,g.raised,0,12,4);
      k.oval(x,y-1.84,z+.61,size,size*1.25,size,g.hem,0,14);
      k.ring(x,y-2.09,z+.61,size,.073,g.brass,[PI/2,0,0],15,4);
      k.oval(x,y-1.93-size,z+.61,size*.33,size*.46,size*.33,g.silk,0,9);
    }
  }
  // Lacquered pendants fan out in front of both straps.
  for(const [y,z,w] of [[30.21,16.42,4.06],[19.33,15.23,4.87]]){
    k.oval(-1.58,y,z,w,1.81,1.47,red,0,detail?21:8);
    for(let i=-5;i<=5;i++){
      const p=-1.58+i*w*.153,a=y+.28*sin(i*1.5);
      const path=[[p,a+.56,z],[p+i*.113,a-.92,z+1.19],[p+.38+i*.215,a-3.63,z+1.82],[p+.331*i,a-5.875,z+1.51],[p+.771+.358*i,a-6.77+sin(i),z+1.65]];
      stroke(k,path,[.411,.73,.587,.368,.024],i%2?red:lion.lacquer,detail?7:4,detail?14:5);
      if(detail)k.oval(p,a,z+1.41,.181,.512,.24,g.sun,0,7);
    }
  }
}

export function mountLion(k,detail){
  const m=detail?31:12;
  k.part('青狮 · 四足与鞍鞯',()=>{
    k.oval(-1.57,27.78,.55,11.49,10.09,14.272,blue,[.08,.07,.05],m);
    k.oval(-1.57,31.57,7.28,10.74,10.71,7.98,blue,0,m);
    for(const s of sides){leg(k,s,true,detail);leg(k,s,false,detail)}
    k.oval(-1.4,33.8,.17,12.16,5.6,12.3,red,0,m);
    k.revolve([[33.6,10.18],[34.6,11.41],[36.11,11.81],[37.39,11.83],[38,11.53],[38.25,10.31],[39.83,10.72],[42.1,10.76],[43.9,11.29],[46,11.64],[48.54,11.66],[49.56,10.43],[50.78,10.39],[51.88,9.74],[51.92,.02]],(u,v)=>v<.27?deep:v<.5?g.brass:g.silk,detail?72:22);
    for(const h of [35.1,37.1,42,49.3])k.ring(0,h,0,h<39?11.91:10.96,.28,g.hem,[PI/2,0,0],detail?64:20,6);
    petals(k,detail,0,45.13,0,10.47,1.64,6.21,detail?24:12);
    petals(k,detail,0,45.24,0,10.79,1.95,5.21,detail?24:12,.5);
    for(const s of sides)if(detail){
      for(let i=0;i<12;i++){
        const a=TAU*i/12;
        k.oval(s*12.02,34.67+3.477*sin(a),.42+4.11*cos(a),.53,1.52,.741,i%2?g.hem:0x31776b,[-a+1.571,0,0],9);
      }
    }
    stroke(k,[[-3,26.2,-9],[-3.76,29,-14],[-5.28,33.12,-15.89],[-3.14,39,-16.07],[.77,39.2,-15.16],[2,37.5,-15.5]],[2.36,1.31,1.183,1.622,1.04,.035],leaf,detail?13:7,detail?28:9);
  });
  k.part('青狮 · 鬃毛与转首',()=>{
    k.oval(-.92,33.27,13.66,4.27,7.03,2.41,g.silk,0,m);
    mane(k,detail);
    k.place([-1.99,45.317,16.27],[1,.992,1.03],()=>lionHead(k,detail),1.031);
  });
  k.part('青狮 · 朱缨与铜铃',()=>bib(k,detail));
}
