import * as T from 'three';
import {pivot,coachwork,finish,black,graphite,steel,bright,bronze,tyre,rubber,glass,light,amber,redLamp} from './ride-auto-kit.js';
import {jetSkin} from './ride-jet-skin.js';
import {jetExhaust} from './ride-jet-exhaust.js';
import {jetRoundModel} from './rides-projectile-rig.js';

// Original game aircraft. Only the broad, tailless silhouette is informed by
// public flight imagery. All dimensions are chosen for the village scene.
// https://aviationweek.com/defense/aircraft-propulsion/new-chinese-advanced-combat-aircraft-emerge-flight
const {abs,cos,sin,sqrt,PI,max,exp}=Math;
const {clamp,smoothstep,lerp}=T.MathUtils;
const edges=[-1,1];
const satin=finish(0x82919e,.51,.27),lip=finish(0xb8c6d0,.42,.31);
const dark=finish(0x455261,.55,.22),seal=finish(0x273543,.59,.23);
const olive=finish(0x494e42,.76,.03),sunVisor=finish(0x362718,.16,.53,.05,1);
const cyan=finish(0x91f7cf,.27,.11,1.55);
const front=[[0,7.9],[.72,5.52],[1.52,3.4],[2.2,2.2],[6.2,-3.04]];
const aft=[[0,-5.64],[1.85,-5.64],[2.1,-7.1],[4.04,-4.66],[4.39,-5.22],[6.2,-4.18]];
const controls=[[2.18,3.96,.71],[4.41,6.03,.43]];
function contour(list,x){
  let i=1;
  while(i<list.length-1&&x>list[i][0])i++;
  const a=list[i-1],b=list[i];
  return lerp(a[1],b[1],(x-a[0])/(b[0]-a[0]));
}
const sq=x=>x*x;
function mean(x,z){return 1.83-.16*smoothstep(x,1.87,6.2)+.083*smoothstep(z,2,7.9)}
// Continuous chine, cockpit spine and shoulder volume. The spanwise stations
// resolve both the clipped tips and every corner of the scalloped rear edge.
function shell(x,z,top=true){
  x=abs(x);
  const nose=contour(front,x)-z,tail=z-contour(aft,x);
  const forward=smoothstep(nose,0,1.44);
  const brim=smoothstep(tail,0,1.42);
  const centre=(1-smoothstep(x,.04,2.46))*smoothstep(nose,0,2.78);
  const hump=exp(-sq((x-1.23)*2.71))*(1-smoothstep(z,-.43,3.35));
  const wing=(.139-.1*smoothstep(x,1.75,6.2))*forward*brim;
  const skin=.022+wing+.034*forward*smoothstep(tail,0,.59);
  const spine=.396+.071*exp(-sq((z-3.22)*.61));
  return mean(x,z)+(top?skin+spine*centre+.167*hump:-skin-.482*centre-.206*hump);
}
function stations(list){
  const out=[list[0]];
  for(let i=1;i<list.length;i++){
    const a=list[i-1],b=list[i],steps=Math.ceil((b-a)/.125);
    for(let j=1;j<=steps;j++)out.push(lerp(a,b,j/steps));
  }
  return out;
}
function airframe(group){
  const skin=jetSkin(),parts=[];
  function createPiece(){
    const positions=[],normals=[],tints=[],coords=[],index=[];
    function vertex(x,y,z,normal,value){
      positions.push(x,y,z);normals.push(...normal);
      coords.push(.5+x/16,.5+z/16);tints.push(value,value,value);
    }
    function quad(a,b,c,d,flip){
      if(flip)index.push(a,d,b,d,c,b);else index.push(a,b,d,d,b,c);
    }
    function close(a,b){
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len<.00001)return;
      const n=[dz/len,0,-dx/len],start=positions.length/3;
      for(const [x,z] of [a,b]){
        vertex(x,shell(x,z),z,n,.81);
        vertex(x,shell(x,z,false),z,n,.63);
      }
      quad(start,start+2,start+3,start+1,false);
    }
    function strip(xs,d1,d2,control){
      // Shared chord stations meet at every hinge. A separately indexed
      // control surface must not leave T-junctions in the fixed wing.
      const stops=[0,.144,.289,.43,.571,.71];
      const start=stops.indexOf(d2);
      const n=control?stops.indexOf(d1):stops.length-1-start+48,rows=n+1;
      const station=(x,j)=>{
        const aftZ=contour(aft,abs(x));
        if(j+start<stops.length)return aftZ+stops[j+start]-(control&&j===n?.009:0);
        return lerp(aftZ+.71,contour(front,abs(x)),(j+start-stops.length+1)/48);
      };
      for(const top of [true,false]){
        const first=positions.length/3;
        for(const [i,x] of xs.entries()){
          const e=.009;
          for(let j=0;j<=n;j++){
            const z=station(x,j);
            const nx=shell(x-e,z,top)-shell(x+e,z,top),nz=shell(x,z-e,top)-shell(x,z+e,top);
            const k=(top?1:-1)/Math.hypot(nx,2*e,nz);
            const v=top?1:.821;
            vertex(x,shell(x,z,top),z,[nx*k,2*e*k,nz*k],v);
            if(!i||!j)continue;
            const q=first+i*rows+j;
            quad(q-rows-1,q-rows,q,q-1,!top);
          }
        }
      }
      for(const x of [xs[0],xs[xs.length-1]]){
        if(abs(x)>6.199||control)for(let j=0;j<n;j++){
          const p=[x,station(x,j)],q=[x,station(x,j+1)];
          if(x===xs[0])close(q,p);else close(p,q);
        }
        if(!control&&start>0)for(let j=0;j<start;j++){
          const z=contour(aft,abs(x)),p=[x,z+stops[j]],q=[x,z+stops[j+1]];
          if(x===xs[0])close(p,q);else close(q,p);
        }
      }
      for(let i=1;i<xs.length;i++){
        const a=xs[i-1],b=xs[i];
        close([a,station(a,0)],[b,station(b,0)]);
        close([b,station(b,n)],[a,station(a,n)]);
      }
    }
    function build(root,name){
      const g=new T.BufferGeometry();
      for(const [key,array,n] of [['position',positions,3],['normal',normals,3],['uv',coords,2],['color',tints,3]]){
        g.setAttribute(key,new T.Float32BufferAttribute(array,n));
      }
      g.setIndex(index);
      const m=new T.Mesh(g,skin);
      m.name=name;m.receiveShadow=m.castShadow=true;
      root.add(m);return m;
    }
    return {strip,build};
  }
  const body=createPiece();
  const core=stations([0,.72,1.52,1.85,2.1,2.18]);
  body.strip([...core.slice(1).reverse().map(x=>-x),...core],0,0,false);
  for(const side of edges){
    const across=xs=>stations(side>0?xs:xs.slice().reverse().map(x=>-x));
    body.strip(across([3.96,4.04,4.39,4.41]),0,0,false);
    body.strip(across([6.03,6.2]),0,0,false);
    for(const [start,end,width] of controls){
      const xs=across([start,end]);
      body.strip(xs,0,width,false);
      const hinge=x=>{
        const z=contour(aft,x)+width;
        return new T.Vector3(side*x,mean(x,z),z);
      };
      const a=hinge(start),b=hinge(end),axis=b.sub(a).normalize().multiplyScalar(side);
      const arm=pivot(group,'后缘铰链',a.toArray()),panel=createPiece();
      panel.strip(across([start+.008,end-.008]),width,0,true);
      panel.build(arm,'六代机 · 升降副翼').position.copy(a).negate();
      parts.push({side,axis,arm,outer:start>4});
    }
  }
  body.build(group,'六代机 · 无尾翼身');
  return state=>{
    for(const flap of parts){
      const roll=(state.roll||0)*.31+(state.steer||0)*.044;
      const pitch=(state.pitch||0)*.42;
      const angle=state.flying?pitch+flap.side*roll*(flap.outer?1:.46):-.066;
      flap.arm.quaternion.setFromAxisAngle(flap.axis,clamp(angle,-.43,.43));
    }
  };
}

