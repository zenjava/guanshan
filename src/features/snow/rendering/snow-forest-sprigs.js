import * as T from 'three';
import {meshData} from './snow-forest-mesh.js';
import {seedStream} from '../domain/snow-forest-layout.js';

const tau=2*Math.PI;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const {sin,cos}=Math;

// Only the innermost range needs individual needles. Construct in isotropic
// branch space first, then apply the height/radius ratio once per vertex.
export function crownTips(model, shoot) {
  const {spread,id}=model;
  const random=seedStream(2238+id*5951), range=(a,b)=>a+(b-a)*random();
  const fibers=meshData(), sprays=meshData(), anchors=[],clusters=[];
  // The fibers share one draw with the twig and cone. Only needles carry
  // longitudinal coordinates: u=0 is the keel, |u|=1 is the thin edge.
  // Keep wood outside that interval so it never takes on a waxy green sheen.
  const point=(p,light,r,g,b,u=3,t=0)=>fibers.vertex(p.x,p.y*spread,p.z,r*light,g*light,b*light,u,t);
  function segment(a,b,r,d) {
    const k=point(a.clone().addScaledVector(d,-r),.63,.106,.063,.039);
    point(a.clone().addScaledVector(d,r),.74,.151,.081,.052);
    point(b.clone().addScaledVector(d,r*.19),1,.144,.078,.047);
    point(b.clone().addScaledVector(d,-r*.19),1,.144,.078,.047);
    fibers.quad(k,k+1,k+2,k+3);
  }
  function buds(a,b,tone,dust,outer=false) {
    const axis=b.clone().sub(a),size=axis.length();
    const dir=axis.clone().normalize();
    const right=dir.clone().cross(v(0,1,0)).normalize();
    const normal=right.clone().cross(dir);
    segment(a,b,Math.min(.0026,.019*size),right);
    segment(a,b,Math.min(.0026,.019*size),normal);
    const n=13+Math.floor(63*size);
    const turn=range(0,tau), tint=range(.75,1.29)*tone;
    for(let i=0;i<n;i++) {
      const t=(i+random())/n;
      const angle=turn+2.39996*i+random()*.2;
      const radial=right.clone().multiplyScalar(cos(angle)).addScaledVector(normal,sin(angle));
      const along=right.clone().multiplyScalar(-sin(angle)).addScaledVector(normal,cos(angle));
      const len=Math.min(.020,.153*size)*range(.63,1.1)*(1-.21*t);
      const width=.037*len;
      const root=a.clone().addScaledVector(axis,t);
      const tip=root.clone().addScaledVector(radial,len*(1-.44*t)).addScaledVector(dir,len*(.49+.53*t));
      tip.y-=.09*len;
      const light=tint*range(.71,1.26)*(.71+.45*t);
      const ice=radial.y>.07&&random()<dust;
      const rgb=ice?[.42,.54,.67]:[.032,.109,.058];
      // The terminal needles on the exposed flanks turn upwards into the
      // light. Add a slightly curved taper to these shoots only. Smaller
      // shaded needles keep the same one-triangle silhouette.
      const curved=outer && i%3!==0 && len>.005;
      const base=curved ? width*.53 : width;
      const f=point(root.clone().addScaledVector(along,-base),light*.62,...rgb,-1,0);
      point(root.clone().addScaledVector(along,base),light*.67,...rgb,1,0);
      if(curved) {
        const mid=root.clone().lerp(tip,.44).addScaledVector(radial,.086*len);
        mid.y-=len*(ice?.098:.061);
        point(mid.clone().addScaledVector(along,width),light*1.14,...rgb,1,.44);
        point(mid.addScaledVector(along,-width),light*.95,...rgb,-1,.44);
        point(tip,light*1.52,...rgb,0,1);
        fibers.quad(f,f+1,f+2,f+3);
        fibers.index.push(f+3,f+2,f+4);
      } else {
        point(tip,light*1.53,...rgb,0,1);
        fibers.index.push(f,f+1,f+2);
      }
      // A second, shorter rank fills exposed shoots. Keep its distribution
      // independent of the stream that determines the next twig and cone.
      if(outer || (i%5===2 && size>.06)) {
        const other=root.clone().addScaledVector(dir,(.48-t)*size/n);
        const end=other.clone().addScaledVector(radial,-len*(.78-.26*t))
          .addScaledVector(along,.37*len).addScaledVector(dir,len*(.51+.18*t));
        const color=radial.y<-.19&&((i*.618+turn)%1)<dust?[.32,.39,.47]:[.041,.127,.074];
        const k=point(other.clone().addScaledVector(along,width*.88),light*.69,...color,-1,0);
        point(other.addScaledVector(along,-width*.88),light*.63,...color,1,0);
        point(end,light*1.39,...color,0,1);
        fibers.index.push(k,k+1,k+2);
      }
    }
  }
  function cone(p,h,outer) {
    const rings=10,around=7,r=h*range(.155,.214);
    const profile=t=>r*(.029+.93*Math.pow(Math.max(0,sin(Math.PI*t)),.55))*(1.08-.18*t);
    const mount=(t,radius,angle)=>v(p.x+radius*cos(angle)+.055*h*t,
      p.y-h*t,p.z+radius*sin(angle)+.047*h*t);
    // The projecting scales insert extra vertices between successive ring
    // vertices. Index the actual rings; a constant stride crosses the cone.
    let previous;
    for(let i=0;i<=rings;i++) {
      const t=i/rings,base=profile(t);
      const ring=[];
      for(let j=0;j<around;j++){
        const a=(j+.5*(i%2))*tau/around;
        const size=range(.955,1.065);
        const light=(.88+.19*cos(2.79*j-i*2.13))*(.84+.28*t);
        ring.push(point(mount(t,base*.94,a),light,.105,.048,.019));
        if(i===rings)continue;
        // Thin overlapping, spoon-shaped scales. The darker base recedes
        // into the previous ring and the rounded free rim lifts outwards.
        function scale(x,y,lip,lit) {
          const u=Math.min(.995,t+y/rings);
          const radius=profile(u)*size*(1.+lip);
          const theta=a+x*.54*tau/around;
          return point(mount(u,radius,theta),light*lit,.254,.126,.048,2.28+.29*x,y);
        }
        if(outer && i>0 && i<9) {
          const f=scale(-.54,-.04,-.045,.39);
          scale(.54,-.04,-.045,.39);
          scale(-1,.62,.093,.67);
          scale(0,.59,.219,.88);
          scale(1,.62,.093,.71);
          scale(-.65,1.03,.16,1.08);
          scale(.65,1.03,.16,1.11);
          scale(.04,1.24,.251,1.24);
          fibers.index.push(f,f+1,f+3, f,f+3,f+2, f+3,f+1,f+4,
            f+2,f+3,f+5, f+3,f+4,f+6, f+5,f+3,f+6, f+5,f+6,f+7);
        } else {
          const f=scale(-.81,.04,.008,.51);
          scale(.81,.04,.008,.51);
          scale(-.71,.81,.18,1.03);
          scale(.71,.81,.18,1.03);
          fibers.quad(f,f+1,f+3,f+2);
        }
      }
      if(previous)for(let j=0;j<around;j++) {
        const next=(j+1)%around;
        fibers.quad(previous[j],previous[next],ring[next],ring[j]);
      }
      previous=ring;
    }
  }
  for(const limb of model.limbs) {
    const {length:L,c,s,tile,shade}=limb;
    if(L<.15)continue;
    const count=3+Math.round(7*L), frost=(.037+.157*tile);
    for(let j=0;j<count;j++){
      const u=.24+.73*(j+random())/count,side=j%2?1:-1;
      const root=limb.at(u);
      root.y/=spread;
      const tangent=v(c,0,s),lateral=v(-s,0,c);
      const r=(.055+.305*L)*range(.59,1.06)*(1.26-.53*u);
      const branch=tangent.clone().multiplyScalar(range(.32,.75)).addScaledVector(lateral,side*range(.53,.94));
      branch.y=range(-.96,.16)+(id===1?-.19:0);
      branch.normalize().multiplyScalar(r);
      const end=root.clone().add(branch);
      segment(root,end,.004,tangent);
      const f=root.clone();f.y*=spread;
      clusters.push({root:f,delta:v(branch.x,branch.y*spread,branch.z),shade,frost});
      shoot(sprays,f,branch.x,branch.y,branch.z,spread,j*2.41,shade*1.27,true);
      const forks=(L>.47?4:2);
      for(let k=0;k<forks;k++) {
        const t=.18+.68*(k+.5*random())/forks;
        const p=root.clone().addScaledVector(branch,t);
        const tip=p.clone().addScaledVector(branch,range(.32,.56)).addScaledVector(tangent,(k%2?1:-1)*r*range(.12,.32));
        tip.y+=r*range(-.17,.21);
        buds(p,tip,shade*1.23,frost,L>.43 && u>.63 && k===forks-1);
        const delta=tip.clone().sub(p);
        p.y*=spread;
        clusters.push({root:p,delta:v(delta.x,delta.y*spread,delta.z),shade:shade*1.15,frost});
        shoot(sprays,p,delta.x,delta.y,delta.z,spread,k*1.85+j*1.17,shade*1.51,true);
      }
      buds(root.clone().lerp(end,.63),end,shade*1.4,frost*.56,L>.43 && u>.63);
      if(L>.42&&random()<.051)cone(root.clone().lerp(end,.79),range(.047,.095),u>.55);
      // Keep the physical shoot as a photographic target. A position on
      // the main limb can be buried behind several layers of real twigs.
      if(u>.58 && L>.4) {
        const tip=root.clone().lerp(end,.76);
        tip.y*=spread;
        anchors.push({end:tip,base:f,load:tile,shade});
      }
    }
  }
  return {fibers:fibers.finish(),sprigs:sprays.finish(),anchors,clusters};
}

