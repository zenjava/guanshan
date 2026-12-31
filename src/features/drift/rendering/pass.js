import * as T from 'three';
import {tiles} from '../../../world/graphics/surfaces.js';
import {Batch,paint,canvasMap,removeMeshes} from './mesh.js';
import {random,clamp,HALF,STEP} from '../domain/course.js';
import {GRID} from '../domain/handling.js';

const TAU=Math.PI*2;
const length=80;
const point=(p,l,h=0)=>[p.x+p.rx*l,p.y+h,p.z+p.rz*l];
const strip=(b,a,c,l,r,h,col,uv)=>b.quad(point(a,l,h),point(a,r,h),point(c,r,h),point(c,l,h),col,uv);
function tar(){
  const tex=canvasMap(512,512,(ctx,w,h)=>{
    const rand=random(301);
    const data=ctx.createImageData(w,h);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const o=4*(i+j*w);
      const tracks=9*Math.pow(Math.cos(i*Math.PI/128),6);
      const n=67+rand()*30+rand()*8+tracks+Math.cos(i*.073)*2+Math.sin(i*.253)*1.7;
      data.data.set([n,n+1,n+3,255],o);
    }
    ctx.putImageData(data,0,0);
    ctx.fillStyle='rgba(16,16,24,.075)';
    for(let i=0;i<84;i++)ctx.fillRect(rand()*w,rand()*h,rand()*4,rand()*57);
    ctx.strokeStyle='rgba(26,31,35,.35)';
    for(let j=0;j<5;j++){
      const x=rand()*w,y=rand()*h;
      ctx.beginPath();ctx.moveTo(x,y);
      for(let i=1;i<10;i++)ctx.lineTo(x+i*6+rand()*17,y+i*8+rand()*13);
      ctx.stroke();
    }
  });
  tex.wrapT=T.RepeatWrapping;return tex;
}

function ridges(scene){
  const group=new T.Group();
  scene.add(group);
  const rings=[0x486e56,0x648677,0x88a899,0x9bb8b4,0xb5cfcb];
  const batch=new Batch(),tint=new T.Color(),mist=new T.Color(0xcde2e1);
  for(let layer=0;layer<rings.length;layer++){
    const r=168+layer*87;
    // Oblique foothills, progressively finer ridges and a cap of valley mist.
    // The camera follows the local altitude so distant layers never gap.
    batch.skin(768,6,(u,v)=>{
      const a=u*TAU,phase=a+.09*(1-v);
      const jag=.012*Math.sin(phase*31+layer)+.006*Math.cos(phase*74+layer)
        +.004*Math.sin(phase*123)+.002*Math.sin(a*247+layer);
      const height=r*(.014+layer*.043+.048*Math.sin(phase*5+layer*1.6)+.029*Math.sin(phase*9+.8*layer)+jag);
      const delta=r*(1+.094*Math.sin(9*phase+layer))*(layer?.84+.16*v:v**.22);
      return [Math.cos(a)*delta,height-203*(1-v)**2,Math.sin(a)*delta];
    },(u,v)=>{
      const a=(u*TAU+.09*(1-v));
      const variation=.08*Math.sin(a*11+layer)+.055*Math.sin(42*a)+.03*Math.cos(a*101)+.017*Math.sin(a*293);
      return tint.set(rings[layer]).multiplyScalar(1+variation*(1-layer*.16))
        .lerp(mist,clamp((1-v)*1.37-.07,.02,.58));
    });
  }
  batch.add(group,new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,fog:false}),'黄旗尖·远山');
  return group;
}
export function shoulder(p,sign,d){
  const slope=clamp(-p.rz*sign*1.85,-1,1),u=Math.max(0,d-HALF-.29);
  const rise=u*u/(u+.84);
  return -.013+rise*slope*(.81+.18*Math.sin(p.y*.49)+.115*Math.cos(p.x*.207+p.z*.225))+
    Math.min(.91,u*.235)*(.55*Math.sin(d*.546+p.s*.15)+.18*Math.cos(d*1.43-p.s*.43));
}
// Shared rows slope out from the guardrail apron. Across a chunk boundary,
// identical station coordinates produce the same heights and texture phase.
const bank=[HALF+.096,6.62,7.5,8.84,10.95,14,18,22,27];
function ground(batch,rows,start,end,side){
  const n=bank.length,shade=new T.Color(),dirt=new T.Color(0x95846a);
  for(let s=start;s<=end;s+=STEP){
    const p=rows[s/STEP],base=batch.pos.length/3;
    for(let j=0;j<n;j++){
      const d=bank[j],h=shoulder(p,side,d);
      const earth=clamp((8.02-d)*.57+.27*Math.sin(s*.23+d*.61)+.17*Math.cos(s*.078-d),0,1);
      shade.set(0x638a49).lerp(dirt,earth).multiplyScalar(.87+.13*Math.cos(d*.73+s*.114));
      batch.pos.push(...point(p,side*d,h));batch.colors.push(shade.r,shade.g,shade.b);
      batch.coords.push(d*.24,s*.21);
      if(j&&s>start){
        const i=base+j;
        batch.indices.push(i-n-1,i-n,i,i-n-1,i,i-1);
      }
    }
  }
}