function cockpit(group,b){
  // A curved optical shell above a separate seat, aircrew and instrument hood.
  function dome(u,v){
    const z=1.41+3.64*v,a=(u-.5)*PI,profile=max(.0001,sin(PI*v));
    const w=.64*sqrt(profile)*(1.15-.28*v),x=w*sin(a);
    return [x,shell(x,z)+.025+.765*profile**.69*cos(a)*(1.08-.17*v),z];
  }
  const pane=coachwork();
  pane.skin(24,36,dome,glass,true);
  b.skin(9,36,(u,v)=>{
    const [x,,z]=dome(u,v);
    return [x,shell(x,z)+.014,z];
  },black,true);
  const glassMesh=pane.make(group,'六代机 · 琥珀风挡');
  glassMesh.material=new T.MeshStandardMaterial({color:0x656153,roughness:.106,metalness:.46,
    envMapIntensity:1.58,transparent:true,opacity:.63,depthWrite:false});
  glassMesh.castShadow=false;
  const line=(fn,n)=>Array.from({length:n+1},(_,i)=>fn(i/n));
  for(const v of [.305,.75]){
    b.pipe(line(t=>dome(t,v),20),v<.4?.027:.016,seal,6,26);
    b.pipe(line(t=>dome(t,v-.01),20),.012,lip,5,26);
  }
  for(const s of edges){
    const out=s>0?1:0;
    b.pipe(line(t=>dome(out,t),36),.038,seal,7,42);
    b.pipe(line(t=>{const p=dome(out,t);p[0]+=s*.033;return p},36),.018,lip,6,42);
    for(let j=2;j<19;j++){
      const v=j/20,p=dome(out,v);p[1]+=.038;
      b.oval(p,[.016,.009,.016],steel,null,7);
    }
    b.rod([s*.19,2.43,3.29],[s*.22,2.58,3.48],.063,olive,.058);
    b.rod([s*.22,2.58,3.48],[s*.13,2.53,3.69],.055,olive,.048);
    b.rod([s*.13,2.51,3.62],[s*.13,2.54,3.72],.049,rubber);
    b.rod([s*.097,2.72,3.136],[s*.17,2.42,3.45],.031,graphite);
    b.rod([s*.164,2.38,3.46],[s*.156,2.638,3.209],.02,bronze);
  }
  b.oval([0,2.348,3.258],[.489,.084,1.218],black);
  b.box([0,2.665,3.034],[.44,.553,.166],seal,.041,[-.19,0,0]);
  b.box([0,2.870,2.969],[.34,.269,.2],rubber,.036);
  b.oval([0,2.537,3.32],[.208,.239,.158],olive);
  b.oval([0,2.845,3.324],[.143,.174,.165],lip);
  b.oval([0,2.874,3.428],[.142,.091,.113],sunVisor);
  b.oval([0,2.769,3.466],[.077,.059,.081],rubber);
  b.pipe([[.021,2.742,3.488],[.077,2.653,3.523],[.191,2.552,3.409],[.251,2.487,3.344]],.018,black);
  b.box([0,2.45,3.953],[.681,.215,.338],black,.038);
  b.box([0,2.556,3.896],[.246,.01,.12],cyan);
  b.box([0,2.638,3.926],[.216,.154,.01],glass,.003,[.26,0,0]);
  for(const s of edges)for(let i=0;i<4;i++){
    b.box([s*(.108+.057*i),2.49,3.781],[.038,.021,.008],i===2?amber:cyan);
  }
}