// An extra whorl on the shoots that the lens can actually resolve. The
// position along the twig is a fraction, while the lengths of the needles
// are metres. This keeps mature and young trees' needle sizes comparable.
function terminalWhorl() {
  const mesh=meshData(),growth=[],random=seedStream(421748),count=112;
  for(let i=0;i<count;i++) {
    const a=i*2.39996+random()*.31,c=cos(a),s=sin(a),t=(i+random())/count;
    const length=(.021+.017*random())*(1-.21*t*t);
    const width=.00063+.00047*random();
    const advance=length*(.4+.39*t+.19*random());
    const extent=length*(1.-.38*t-.055*random());
    const tint=(.73+.47*random())*(.72+.63*t);
    const ice=random();
    function blade(u,f,axial,breadth,light) {
      const r=.0019+f*extent,w=u*breadth*width;
      const k=mesh.vertex(c*r-s*w,t,s*r+c*w,.042*tint*light,.14*tint*light,.065*tint*light,u,f);
      mesh.normal.push(-.39*c-.48*s*u,.78,-.39*s+.48*c*u);
      growth.push(advance*axial,ice);
      return k;
    }
    const f=blade(-1,0,0,.58,.47);
    blade(1,0,0,.58,.54);
    blade(1,.62,.43,1,1.07);
    blade(-1,.62,.43,1,.88);
    blade(0,1,1,0,1.47);
    mesh.quad(f,f+1,f+2,f+3);
    mesh.index.push(f+3,f+2,f+4);
  }
  // Tapering ochre bud pointing in the direction of the growing shoot.
  const n=7;
  for(const [y,r,gain] of [[-.002,.0016,.54],[.004,.0032,.9],[.008,.0025,1.1],[.014,.00015,1.34]]) {
    for(let i=0;i<n;i++) {
      const a=tau*i/n,c=cos(a),s=sin(a);
      const f=mesh.vertex(r*c,1,r*s,.247*gain,.106*gain,.033*gain,3,0);
      mesh.normal.push(c,55*y,s);
      growth.push(y,1);
      if(y>0) {
        const next=i===n-1?f+1-n:f+1;
        mesh.quad(f-n,f,next,next-n);
      }
    }
  }
  const geo=mesh.finish();
  geo.setAttribute('sprigGrowth',new T.Float32BufferAttribute(growth,2));
  return geo;
}