// The two side-profile rows already show the trunk. Texture.flipY=true,
// so the top edge of each side profile has the higher v coordinate.
function tree(batch,p,d,size,rng){
  const side=Math.sign(d);
  const [x,y,z]=point(p,d,shoulder(p,side,Math.abs(d))-.119*size);
  const type=Math.floor(rng()*8),u=(type+.023)/8,U=(type+.977)/8;
  const row=size<3||rng()<.6?5:4;
  const v=(row+.028)/6,V=(row+.972)/6;
  const radius=Math.min((Math.abs(d)-5.45)*1.21,size*(.444+rng()*.152)),start=0,end=size;
  const col=rng()<.095?0xffc48a:rng()<.5?0xcce3ad:0xe4efcd;
  const a=rng()*TAU;
  for(let i=0;i<3;i++){
    const dx=radius*Math.cos(a+i*Math.PI/3),dz=radius*Math.sin(a+i*Math.PI/3);
    batch.quad([x-dx,y+start,z-dz],[x+dx,y+start,z+dz],[x+dx,y+end,z+dz],[x-dx,y+end,z-dz],col,[u,v,U,v,U,V,u,V]);
  }
}
// Low rounded crowns come from the trunk-free atlas row. Their bases follow
// the actual hill, leaving irregular gaps of exposed soil and embedded rock.
function teaShrub(batch,p,side,d,rng){
  const [x,y,z]=point(p,side*d,shoulder(p,side,d)-.28);
  const radius=.84+rng()*.54,h=1.06+rng()*.61,a=rng()*TAU;
  const cell=Math.floor(rng()*8),u=(cell+.02)/8,U=(cell+.98)/8;
  const color=rng()>.43?0xc9e19c:0xe1ecaa;
  for(let i=0;i<2;i++){
    const dx=radius*Math.cos(a+i*1.57),dz=radius*Math.sin(a+i*1.57);
    batch.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+h,z+dz],[x-dx,y+h,z-dz],
      color,[u,.171,U,.171,U,.329,u,.329]);
  }
}
function outcrop(){
  const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const fault=.14*Math.sin(y*11+x*2.12+z)+.058*Math.cos(7*z+y*6);
    const r=1+fault*.72+.063*Math.sin(x*12+z*16);
    p.setXYZ(i,r*x+.176*y,.76*Math.sign(y)*Math.abs(y)**.69+fault*.23,r*z+.175*x);
  }
  g.computeVertexNormals();return g;
}
function warnings(posts,p,side){
  const d=side*(HALF+.24),color=0xffbc32;
  const panel=(x,y,z)=>[p.x+p.rx*(d+x)-p.rz*z,p.y+y,p.z+p.rz*(d+x)+p.rx*z];
  posts.box(0x859191,...point(p,d,.868),.059,1.86,.071,p.a);
  posts.box(color,...point(p,d,1.562),.85,.838,.064,p.a);
  for(const facing of [-1,1]){
    const q=(x,y)=>panel(x*side,y,facing*.037);
    posts.quad(q(.35,1.93),q(.085,1.93),q(-.349,1.562),q(-.065,1.562),0x131919);
    posts.quad(q(-.349,1.562),q(-.065,1.562),q(.35,1.194),q(.085,1.194),0x131919);
  }
}
// Roadside plates are baked into the same geometry as the guardrails. The
// sign on the reverse approach has its own position and opposite handedness.
function hairpinPlate(batch,p){
  const {distance,dir}=p.marker;
  const d=(HALF+.68)*dir,turn=p.hairpin.side*dir;
  const front=(x,y)=>[p.x+p.rx*(d+x*dir)-p.rz*.057*dir,p.y+y,
    p.z+p.rz*(d+x*dir)+p.rx*.057*dir];
  const ink=0x172326,amber=0xffbe34;
  batch.box(0x87958f,...point(p,d,1.13),.078,2.24,.101,p.a);
  batch.box(ink,...point(p,d,1.955),1.25,1.79,.083,p.a);
  const at=(x,y)=>front(x*turn,y);
  batch.quad(at(-.58,1.65),at(.58,1.65),at(.58,2.79),at(-.58,2.79),amber);
  const mark=(x,y)=>[p.x+p.rx*(d+x*dir*turn)-p.rz*.066*dir,p.y+y,
    p.z+p.rz*(d+x*dir*turn)+p.rx*.066*dir];
  const arc=(i,r)=>mark(-r*Math.cos(i*Math.PI/12),2.27+r*Math.sin(i*Math.PI/12));
  for(let i=0;i<12;i++)batch.quad(arc(i,.39),arc(i+1,.39),arc(i+1,.23),arc(i,.23),ink);
  batch.quad(mark(-.39,1.79),mark(-.23,1.79),arc(0,.23),arc(0,.39),ink);
  batch.quad(mark(.23,2.06),mark(.39,2.06),arc(12,.39),arc(12,.23),ink);
  batch.quad(mark(.11,2.07),mark(.51,2.07),mark(.31,1.78),mark(.31,1.78),ink);
  const bar=(x,y,w,h)=>batch.quad(front(x,y),front(x+w,y),front(x+w,y+h),front(x,y+h),0xfff6dd);
  for(const x of [-.445,-.105]){
    if(x<-.3&&distance===40){
      bar(x,1.34,.053,.197);bar(x,1.33,.243,.052);bar(x+.19,1.15,.054,.393);
    }else{
      bar(x,1.15,.053,.393);bar(x+.19,1.15,.053,.393);
      bar(x,1.15,.243,.052);bar(x,1.491,.243,.052);
      if(x<-.3)bar(x,1.329,.243,.052);
    }
  }
  bar(.213,1.31,.229,.045);
  for(let i=0;i<3;i++)bar(.213+i*.092,1.15,.045,.164);
}
// Rubber is part of the asphalt mesh itself, so it follows the camber and
// never fights the elevation of the painted lines. No additional draw pass.
const bands=[-1.15,-.88,-.78,-.7,-.59,-.37,.37,.59,.7,.78,.88,1.15];
const shading=[0,.48,.91,.84,.56,0,0,.56,.84,.91,.48,0];
function asphaltPanel(mesh,a,b){
  const half=HALF+.164,uvA=.125*a.s,uvB=.125*b.s;
  if(!a.rubber||!b.rubber){
    strip(mesh,a,b,-half,half,0,0xffffff,[0,uvA,1,uvA,1,uvB,0,uvB]);
    return;
  }
  const first=mesh.pos.length/3;
  for(const p of [a,b]){
    const {centre,fade}=p.rubber;
    for(let i=-1;i<=bands.length;i++){
      const x=i===-1?-half:i===bands.length?half:centre+bands[i];
      const gray=1-(shading[i]||0)*fade;
      mesh.pos.push(p.x+p.rx*x,p.y,p.z+p.rz*x);
      mesh.coords.push(.5+x/(2*half),p.s*.125);
      mesh.colors.push(gray,gray,gray);
    }
  }
  for(let i=0;i<bands.length+1;i++){
    const l=first+i,r=l+bands.length+2;
    mesh.indices.push(l,l+1,r+1,l,r+1,r);
  }
}
function gate(posts,banner,p){
  const warm=0xf3a328;
  for(const sign of [-1,1]){
    const d=sign*(HALF+.06);
    posts.box(0x25322e,...point(p,d,2.54),.278,5.166,.29,p.a);
    posts.box(warm,...point(p,d,4.787),.333,1.59,.383,p.a);
    for(let i=0;i<4;i++)posts.box(warm,...point(p,d,.91+i*.293),.294,.125,.304,p.a);
  }
  posts.box(0x28332d,...point(p,0,5.104),12.26,1.24,.279,p.a);
  for(const sign of [-1,1]){
    const at=(x,h)=>[p.x+x*p.rx*sign-sign*.152*p.rz,p.y+h,p.z+x*p.rz*sign+sign*.152*p.rx];
    banner.quad(at(-5.75,4.549),at(5.75,4.549),at(5.75,5.659),at(-5.75,5.659),0xffffff);
  }
}
function markings(b,a,p){
  const white=0xe5e3c4;
  for(const s of [-1,1]){
    strip(b,a,p,s*.066,s*.169,.013,0xf2ae3d);
    strip(b,a,p,s*(HALF-.743),s*(HALF-.592),.018,white);
    strip(b,a,p,s*(HALF-.52),s*(HALF-.13),.024,
      Math.abs(a.k)>.014?(a.s%8<4?0xc4462b:white):0x75766b);
    if(a.s%12===0)b.box(0xffd16c,...point(a,.36*s,.025),.1,.044,.127,a.a);
  }
}
function railing(b,a,p,sign){
  const side=sign*(HALF+.03);
  const sideStrip=(x0,x1,y0,y1,color)=>{
    b.quad(point(a,side+x0*sign,y0),point(p,side+x0*sign,y0),
      point(p,side+x1*sign,y1),point(a,side+x1*sign,y1),color);
  };
  sideStrip(.002,-.051,.488,.579,0xced4cf);
  sideStrip(-.051,.009,.579,.678,0x869495);
  sideStrip(.009,-.043,.678,.78,0xe3e2d9);
  sideStrip(-.043,.047,.78,.784,0xa1acaa);
  if(a.s%4===0)b.box(0x8e9698,...point(a,side+sign*.118,.395),.111,.88,.136,a.a);
  if(a.s%8===0)b.box(0xf29d37,...point(a,side,.667),.137,.119,.133,a.a);
  if(!a.marker&&a.s%10===0&&a.k*sign<-.016)warnings(b,a,sign);
}

