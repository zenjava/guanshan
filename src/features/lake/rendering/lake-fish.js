import {life,advanceLife,decompose} from '../../../world/ecology/domain/life.js';
import * as T from 'three';
import {buildFish} from './lake-fish-model.js';
import {fishPrints} from '../ui/lake-fish-print.js';
import {species,layer} from '../storage/lake-species.js';
import {lake,lakeDepth} from '../../../world/water/domain/watershed.js';
import {bedY,palaceSolid,palaceFloor} from '../domain/palace.js';
import {tiles} from '../../../world/graphics/surfaces.js';

const {sin,cos,max,min}=Math;
const V=(...a)=>new T.Vector3(...a);
const clock={value:0};
function skin(){
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.475,metalness:.08});
  material.onBeforeCompile=shader=>{
    shader.uniforms.fishTime=clock;
    shader.uniforms.grainMap={value:tiles['rock-n']};
    shader.vertexShader='uniform float fishTime;attribute vec3 anatomy;varying vec3 skinUv;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      skinUv=anatomy;
      float phase=0.;
      #ifdef USE_INSTANCING
        phase=dot(instanceMatrix[3].xz,vec2(.231,.263));
      #endif
      float weight=.5-position.z;
      transformed.x+=weight*weight*.176*sin(fishTime*6.42+phase+position.z*6.7);
      transformed.y+=.013*sin(fishTime*2.32+phase+position.z*3.);
    `);
    shader.fragmentShader='varying vec3 skinUv;uniform sampler2D grainMap;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 bio=skinUv.xy;
      vec2 grain=texture2D(grainMap,bio*vec2(2.4,1.8)).rg-.5;
      if(skinUv.z<-1.5){
        float ray=sin(bio.x*149.+bio.y*1.67+.32*grain.x);
        diffuseColor.rgb*=.86+.19*ray+.07*grain.y-.21*pow(bio.y,3.);
      }else if(abs(skinUv.z)>.5){
        float dorsal=smoothstep(-.13,.69,cos(bio.y*6.283185));
        vec2 q=bio*vec2(36.,21.);
        vec2 cell=fract(q)-.5;
        float seed=fract(sin(dot(floor(q),vec2(9.13,78.3)))*6578.34);
        float dots=(1.-smoothstep(.045,.236,length(cell+grain*.21)))*smoothstep(.11,.56,seed);
        float fleck=skinUv.z<0.?dots*.54:0.;
        diffuseColor.rgb*=1.+grain.x*.42+grain.y*.18-dorsal*(fleck+.14);
        diffuseColor.r+=.014*grain.y;
      }
      if(skinUv.z>.5){
        float ring=skinUv.x*skinUv.z;
        vec2 st=vec2(ring,skinUv.y*36.);
        st.x+=mod(floor(st.y),2.)*.5;
        vec2 d=fract(st)-.5;
        float width=fwidth(ring);
        float border=1.-smoothstep(.02,.11,abs(d.x+1.4*d.y*d.y-.32));
        float fade=smoothstep(.17,.26,skinUv.x)*(1.-smoothstep(.08,.45,width));
        float occlusion=border*.38+.14*d.y;
        diffuseColor.rgb*=1.-occlusion*fade;
        diffuseColor.rgb+=vec3(.09,.108,.084)*pow(max(0.,1.-6.*dot(d,d)),2.)*fade;
      }
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=diffuseColor.rgb*.135;
    `);
  };
  return material;
}

