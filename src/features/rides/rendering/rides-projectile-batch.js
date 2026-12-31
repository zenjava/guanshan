import {
  AdditiveBlending, BufferAttribute, DataTexture, DoubleSide, DynamicDrawUsage,
  InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MirroredRepeatWrapping, NormalBlending, RedFormat, ShaderMaterial,
} from 'three';

// One draw for translucent smoke and cores, one for light. The vertices for
// ribbons face the actual view even through a camera change or during a replay.
const vertexShader = `
  attribute vec4 startSize;
  attribute vec4 endSize;
  attribute vec4 hue;
  attribute vec3 style;
  varying vec2 uv0;
  varying vec4 ink;
  varying float mode;
  varying float phase;
  void main(){
    vec4 a=viewMatrix*vec4(startSize.xyz,1.);
    vec4 b=viewMatrix*vec4(endSize.xyz,1.);
    float t=position.y*.5+.5;
    mode=style.x;
    phase=style.y;
    ink=vec4(hue.rgb,mix(hue.a,style.z,t));
    uv0=position.xy;
    vec4 center=a;
    if(mode>2.5&&mode<4.5){
      center=mix(a,b,t);
      vec2 ray=b.xy*max(.001,-a.z)-a.xy*max(.001,-b.z);
      vec2 normal=length(ray)<.00001?vec2(1.,0.):normalize(vec2(-ray.y,ray.x));
      // Keep a fine, subpixel fringe on distant streaks. The two end
      // points retain their own depths, so buildings can interrupt a trail.
      float width=mix(startSize.w,endSize.w,t);
      center.xy+=normal*position.x*(mode<3.5?max(width,-center.z*.00079):width);
    }else{
      float c=cos(style.y),s=sin(style.y);
      vec2 xy=mat2(c,s,-s,c)*position.xy;
      float width=mode<.5?max(startSize.w,-a.z*.0031):startSize.w;
      center.xy+=xy*width;
    }
    ink.a*=smoothstep(.03,.75,-center.z);
    gl_Position=projectionMatrix*center;
  }
`;
const fragmentShader = `
  uniform sampler2D billow;
  varying vec2 uv0;
  varying vec4 ink;
  varying float mode;
  varying float phase;
  float turbulence(vec2 uv){
    return texture2D(billow,uv).r*.72+texture2D(billow,uv*1.83+vec2(.32,.61)).r*.28;
  }
  void main(){
    float r2=dot(uv0,uv0);
    vec3 rgb=ink.rgb;
    float f;
    if(mode<.5){
      f=max(0.,1.-r2);
      f=f*f/(1.+5.*r2);
    }else if(mode<1.5){
      float d=texture2D(billow,uv0*.5+.5).r;
      f=d*(1.-smoothstep(.01,1.,r2));
      rgb*=.73+.43*d-.17*uv0.y;
    }else if(mode<2.5){
      // Model a translucent pearl with a deep green shell and a hot heart.
      float h=sqrt(max(0.,1.-r2));
      vec3 n=vec3(uv0,h);
      float glint=pow(max(0.,dot(n,vec3(-.451,.622,.64))),16.);
      rgb=rgb*(.44+.38*h+1.19*pow(1.-h,2.))+
        vec3(.62,1.23,1.48)*pow(h,12.)+vec3(1.45,1.13,.58)*glint;
      f=1.-smoothstep(.88,1.,r2);
    }else if(mode<3.5){
      f=1.-abs(uv0.x);
      f*=f;
    }else if(mode<4.5){
      float t=uv0.y*.5+.5;
      float d=turbulence(vec2(uv0.x*.31+.46,t*.71+phase));
      float edge=abs(uv0.x+(d-.45)*.38);
      f=(1.-smoothstep(.15,.96,edge))*(.38+.78*d);
      f*=smoothstep(0.,.16,t)*(1.-smoothstep(.48,1.,t));
      float hot=(1.-smoothstep(.04,.62,edge))*(1.-t)*(.42+.75*d);
      rgb=mix(rgb,vec3(2.55,1.48,.44),hot);
    }else{
      float d=turbulence(uv0*.36+.5+vec2(.09*sin(phase),.11*cos(phase)));
      float edge=1.-smoothstep(.15,1.,r2);
      if(mode<5.5){
        float body=d*edge;
        f=smoothstep(.08,.56,body)*edge;
        rgb=mix(rgb,vec3(1.96,.61,.08),smoothstep(.26,.72,body)*.86);
      }else{
        f=smoothstep(.10,.65,d)*edge;
        rgb*=.61+.64*d+.28*uv0.y;
      }
    }
    gl_FragColor=vec4(rgb,ink.a*f);
  }
`;