// Raised intake fairings and dark, recessed grilles. The central spine sits
// behind the canopy; the two side scoops lie below the wing shoulders.
function inlets(b){
  const rim=[[0,1],[.73,1],[1,.54],[.8,-1],[-.8,-1],[-1,.54],[-.73,1],[0,1]];
  for(const s of [-1,0,1]){
    const center=s===0,offset=s*1.349;
    const f=center?.92:2.05,y=center?2.473:1.443;
    const w=center?.561:.424,h=center?.18:.227;
    const section=(i,t,k=1)=>{
      const [x,v]=rim[i];
      return [offset+w*x*k*(1-t*.41),y+v*h*k+(center?-.24:.217)*t,
        f-(center?3.44:2.5)*t-v*.092*k];
    };
    for(let j=0;j<rim.length-1;j++){
      const strip=(fn,m)=>b.skin(1,1,(u,v)=>fn(j+u,v),m);
      strip((i,t)=>section(i,t),j===0||j===6?satin:dark);
      strip((i,t)=>section(i,0,1-.172*t),lip);
      strip((i,t)=>section(i,.086*t,.828),seal);
      strip((i,t)=>section(i,.086,.828*(1-t)),black);
    }
    for(let i=-2;i<=2;i++){
      const v=i*h*.213;
      b.rod([offset-w*.568,y+v,f-.128-v*.47],[offset+w*.568,y+v,f-.128-v*.47],.012,graphite,.012,5);
    }
  }
  for(const s of edges){
    const x=s*6.193,y=mean(abs(x),-3.76);
    b.oval([x,y,-3.76],[.048,.051,.154],s>0?redLamp:cyan);
    b.oval([s*5.927,y-.005,-4.297],[.061,.038,.063],light);
    b.oval([s*2.62,shell(2.62,-3.57),-3.57],[.052,.046,.183],satin);
    for(let i=0;i<5;i++){
      const z=4.15+i*.098;
      b.box([s*.762,shell(.762,z)+.004,z],[.065,.014,.025],dark);
    }
  }
  b.oval([0,shell(0,-2.766),-2.766],[.075,.034,.143],redLamp);
}