export function createSchools(parent,journal){
  const material=skin(),cache=new Map();
  const object=new T.Object3D(),forward=V(),offset=V(),here=V(),right=V();
  const fishNode=new T.Group();
  parent.add(fishNode);fishNode.name='青潭 · 分层鱼群';
  const schools=[],generations=new Map();
  let band=-1,closest=null,anchor=V(),previousY=0,travel=0,stream=0;
  function mesh(f){
    if(!cache.has(f.id))cache.set(f.id,buildFish(f));
    return cache.get(f.id);
  }
  function clear(){
    for(const item of schools){item.root.removeFromParent();item.root.dispose()}
    schools.length=0;band=-1;closest=null;
  }
  function populate(b,position){
    clear();band=b;
    if(!stream)anchor.copy(position);
    previousY=position.y;
    for(let i=0;i<20;i++){
      const f=species[i+b*20];
      const n=f.style==='群游'?9:f.style==='急游'?5:f.style==='伏击'?1:f.band===5?2:3;
      const root=new T.InstancedMesh(mesh(f),material,n);
      root.instanceMatrix.setUsage(T.DynamicDrawUsage);
      root.name=f.name;root.frustumCulled=false;
      if(!generations.has(f.id))generations.set(f.id,Array.from({length:n},(_,j)=>life(1200+f.id*5+j*79)));
      fishNode.add(root);schools.push({root,f,n,health:generations.get(f.id),centre:V(),flee:V(),steer:0,turn:0});
    }
  }
  function update(dt,time,position,view,depth,mode,speed){
    clock.value=time;
    const b=layer(depth);
    if(portrait||band<0){stream=travel=0;previousY=position.y}
    if(b!==band)populate(b,position);
    // Don't snap the whole school to the player during a long descent.
    // Each school passes through a different slice of the visible water
    // column. A capped apparent drift also keeps fast dives legible.
    const change=previousY-position.y;
    previousY=position.y;
    stream+=(T.MathUtils.smoothstep(Math.abs(change)/max(dt,.001),6,40)-stream)*(1-Math.exp(-dt*5.1));
    travel+=max(-dt*18,min(dt*18,change));
    anchor.lerp(position,1-Math.exp(-dt*1.28));
    anchor.y+=(position.y-anchor.y)*stream;
    if(anchor.distanceToSquared(position)>45**2)anchor.copy(position);
    view.getWorldDirection(forward);
    const scale=[.71,.92,1.11,1.17,1.42,1.89][b];
    const room=portrait?0:mode==='dragon-dive'?4.8:mode==='submarine'?4.2:1.65;
    const boom=here.subVectors(position,view.position).dot(forward);
    right.set(forward.z,0,-forward.x).normalize();
    let best=Infinity;closest=null;
    for(let i=0;i<schools.length;i++){
      const row=schools[i],{root,f,n,centre,flee}=row;
      const a=2.39996*i+.11*time*f.drive,rad=(3.4+(i*17%13)*.82)*scale;
      const phase=time*(.36+.22*f.drive)+f.seed;
      const slice=travel+2.29*i+4.51*(i%4);
      const rise=slice-46*Math.floor(slice/46+.5);
      const fade=1-stream*T.MathUtils.smoothstep(Math.abs(rise),15,22.95);
      root.visible=f.id!==portrait?.userData.id;
      if(!root.visible)continue;
      centre.set(anchor.x+sin(a)*rad+sin(phase)*1.9,anchor.y+(i%7-3)*.86*scale+.7*cos(phase),
        anchor.z+cos(a)*rad+cos(phase*.93)*1.51);
      centre.y+=rise*stream;
      const space=room+f.base*.94;
      const delta=here.subVectors(centre,position),range=delta.length();
      const avoid=room>0&&range<space+1?Math.max(0,space+.9-range):0;
      if(avoid>0)delta.multiplyScalar(avoid/max(.08,range));
      else delta.set(0,0,0);
      flee.lerp(delta,1-Math.exp(-dt*(avoid?8:1.6)));
      centre.add(flee);
      // Avoid hiding the pilot behind a full shoal at the short end of
      // the camera boom. Individual stragglers may still cross the lens.
      const eye=here.subVectors(centre,view.position),along=eye.dot(forward);
      const side=eye.dot(right),across=Math.abs(eye.y-forward.y*along);
      const gap=room*.42+f.base*1.42;
      let steer=0;
      if(room&&along>0&&along<boom+.65&&across<gap&&Math.abs(side)<gap){
        const direction=Math.abs(row.steer)>.035?Math.sign(row.steer):side<0?-1:1;
        steer=(direction*gap-side)*(1-T.MathUtils.smoothstep(across,gap*.45,gap));
      }
      row.steer+=(steer-row.steer)*(row.ready?1-Math.exp(-dt*(steer?7:2.1)):1);
      centre.addScaledVector(right,row.steer);
      const bed=lakeDepth(centre.x,centre.z);
      if(bed<depth-12||bed<.71){
        // A fish meeting the rock face turns back towards the open basin.
        centre.x=anchor.x+(lake.x-anchor.x)*.091+2*cos(a);
        centre.z=anchor.z+(lake.z-anchor.z)*.091+2*sin(a);
      }
      let floor=lake.y-lakeDepth(centre.x,centre.z);
      if(centre.y<bedY+23){
        const x=centre.x-lake.x,z=centre.z-lake.z;
        floor=Math.max(floor,bedY+palaceFloor(x,z));
        if(palaceSolid(x,centre.y-bedY,z,.5))centre.y=bedY+19+sin(phase);
      }
      if(f.style==='贴底'&&centre.y-floor<8)centre.y=floor+.38+sin(phase)*.25;
      centre.y=min(lake.y-.43,max(floor+max(.28,f.base*f.height*.67),centre.y));
      const steering=Math.atan2(cos(phase)+cos(a)*.41+flee.x,-sin(phase*.93)-sin(a)*.48+flee.z);
      if(!row.ready){row.turn=steering;row.ready=true}
      row.turn+=Math.atan2(sin(steering-row.turn),cos(steering-row.turn))*(1-Math.exp(-dt*(avoid?6:3.3)));
      for(let j=0;j<n;j++){
        const body=row.health[j];
        if(!body.dead)advanceLife(body,dt,.013,0);
        else if(decompose(body,dt,15)>=1)row.health[j]=life(body.span);
        const k=phase+.62*j;
        const s=f.base*(1.07+.2*cos(27*j+f.seed));
        const drift=.38+f.base*.83;
        object.position.copy(centre).add(offset.set(j?sin(1.71*j)*drift:.0,j?.34*sin(k+2*j):0,j?cos(j*2.4)*drift:0));
        object.position.y=min(lake.y-.16,object.position.y);
        object.rotation.set(.135*sin(k),row.turn+.14*cos(k),.11*sin(k),'YXZ');
        const lens=T.MathUtils.smoothstep(object.position.distanceTo(view.position),.23+s*.49,.67+s*1.5);
        if(body.dead){
          object.rotation.z=Math.PI;object.position.y=max(floor+.1,object.position.y-body.decay*5);
        }
        object.scale.setScalar(max(.0001,s*lens*fade*(1-body.decay)));
        object.updateMatrix();
        root.setMatrixAt(j,object.matrix);
      }
      root.instanceMatrix.needsUpdate=true;
      const v=here.subVectors(centre,view.position),dist=v.length();
      const align=v.dot(forward)/max(.01,dist);
      const merit=dist*(2.3-align)+23*(1-align);
      if(align>.82&&dist<30&&dist>f.base*.92+.35&&merit<best&&fade>.95&&speed<48){
        best=merit;closest={id:f.id,name:f.name,distance:dist,style:f.style};
      }
    }
    if(closest&&closest.distance<12)journal.note(species[closest.id]);
  }
  let display,portrait;
  function fineMesh(f){
    const child=new T.Mesh(buildFish(f,true),material);
    child.userData.id=f.id;child.name='青潭近观 · '+f.name;
    return child;
  }
  function release(m){m?.removeFromParent();m?.geometry.dispose()}
  function study(f){
    release(portrait);portrait=f?fineMesh(f):null;
    if(!portrait)return;
    parent.add(portrait);portrait.scale.setScalar(f.base);
    journal.note(f);
  }
  function positionStudy(point,t){
    if(!portrait)return;
    portrait.position.copy(point);
    portrait.rotation.set(.05*sin(t*.71),.13*sin(t*.86),.072*cos(t*.91),'YXZ');
  }
  function showCatch(parent,f,t){
    if(display?.userData.id!==f?.id){
      release(display);display=null;
      if(f){display=fineMesh(f);parent.add(display)}
    }
    if(!display)return;
    clock.value=t;
    display.position.set(0,.23+.045*sin(t*2),-.5);
    display.rotation.set(.11,1.32+.42*sin(t*1.7),.06);
  }
  return {update,showCatch,clear,study,positionStudy,show(on){fishNode.visible=on},print:fishPrints(mesh),get closest(){return closest},
    get count(){return schools.reduce((sum,s)=>sum+s.n,0)},get band(){return band}};
}
