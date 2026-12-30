import * as T from 'three';

// Small articulated sculptures. A joint has one indexed mesh, including
// the curved surfaces of the robe, all its embroidery and the anatomy.
// Ring seams share vertices, preventing a visible line through the face.
const {PI,sin,cos}=Math,TAU=2*PI;
export const fiber=-1,silk=.32,metal=.67,light=1;
export function courtFinish(clock){
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.52,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{
    s.uniforms.courtTime=clock;
    s.vertexShader='attribute vec2 finish; uniform float courtTime; varying vec4 vCourt;\n'+
      s.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vCourt=vec4(position,finish.y);
        float period=courtTime*1.53+position.x*2.36+position.y*.76;
        transformed.x+=finish.x*(sin(period)+.24*sin(2.9*period));
        transformed.z+=finish.x*.74*cos(period+position.z);
      `);
    s.fragmentShader='varying vec4 vCourt; uniform float courtTime;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float brocade=1.-smoothstep(.04,.22,abs(vCourt.w-.32));
        float brass=1.-smoothstep(.04,.21,abs(vCourt.w-.67));
        float hair=1.-smoothstep(-1.,-.6,vCourt.w);
        vec2 cloth=vec2(vCourt.x+vCourt.z*.37,vCourt.y)*49.;
        float knot=sin(cloth.x+sin(cloth.y))*sin(cloth.y*1.43);
        float detail=1.-smoothstep(.46,2.8,length(fwidth(cloth)));
        diffuseColor.rgb*=1.+brocade*detail*(.15*knot+.036*sin(cloth.y*4.));
        vec3 p=vCourt.xyz*4.;
        float caustic=sin(p.x+p.y*.44+sin(p.z+courtTime*.57))+sin(p.y+p.z*.47+cos(p.x+courtTime*.29));
        diffuseColor.rgb+=vec3(.033,.071,.11)*smoothstep(1.51,2.,caustic);
      `)
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor-=brass*.219+brocade*.065;
        roughnessFactor+=.265*hair;
      `)
      .replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor+=brass*.33;
      `)
      .replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*(.032+brass*.12+1.39*smoothstep(.92,.99,vCourt.w));
      `)
      .replace('#include <opaque_fragment>',`
        float fiberPeak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
        outgoingLight/=1.+hair*.62*max(0.,fiberPeak-.36);
        #include <opaque_fragment>
      `);
  };
  mat.customProgramCacheKey=()=> 'guanshan-court-v2';
  return mat;
}
export function sculpt(){
  const points=[],indices=[],color=[],finish=[],shade=new T.Color();
  // m intervals along the centre line, n around the cross section.
  function surface(c,n,m,get,kind=0,sway=0,open=false){
    const start=points.length/3,count=n+Number(open);
    if(typeof c!=='function')shade.set(c);
    for(let j=0;j<=m;j++){
      const v=j/m;
      for(let i=0;i<count;i++){
        const u=i/n,p=get(u,v,j);
        points.push(p[0],p[1],p[2]);
        if(typeof c==='function')shade.set(c(u,v,j));
        color.push(shade.r,shade.g,shade.b);
        finish.push(typeof sway==='function'?sway(u,v):sway,kind);
        if(j&&i<n){
          const k=start+j*count+i,l=i===count-1?k-i:k+1;
          indices.push(k-count,l-count,l,k-count,l,k);
        }
      }
    }
  }
  function oval(c,x,y,z,w,h,d,tilt=0,kind=0,n=12){
    const ct=cos(tilt),st=sin(tilt);
    surface(c,n,Math.ceil(n*.62),(u,v)=>{
      const a=TAU*u,b=PI*(v-.5),dx=w*sin(a)*cos(b),dy=h*sin(b);
      return [x+ct*dx-st*dy,y+st*dx+ct*dy,z+d*cos(a)*cos(b)];
    },kind);
  }
  // [height, horizontal radius, front radius, front offset, lateral offset]
  function form(c,profile,n=24,kind=0,fold=0,sway=0){
    const m=profile.length-1;
    surface(c,n,m,(u,v,j)=>{
      const [y,w,d,z=0,x=0]=profile[j],a=TAU*u;
      const relief=1+fold*(1-.84*v)*cos(12*a+.81*v);
      return [x+w*sin(a)*relief,y,z+d*cos(a)*relief];
    },kind,sway);
  }
  function tube(c,control,radii,kind=0,n=8,steps=0,sway=0){
    const line=new T.CatmullRomCurve3(control.map(a=>new T.Vector3(...a)));
    const path=line.getPoints(steps||Math.max(3,(control.length-1)*3));
    const sides=[],ups=[],scales=[],tangent=new T.Vector3(),side=new T.Vector3();
    const m=path.length-1;
    for(let j=0;j<=m;j++){
      tangent.subVectors(path[Math.min(m,j+1)],path[Math.max(0,j-1)]).normalize();
      if(!j)side.set(0,0,1);
      side.addScaledVector(tangent,-side.dot(tangent));
      if(side.lengthSq()<1e-6)side.crossVectors(tangent,Math.abs(tangent.y)<.93?new T.Vector3(0,1,0):new T.Vector3(1,0,0));
      sides.push(side.normalize().clone());ups.push(new T.Vector3().crossVectors(tangent,side));
      if(typeof radii==='number')scales.push(radii);
      else{
        const f=j/m*(radii.length-1),i=Math.min(radii.length-2,Math.floor(f));
        scales.push(radii[i]+(radii[i+1]-radii[i])*(f-i));
      }
    }
    surface(c,n,m,(u,v,j)=>{
      const a=TAU*u,p=path[j],q=sides[j],r=ups[j],s=scales[j]*cos(a),t=scales[j]*sin(a);
      return [p.x+s*q.x+t*r.x,p.y+s*q.y+t*r.y,p.z+s*q.z+t*r.z];
    },kind,sway);
  }
  function band(c,x,y,z,w,d,r,kind=metal,n=34){
    surface(c,n,6,(u,v)=>[x+sin(u*TAU)*(w+r*cos(v*TAU)),y+r*sin(v*TAU),z+cos(u*TAU)*(d+r*cos(v*TAU))],kind);
  }
  function mesh(parent,material,name,pivot=[0,0,0]){
    const g=new T.BufferGeometry();
    g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(color,3));
    g.setAttribute('finish',new T.Float32BufferAttribute(finish,2));
    g.computeVertexNormals();g.translate(-pivot[0],-pivot[1],-pivot[2]);
    const m=new T.Mesh(g,material);m.name=name;m.position.set(...pivot);parent.add(m);
    return m;
  }
  return {surface,form,oval,tube,band,mesh};
}