function tyreSet(parent,r,width,nose){
  const wheel=coachwork(),rim=r*.568,h=width*.5;
  wheel.axle([[-h*.72,rim],[-h,r*.733],[-h*.97,r*.92],[-h*.71,r],[-h*.12,r],
    [0,r*.966],[h*.12,r],[h*.71,r],[h*.97,r*.92],[h,r*.733],[h*.72,rim]],tyre,24);
  wheel.hub(0,width*.83,rim,steel,22);
  for(const side of edges){
    wheel.hub(side*h*.86,width*.086,rim*.92,lip,20);
    wheel.hub(side*h*.98,width*.186,rim*.373,graphite,12);
    for(let j=0;j<7;j++){
      const angle=2*PI*j/7;
      wheel.hub(side*h*.972,.022,rim*.131,dark,6,rim*.679*cos(angle),rim*.679*sin(angle));
    }
  }
  return wheel.make(parent,nose?'前轮':'主轮');
}

function undercarriage(group,skin,s){
  const nose=s===0,x=s*1.53,z=nose?4.15:-1.81,r=nose?.259:.349;
  const h=shell(x,z,false),side=nose?1:s;
  const offset=nose?0:side*.169;
  const root=pivot(group,nose?'六代机 · 前起落架':'六代机 · 主起落架',[x-offset,h,z]);
  const post=coachwork();
  const length=h-r;
  post.rod([0,.051,0],[offset*.34,-length*.566,0],.081,satin,.072);
  post.rod([offset*.32,-length*.533,0],[offset*.48,-length*.851,0],.046,bright);
  post.rod([offset*.44,-length*.75,0],[offset,-length,0],.062,lip,.044);
  post.rod([0,-.047,-.214],[offset*.49,-length*.732,0],.036,steel,.041);
  post.rod([side*.089,-.12,.161],[offset*.285,-length*.42,.056],.022,bright);
  post.rod([offset*.285,-length*.42,.056],[offset*.46,-length*.77,.128],.026,satin);
  post.box([0,-.17,.107],[.161,.136,.084],dark,.012);
  post.oval([0,-.17,.166],[.068,.053,.036],nose?light:steel);
  post.make(root,'六代机 · 支架');
  const fork=pivot(root,'轮叉',[offset,-length,0]);
  const wheel=tyreSet(fork,r,nose?.17:.236,nose);
  const doorWidth=nose?.37:.649,doorLength=nose?1.53:1.66;
  const door=pivot(group,'轮舱门铰链',[x+side*doorWidth*.44,h-.028,z]);
  const cover=coachwork();
  cover.box([-side*doorWidth*.5,0,0],[doorWidth,.035,doorLength],dark,.008);
  cover.box([-side*doorWidth*.5,-.023,0],[doorWidth-.04,.017,doorLength-.04],satin);
  for(const k of [-1,0,1]){
    cover.box([-side*doorWidth*.5,.03,k*doorLength*.29],[doorWidth*.86,.063,.05],steel);
  }
  cover.make(door,'六代机 · 轮舱护板');
  skin.box([x,h-.024,z],[doorWidth,.037,doorLength],black);
  return (dt,state,extension)=>{
    const down=smoothstep(extension,.035,.92),fold=(1-down)*PI*.5;
    root.visible=extension>.016;
    root.position.y=h+.32*(1-down);
    root.rotation.x=nose?fold:0;
    root.rotation.z=nose?0:-s*fold;
    fork.rotation.y=nose?(state.steer||0)*.36*down:0;
    if(root.visible&&(state.grounded||state.altitude<3)){
      wheel.rotation.x=(wheel.rotation.x+(state.speed||0)*dt/r)%(PI*2);
    }
    door.rotation.z=side*1.252*smoothstep(extension,0,.26);
  };
}

