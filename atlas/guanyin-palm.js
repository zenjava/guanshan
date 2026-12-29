// Nanhai Guanyin, H001 (front), H003 and H004 (below). The thumb grows
// through a window in the palm. Each neighbour shares two edges at its
// web. Every crease, pad, nail and fingertip belongs to this single cast.
import {PI,TAU,sin,cos,sqrt,L,S,smooth as G} from './gold-craft.js';
import {alloy} from './guanyin-tools.js';
import {tint} from './mesh.js';

const edges=[-2.938,-1.654,-.23,1.24,2.638];
const tips=[10.638,11.76,12.518,12.174];
const lift=x=>.291-.163*(x-.43)**2*.52;
const cup=x=>.051*x*x+.049*x;
const joints=[.063,.151,.244,.327,.388,.408,.428,.475,.57,.636,.664,.682,.704,.77,.841,.891,.926,.961,.985];

export function raisedPalm(k,palm,detail){
  const n=detail?8:4,pitch=n-2,half=pitch*4+2,perimeter=2*half;
  const levels=detail?
    [-.934,-.321,.356,.977,1.514,2.066,2.65,3.338,3.91,4.424,4.864,5.134,5.399,5.617,5.823,6]:
    [-.934,.977,2.65,4.424,5.399,6];
  const start=detail?3:1,end=detail?9:3;
  const lower=half-(detail?3:2),upper=perimeter-lower;
  const fingerRows=detail?joints:[.171,.409,.66,.843,.94];
  const bronze=alloy.skin;
  k.indexed((put,tri)=>{
    const vertex=(x,y,z,gain=1)=>put(palm(x,y,z),gain===1?bronze:tint(bronze,gain));
    const connect=(a,b,cut=false)=>{
      for(let i=0;i<a.length;i++){
        if(cut&&i>=lower&&i<upper)continue;
        const j=(i+1)%a.length;
        tri(a[i],a[j],b[i]);
        tri(b[i],a[j],b[j]);
      }
    };
    function close(ring,tip){
      for(let i=0;i<ring.length;i++)tri(ring[i],ring[(i+1)%ring.length],tip);
    }
    // Pair the front and back of the metacarpals. The palm gradually
    // changes from a rounded wrist to four arcs with shallow valleys.
    const palmRows=levels.map((h,r)=>{
      const row=[],spread=S(h,-.38,4.42),web=S(h,4.772,6.18);
      for(let j=0;j<perimeter;j++){
        if(r>start&&r<end&&j>lower&&j<upper){row.push(-1);continue}
        const i=Math.min(j,perimeter-j),sign=j<=half?1:-1;
        const finger=Math.max(0,Math.min(3,Math.floor((i-1)/pitch)));
        const a=(i-finger*pitch)*PI/n;
        const center=(edges[finger]+edges[finger+1])*.5;
        const radius=(edges[finger+1]-edges[finger])*.5;
        const x0=center-radius*cos(a)/cos(PI/n);
        const x=L(-1.836*cos(PI*i/half),x0,spread);
        const y=h+lift(x)*spread;
        const q=(x0+.153)/3.003;
        const root=.773*sin(a),heel=sin(PI*i/half);
        const flat=i===0||i===half?0:Math.max(0,1-q*q)**.336;
        const curve=L(1.53*heel,1.101*flat,spread);
        const pad=.343*G(x,1.574,.948)*G(h,2.612,1.411)
          +.175*G(x,-1.627,.796)*G(h,2.471,1.79)
          -.181*G(x,-.17,1.286)*G(h,3.247,1.013);
        const life=G(x,.293+.137*(h-1.24)**2,.114)*G(h,2.567,1.33);
        const fold=G(h,4.753-.087*x+.046*x*x,.098)*G(x,-.613,2.192);
        const z=cup(x)*spread+sign*L(curve,root,web)
          +(sign===1?flat*(pad-.067*life-.066*fold):-.057*G(h,4.119,1.228)*sin(a)*flat);
        row.push(vertex(x,y,z,sign===1?1-.125*life-.13*fold:1));
      }
      return row;
    });
    close([...palmRows[0]].reverse(),vertex(0,levels[0]-.057,0));
    for(let r=1;r<palmRows.length;r++)connect(palmRows[r-1],palmRows[r],r>start&&r<=end);
    const rim=palmRows[palmRows.length-1],valleys=[rim[0]];
    for(let j=1;j<=3;j++){
      const x=edges[j];
      valleys.push(vertex(x,6.188+lift(x),cup(x),.839));
    }
    valleys.push(rim[half]);
    for(let f=0;f<4;f++){
      let ring=[valleys[f]];
      for(let j=1;j<n;j++)ring.push(rim[f*pitch+j]);
      ring.push(valleys[f+1]);
      for(let j=n-1;j>=1;j--)ring.push(rim[perimeter-f*pitch-j]);
      const x0=(edges[f]+edges[f+1])/2,r0=(edges[f+1]-edges[f])/2;
      const y0=6+lift(x0),height=tips[f]-y0;
      const center=t=>x0+[-.113,-.047,.048,.149][f]*sin(PI*t)
        +[.217,.071,-.082,-.117][f]*t*t;
      const depth=t=>cup(x0)+(.262+.069*f)*t+.301*t*t
        +[.426,.153,.105,.218][f]*S(t,.52,1);
      for(const t of fingerRows){
        const x=center(t),y=y0+height*t,z=depth(t);
        const cap=Math.min(1,(1-t)*height/(.57*r0+.255));
        const dome=sqrt(cap*(2-cap));
        const bone=.955-.114*t+.055*G(t,.393,.068)+.048*G(t,.681,.066);
        const pad=.062*G(t,.251,.107)+.093*G(t,.558,.111)+.107*G(t,.846,.128);
        const crease=G(t,.408,.018)+G(t,.682,.016);
        const row=[];
        for(let i=0;i<2*n;i++){
          const a=i*PI/n,front=sin(a),lateral=-cos(a);
          const nail=S(t,.764,.837)*(1-S(t,.922,.977))*S(-front,.54,.811);
          const d=front*dome*(r0*bone+(front>0?pad-.053*crease:.042*nail));
          const arc=t<.24?.118*(1-S(t,0,.24))*lateral**2:0;
          row.push(vertex(x+r0*bone*dome*lateral,y+arc-d*(.061+.17*t),z+d,
            1-.162*crease*Math.max(0,front)**3+.091*nail));
        }
        connect(ring,row);
        ring=row;
      }
      close(ring,vertex(center(1),tips[f],depth(1)));
    }
    // Walk the thumb opening once. The first rings turn from the thenar
    // eminence, the outermost two narrow and curl back toward the fingers.
    let rimT=[];
    for(let i=lower;i<upper;i++)rimT.push(palmRows[start][i]);
    for(let r=start;r<end;r++)rimT.push(palmRows[r][upper]);
    for(let i=upper;i>lower;i--)rimT.push(palmRows[end][i]);
    for(let r=end;r>start;r--)rimT.push(palmRows[r][lower]);
    const rows=[
      [2.66,2.876,.764,.379,1.61,1.128],
      [2.981,3.517,.959,.761,1.304,1.067],
      [3.204,4.157,1.122,1.135,1.012,.944],
      [3.391,4.743,1.248,1.304,.923,.851],
      [3.576,5.349,1.377,1.298,.84,.827],
      [3.688,5.868,1.428,1.212,.826,.8],
      [3.798,6.111,1.403,1.139,.771,.765],
      [3.961,6.526,1.267,1.035,.708,.735],
      [4.133,6.871,1.061,.972,.594,.596],
      [4.263,7.111,.94,.87,.433,.427],
      [4.39,7.26,.849,.84,.25,.246]
    ];
    for(let j=0;j<rows.length;j++){
      if(!detail&&j%2===1)continue;
      const [x,y,z,angle,w,d]=rows[j],next=[];
      const phase=PI*.5-PI*(upper-lower)/rimT.length;
      for(let i=0;i<rimT.length;i++){
        const a=TAU*i/rimT.length+phase,s=sin(a),f=cos(a);
        next.push(vertex(x+sin(angle)*w*s,y-cos(angle)*w*s,z+f*d,j===6&&f>.65?.91:1));
      }
      connect(rimT,next);
      rimT=next;
    }
    close(rimT,vertex(4.461,7.332,.795));
  });
}
