import * as T from 'three';

const {sin,cos,min,abs}=Math;
const {smoothstep}=T.MathUtils;
const history=26, capacity=14;

// Short visual wake for other skiers. They never stamp the player's physics
// grid. Each strip has two edges, the shader cuts one trench or two inside it.
export function createSkierTraces({scene,camera,env}){
  const traces=[],free=[],slots=history*capacity;
  const geometry=new T.BufferGeometry();
  const vertices=new T.BufferAttribute(new Float32Array(slots*6),3).setUsage(T.DynamicDrawUsage);
  const section=new T.BufferAttribute(new Float32Array(slots*8),4).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',vertices);
  geometry.setAttribute('cut',section);
  const indices=new T.BufferAttribute(new Uint16Array(slots*6),1).setUsage(T.DynamicDrawUsage);
  geometry.setIndex(indices);
  const material=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,polygonOffset:true,
    polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:`
      attribute vec4 cut;
      varying vec4 imprint;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*view;
        imprint=cut;
        imprint.w*=1.-smoothstep(31.,63.,-view.z);
      }
    `,
    fragmentShader:`
      varying vec4 imprint;
      void main(){
        float m=abs(imprint.x)-imprint.y;
        float w=imprint.z;
        float aa=max(.011,fwidth(imprint.x)*.54);
        float bottom=1.-smoothstep(w-aa,w+aa,abs(m));
        float lip=1.-smoothstep(.018,.061+aa,abs(abs(m)-w-.036));
        float density=imprint.w*min(1.,.106/aa);
        gl_FragColor=vec4(mix(vec3(.109,.214,.324),vec3(1.5,1.61,1.72),lip),
                          density*(.32*bottom+.49*lip));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=2;mesh.visible=false;
  mesh.name='雪友 · 单双板弧形雪痕';
  scene.add(mesh);
  function add(a,range){
    if(range>62||a.speed<1.6)return;
    let trail=a.wake;
    if(!trail){
      if(traces.length>=capacity)return;
      a.wake=trail=free.pop()||{points:Array.from({length:history},()=>({}))};
      trail.rider=a;trail.head=trail.n=0;
      traces.push(trail);
    }
    const last=trail.points[trail.head];
    const distance=(a.x-last.x)**2+(a.y-last.y)**2+(a.z-last.z)**2;
    if(a.warp||distance>14||env.time-last.t>.3)trail.n=0;
    if(trail.n&&distance<.68**2)return;
    trail.head=(trail.head+1)%history;
    const p=trail.points[trail.head],b=a.boards[0],c=a.boards[a.single?0:1];
    p.t=env.time;p.x=a.x;p.z=a.z;p.y=a.y-.009;
    p.right=cos(a.yaw);p.front=sin(a.yaw);
    p.half=a.single?0:(.181+.041*abs(a.turn))*a.build;
    p.tilt=a.single?Math.tan(a.q.bank):(c.y-b.y)/(.362+.082*abs(a.turn));
    p.width=(a.single?.118:.052)*(1-.52*abs(a.turn));
    p.weight=.69+.31*abs(a.turn);
    trail.n=min(trail.n+1,history);
  }
  function update(status){
    let count=0,faces=0;
    const eye=camera.position;
    for(let t=traces.length-1;t>=0;t--){
      const trail=traces[t],{points,head,n}=trail;
      const last=points[head];
      if(env.time-last.t>3.8||abs(eye.z-last.z)>107){
        release(trail);traces[t]=traces.at(-1);traces.pop();continue;
      }
      for(let i=0;i<n;i++){
        const p=points[(head+history-i)%history],age=env.time-p.t;
        if(age>=3.8)break;
        const fade=p.weight*(1-smoothstep(age,1.6,3.8))*min(1,(n-i-1)*.24);
        if(i){
          indices.setXYZ(faces,count-2,count-1,count);
          indices.setXYZ(faces+3,count,count-1,count+1);
          faces+=6;
        }
        for(let side=-1;side<=1;side+=2){
          const r=side*(p.half+p.width+.14);
          vertices.setXYZ(count,p.x+p.right*r,p.y+r*p.tilt,p.z+p.front*r);
          section.setXYZW(count++,r,p.half,p.width,fade);
        }
      }
    }
    status.traces=faces/6;
    mesh.visible=faces>0;
    if(!faces)return;
    geometry.setDrawRange(0,faces);
    for(const a of [vertices,section,indices]){
      a.clearUpdateRanges();a.addUpdateRange(0,a===indices?faces:count*a.itemSize);a.needsUpdate=true;
    }
  }
  function release(t){
    t.rider.wake=null;t.rider=null;free.push(t);
  }
  function clear(){
    for(const t of traces)release(t);
    traces.length=0;mesh.visible=false;
  }
  return {add,update,clear,dispose(){clear();mesh.removeFromParent();geometry.dispose();material.dispose()}};
}