export function createRideModel(){
  const group=pivot(null,'中国六代机 · 概念机');
  const surfaces=airframe(group),fixed=coachwork();
  cockpit(group,fixed);inlets(fixed);
  const plume=jetExhaust(group,fixed);
  const gear=[-1,0,1].map(s=>undercarriage(group,fixed,s));
  const racks=[1,-1].map(k=>{
    const x=3.72*k,z=-1.45,h=shell(x,z,false);
    fixed.box([x,h-.108,z],[.16,.32,1.19],dark,.029);
    fixed.box([x,h-.242,z],[.235,.085,1.36],satin,.023);
    const pin=pivot(group,k>0?'左翼挂点':'右翼挂点',[x,h-.437,z]);
    return {pin,air:jetRoundModel().make(pin,'空对空演练弹'),ground:jetRoundModel(true).make(pin,'空对地演练弹'),reload:0};
  });
  let selected='air';
  function arm(kind,reset=false){
    selected=kind;
    for(const rack of racks){
      if(reset)rack.reload=0;
      rack.air.visible=kind==='air'&&rack.reload<=0;
      rack.ground.visible=kind==='ground'&&rack.reload<=0;
    }
  }
  function release(index){
    const rack=racks[index];
    rack.reload=.96;
    rack.air.visible=rack.ground.visible=false;
  }
  arm('air');
  fixed.make(group,'六代机 · 座舱与机体细节');
  const muzzle=pivot(group,'六代机 · 特效定位',[0,.991,2.17]);
  function update(dt,state){
    const extension=clamp(state.gear??(state.flying?0:1),0,1);
    surfaces(state);
    for(const leg of gear)leg(dt,state,extension);
    for(const rack of racks)if(rack.reload>0){
      rack.reload-=dt;
      if(rack.reload<=0)arm(selected);
    }
    plume(dt,state);
  }
  return {group,muzzle,update,arm,release,racks};
}