// A seeded cloud mask is generated once on the first shot. Rotation, size,
// buoyancy and alpha are per puff; no noise lookups run on inactive frames.
function vaporMask(){
  const n=96,data=new Uint8Array(n*n),noise=new Float32Array(n*n);
  let seed=3268;
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
  for(let k=3;k<=48;k*=2){
    const w=k+1,field=Float32Array.from({length:w*w},roll);
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=x/n*k,b=y/n*k,i=Math.floor(a),j=Math.floor(b);
      const u=a-i,v=b-j,p=u*u*(3-2*u),q=v*v*(3-2*v),s=i+w*j;
      noise[x+n*y]+=((field[s]*(1-p)+field[s+1]*p)*(1-q)+
        (field[s+w]*(1-p)+field[s+w+1]*p)*q)*Math.sqrt(3/k);
    }
  }
  for(let i=0;i<data.length;i++)data[i]=Math.max(0,Math.min(255,222*(noise[i]-.85)));
  const map=new DataTexture(data,n,n,RedFormat);
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=map.needsUpdate=true;
  return map;
}

function layer(parent,map,capacity,additive){
  const geo=new InstancedBufferGeometry();
  geo.setAttribute('position',new BufferAttribute(new Float32Array([-1,-1,0,1,-1,0,1,1,0,-1,1,0]),3));
  geo.setIndex([0,1,2,0,2,3]);
  const attributes=[];
  function field(name,width){
    const array=new InstancedBufferAttribute(new Float32Array(capacity*width),width).setUsage(DynamicDrawUsage);
    geo.setAttribute(name,array);
    attributes.push(array);
    return array;
  }
  const a=field('startSize',4),b=field('endSize',4),color=field('hue',4),style=field('style',3);
  const material=new ShaderMaterial({
    vertexShader,fragmentShader,uniforms:{billow:{value:map}},
    side:DoubleSide,transparent:true,depthWrite:false,toneMapped:false,
    blending:additive?AdditiveBlending:NormalBlending,
  });
  material.forceSinglePass=true;
  const mesh=new Mesh(geo,material);
  mesh.name=additive?'载具 · 光焰与流纹':'载具 · 烟尘与凝珠';
  mesh.frustumCulled=false;
  mesh.visible=false;
  mesh.raycast=()=>{};
  mesh.renderOrder=additive?14:13;
  parent.add(mesh);
  let next=0;
  function write(mode,p,q,r,s,hue,alpha,beta,angle){
    if(next>=capacity||Math.max(alpha,beta)<=.001||Math.max(r,s)<=0)return;
    a.setXYZW(next,p.x,p.y,p.z,r);
    b.setXYZW(next,q.x,q.y,q.z,s);
    color.setXYZW(next,hue[0],hue[1],hue[2],alpha);
    style.setXYZ(next++,mode,angle,beta);
  }
  function flush(){
    geo.instanceCount=next;
    mesh.visible=next>0;
    if(next)for(const item of attributes){
      item.clearUpdateRanges();
      item.addUpdateRange(0,next*item.itemSize);
      item.needsUpdate=true;
    }
    next=0;
  }
  return {
    sprite:(p,r,col,alpha,mode=0,angle=0)=>write(mode,p,p,r,r,col,alpha,alpha,angle),
    line:(p,q,r,col,alpha,beta=alpha,s=r)=>write(3,p,q,r,s,col,alpha,beta,0),
    flame:(base,tip,width,taper,col,alpha,phase)=>write(4,base,tip,width,taper,col,alpha,alpha*.52,phase),
    fireball:(p,r,col,alpha,phase)=>write(5,p,p,r,r,col,alpha,alpha,phase),
    smoke:(p,r,col,alpha,phase)=>write(6,p,p,r,r,col,alpha,alpha,phase),
    reset(){next=0;mesh.visible=false},
    dispose(){mesh.removeFromParent();geo.dispose();mesh.material.dispose()},
    flush,
  };
}

export function projectileLayers(parent){
  const map=vaporMask();
  map.wrapS=map.wrapT=MirroredRepeatWrapping;
  const vapor=layer(parent,map,768,false),light=layer(parent,map,3072,true);
  return {vapor,light,dispose(){vapor.dispose();light.dispose();map.dispose()}};
}
