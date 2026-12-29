import {DoubleSide,Mesh,PlaneGeometry,ShaderMaterial,Vector4} from 'three';

// A diffuse contact term complements the directional shadow. The same four
// wheel probes the suspension fits also bend the patch on cambers and crests.
// Whole vehicle and four independently weighted feet share a single draw.
const shapes={
  // Underbody x/z radii, intensity, footprint x/z radii and straight track length.
  car:[1.17,2.62,.40,.30,.36,0],
  motorcycle:[.42,1.21,.20,.15,.26,0],
  tank:[2.13,3.95,.43,.45,.47,2.17],
  jet:[3.81,6.9,.28,.36,.45,0],
  horse:[.52,1.32,.15,.17,.195,0],
  dragon:[.91,2.48,.15,.24,.32,0]
};
export function rideContact(){
  const chassis=new Vector4(),form=new Vector4(),slope=new Vector4();
  const pads=Array.from({length:4},()=>new Vector4());
  const material=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    uniforms:{chassis:{value:chassis},form:{value:form},slope:{value:slope},pads:{value:pads}},
    vertexShader:`
      uniform vec4 chassis,slope;
      varying vec2 local;
      void main(){
        local=position.xy*chassis.xy;
        float base=dot(local,slope.xy)+slope.z*local.x*local.y+slope.w;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local.x,base,local.y,1.);
      }`,
    fragmentShader:`
      uniform vec4 chassis,form,pads[4];
      varying vec2 local;
      void main(){
        vec2 q=local/chassis.xy;
        float ao=chassis.z*pow(max(0.,1.-dot(q,q)),2.);
        for(int i=0;i<4;i++){
          vec2 d=abs(local-pads[i].xy);
          d.y=max(0.,d.y-form.z);
          d/=form.xy;
          float r=max(0.,1.-dot(d,d));
          ao+=pads[i].z*r*r;
        }
        gl_FragColor=vec4(.021,.012,.007,min(.72,ao)*chassis.w);
      }`
  });
  const mesh=new Mesh(new PlaneGeometry(2,2,10,12),material);
  mesh.name='载具 · 接地遮蔽';
  mesh.frustumCulled=false;
  mesh.renderOrder=-2;
  function update(spec,s){
    const t=s.patch;
    mesh.visible=s.grounded&&!!t;
    if(!mesh.visible)return;
    const {id,feet}=s,h=t.heights,shape=shapes[id];
    const center=(h[0]+h[1]+h[2]+h[3])*.25;
    const twist=(h[0]-h[1]-h[2]+h[3])*.25/(spec.track*spec.axle);
    const atten=1/(1+5*t.rough);
    mesh.position.set(s.position.x,center,s.position.z);
    mesh.rotation.y=s.heading;
    chassis.set(shape[0],shape[1],shape[2],atten);
    form.set(shape[3],shape[4],shape[5],0);
    slope.set(t.cross,t.rise,twist,.017);
    const sp=Math.sin(s.pitch),cp=Math.cos(s.pitch),sr=Math.sin(s.roll),cr=Math.cos(s.roll);
    for(let i=0;i<4;i++){
      const foot=feet?.[i];
      const x=foot?foot.x:id==='motorcycle'||id==='jet'&&i<2?0:(i%2?-spec.track:spec.track);
      const z=foot?foot.z:id==='tank'?0:id==='jet'?(i<2?4.15:-1.81):(i<2?spec.axle:-spec.axle);
      const y=foot?foot.y-(id==='dragon'?.218:0):s.suspension[i];
      const dy=x*sr+y*cr,u=x*cr-y*sr,v=z*cp-dy*sp;
      const height=s.position.y+(s.bump||0)+dy*cp+z*sp;
      const clearance=Math.max(0,height-(center+t.cross*u+t.rise*v+twist*u*v));
      const amount=id==='tank'?.26:id==='motorcycle'?.31:foot?.53:.49;
      pads[i].set(u,v,amount*Math.exp(-10*clearance),0);
    }
  }
  return {mesh,update};
}