export function pass(scene,track){
  const root=new T.Group(),sky=ridges(scene);
  sky.traverse(o=>o.layers.enable(8));
  scene.add(root);
  const lane=tar();
  const title=canvasMap(1024,100,ctx=>{
    ctx.fillStyle='#18241f';ctx.fillRect(0,0,1024,100);ctx.fillStyle='#f5b239';
    ctx.textAlign='center';ctx.font='66px brush, serif';ctx.fillText('黄 旗 尖',512,72);
    ctx.font='bold italic 26px sans-serif';ctx.fillStyle='#eee7cf';
    ctx.fillText('HUANGQIJIAN',191,60);ctx.fillText('HILL  SPRINT',833,60);
    for(let j=0;j<4;j++)for(let i=0;i<3;i++)if((i+j)%2===0){
      ctx.fillRect(8+i*23,j*23+4,23,23);ctx.fillRect(947+i*23,j*23+4,23,23);
    }
  });
  const mats={
    asphalt:paint({map:lane,roughness:.84}),
    hardware:paint({metalness:.085,roughness:.69}),
    banner:new T.MeshBasicMaterial({map:title,side:T.DoubleSide}),
    soil:paint({map:tiles.grass||null}),
    trees:new T.MeshBasicMaterial({map:tiles['forest-crowns']||null,side:T.DoubleSide,alphaTest:.26,
      vertexColors:true,alphaToCoverage:true}),
    stones:new T.MeshStandardMaterial({map:tiles.rock||null,normalMap:tiles['rock-n']||null,
      roughness:.92,color:0xaaa498,normalScale:new T.Vector2(.77,.77)})
  };
  const segments=new Map();
  function build(id){
    const group=new T.Group(),rng=random(id*1223+5011);
    const asphalt=new Batch(),hard=new Batch(),banner=new Batch(),soil=new Batch(),leaves=new Batch();
    const rocks=[];
    const start=id*length,end=Math.min(start+length,track.length);
    const name=group.name='黄旗尖·'+start+'m·';
    for(const side of [-1,1])ground(soil,track.rows,start,end,side);
    for(let s=start;s<end;s+=STEP){
      const a=track.rows[s/STEP],p=track.rows[s/STEP+1];
      asphaltPanel(asphalt,a,p);
      markings(hard,a,p);
      if(a.marker)hairpinPlate(hard,a);
      const launch=s===GRID+12||s===track.length-GRID-12;
      if(launch||s%500===0&&s>76&&s<track.length-76)gate(hard,banner,a);
      if(launch)for(let i=0;i<22;i++)for(let j=0;j<2;j++){
        const x=-4.95+.45*i,t=track.sample(s+.45*j),u=track.sample(s+.45*(j+1));
        strip(hard,t,u,x,x+.45,.033,(i+j)%2?0xf6e8ce:0x353534);
      }
      for(const side of [-1,1]){
        railing(hard,a,p,side);
        // Below the tree line the exposed bank falls away to the valley.
        soil.quad(point(a,side*27,shoulder(a,side,27)),point(p,side*27,shoulder(p,side,27)),
          point(p,side*28,-87),point(a,side*28,-87),0x68784e);
        const garden=(s<60||s>track.length-120||Math.sin(s*.018+1.35)>.54)&&-a.rz*side>.28;
        if(garden)for(let j=0;j<4;j++){
          const d=7.66+j*2.18+.42*Math.sin(s*.18+j)+rng()*.57;
          if(rng()>.18)teaShrub(leaves,a,side,d,rng);
        }
        if(s%4===0&&rng()>(garden?.68:.17))tree(leaves,a,side*(10.12+rng()*2.4),8.1+rng()*7,rng);
        if(s%4===2)tree(leaves,a,side*(17+rng()*5),12+rng()*8,rng);
        if(!garden&&rng()<.79)tree(leaves,a,side*(7.57+rng()*1.34),1.75+rng()*2.36,rng);
        if(-a.rz*side>.21&&rng()>(garden?.54:.23)){
          const d=8.34+rng()*2.47,scale=.66+rng()*(garden?1.13:1.8);
          rocks.push({p:point(a,side*d,shoulder(a,side,d)-.57),a:a.a,w:Math.min(scale,d-6.6),h:scale*(1.43+rng()*1.61),l:scale*1.57});
          const e=6.6+rng()*.68;
          rocks.push({p:point(a,side*e,shoulder(a,side,e)-.23),a:a.a,w:.31+rng()*.3,h:.37+rng()*.63,l:.64+rng()*.5});
        }
      }
    }
    if(rocks.length){
      const stones=new T.InstancedMesh(outcrop(),mats.stones,rocks.length);
      stones.geometry.name=stones.name=name+'岩壁';
      const tmp=new T.Object3D();
      rocks.forEach((r,i)=>{
        tmp.position.set(...r.p);tmp.rotation.set(rng()*.32,-r.a+rng()*.26,rng()*.18,'YXZ');
        tmp.scale.set(r.w,r.h,r.l);tmp.updateMatrix();stones.setMatrixAt(i,tmp.matrix);
      });
      stones.castShadow=true;stones.receiveShadow=true;group.add(stones);
    }
    asphalt.add(group,mats.asphalt,name+'路面').receiveShadow=true;
    if(banner.pos.length)banner.add(group,mats.banner,name+'拱门');
    const hardware=hard.add(group,mats.hardware,name+'护栏与道钉');
    hardware.castShadow=true;hardware.receiveShadow=true;
    soil.add(group,mats.soil,name+'山坡').receiveShadow=true;
    leaves.add(group,mats.trees,name+'树林').castShadow=true;
    root.add(group);segments.set(id,group);
  }
  let head=-1;
  function move(run){
    const p=run.pose;
    sky.position.set(p.x,p.y,p.z);
    const s=run.dir>0?run.s:track.length-run.s;
    const here=Math.floor(s/length);
    if(here===head)return;
    head=here;
    const first=Math.max(0,head-(run.dir>0?1:4));
    const last=Math.min(Math.ceil(track.length/length)-1,head+(run.dir>0?4:1));
    for(const [id,chunk] of segments)if(id<first||id>last){
      removeMeshes(chunk);segments.delete(id);
    }
    for(let i=first;i<=last;i++)if(!segments.has(i))build(i);
  }
  // Use only the current and immediately adjacent road for the small
  // convex mirrors. The principal camera retains all six road sections.
  function mirrors(){
    for(const [id,chunk] of segments){
      const near=Math.abs(head-id)<=1;
      for(const o of chunk.children)near?o.layers.enable(8):o.layers.disable(8);
    }
  }
  return {move,mirrors,dispose(){
    removeMeshes(root);removeMeshes(sky,true);
    for(const mat of Object.values(mats))mat.dispose();
    lane.dispose();title.dispose();segments.clear();
  },get chunks(){return segments.size}};
}