// Reuse one batch for the entire forest, updating it with the same camera
// motion tolerance as the other tiers. Most of a run has no visible batch.
export function macroSprigs(group,material) {
  const capacity=144,geo=terminalWhorl(),mesh=new T.InstancedMesh(geo,material,capacity);
  const attribute=name=>{
    const a=new T.InstancedBufferAttribute(new Float32Array(4*capacity),4);
    geo.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
    return a;
  };
  const start=attribute('sprigStart'),delta=attribute('sprigDelta');
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name='近枝 · 立体针叶';
  mesh.frustumCulled=mesh.matrixAutoUpdate=mesh.visible=false;
  mesh.receiveShadow=true;
  group.add(mesh);
  const sphere=new T.Sphere(),p=sphere.center,selected=[];
  function collect(site,eye,frustum) {
    const {x,y,z,height:h,width:w,c,s,model}=site;
    if((x-eye.x)**2+(z-eye.z)**2>(w*(model.extent+.36)+3.05)**2)return;
    const phase=x*.071+z*.043,leanX=.18*sin(phase*2.86),leanZ=.12*cos(phase*3.1);
    const sag=.23*sin(phase*2.4);
    for(const cluster of model.clusters) {
      const {root:a,delta:b}=cluster,t=a.y+.5*b.y;
      if(Math.abs(y+h*t-eye.y)>3.9+.08*h)continue;
      const u=a.x+.5*b.x+leanX*t,v=a.z+.5*b.z+leanZ*t;
      const g=sin(phase*5.4+18*t+v*1.8),size=w*(1+.128*g);
      p.set(x+size*(c*u+s*v),y+h*(t+t*(1-t)*(sag+.066*g)),z+size*(-s*u+c*v));
      const distance=p.distanceToSquared(eye);
      if(distance>13.1)continue;
      sphere.radius=.82+.53*Math.hypot(w*b.x,h*b.y,w*b.z);
      if(!frustum.intersectsSphere(sphere))continue;
      selected.push({site,cluster,distance});
    }
  }
  function finish(transform) {
    const count=Math.min(selected.length,capacity);
    mesh.visible=count>0;
    mesh.count=count;
    if(!count)return;
    if(selected.length>capacity)selected.sort((a,b)=>a.distance-b.distance);
    for(let i=0;i<count;i++){
      const {site,cluster}=selected[i];
      const {root:a,delta:b,shade,frost}=cluster;
      mesh.setMatrixAt(i,transform(site));
      start.setXYZW(i,a.x,a.y,a.z,frost);
      delta.setXYZW(i,b.x,b.y,b.z,shade*site.shade);
    }
    for(const a of [start,delta,mesh.instanceMatrix]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0,count*a.itemSize);
      a.needsUpdate=true;
    }
    selected.length=0;
  }
  return {collect,finish};
}
