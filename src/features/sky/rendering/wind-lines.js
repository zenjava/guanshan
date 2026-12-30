import * as T from 'three';
const {sin,cos}=Math;
export function windLines(scene,reduced){
  const p=[],pairs=[];
  for(let i=0;i<140;i++){
    const a=i*2.39996,r=3+(i%13)*1.167;
    for(let j=0;j<2;j++){p.push(r*cos(a),j,r*sin(a));pairs.push((i*.817)%1,((i+7)*.3337)%1)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('seed',new T.Float32BufferAttribute(pairs,2));
  const m=new T.ShaderMaterial({
    uniforms:{time:{value:0},speed:{value:0}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`attribute vec2 seed;
    uniform float time,speed;
    varying float alpha;
    void main(){
      float phase=fract(time*(.79+seed.x)+seed.y);
      vec3 p=position;
      p.y=(.5-phase)*40.*sign(speed)+p.y*abs(speed)*(1.+seed.y*4.);
      vec4 q=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*q;
      alpha=sin(3.14159*phase)*.33*abs(speed)*smoothstep(.8,4.,-q.z);
    }`,
    fragmentShader:`varying float alpha;void main(){gl_FragColor=vec4(.75,.96,1.,alpha);}`,
  });
  const lines=new T.LineSegments(g,m);lines.frustumCulled=false;scene.add(lines);
  return (position,time,speed=0)=>{
    lines.visible=!!speed&&!reduced;
    lines.position.copy(position);
    m.uniforms.time.value=time;m.uniforms.speed.value=speed;
  };
}
