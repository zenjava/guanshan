import * as T from 'three';

// At long range the entire aircraft is about two pixels across. Build this
// shared airframe only when the viewer zooms in or approaches the formation.
export function droneBodies(instances,clock) {
  const points=[], colours=[], axes=[], indices=[];
  const carbon=[.018,.025,.04,.012], slate=[.073,.094,.123,.015];
  const silver=[.26,.31,.355,.03], lens=[.023,.026,.036,.75];
  const noSpin=[0,0,0];
  function face(vertices,paint,axis=noSpin) {
    const start=points.length/3;
    for (const p of vertices) { points.push(...p); colours.push(...paint); axes.push(...axis); }
    indices.push(start,start+1,start+2);
    if(vertices.length===4) indices.push(start+2,start+3,start);
  }
  function drum(x,z,y0,y1,r0,r1,paint) {
    const point=(i,r,y)=>[x+r*Math.cos(i*Math.PI/4),y,z+r*Math.sin(i*Math.PI/4)];
    for(let i=0;i<8;i++) {
      const a=point(i,r0,y0), b=point(i+1,r0,y0), c=point(i+1,r1,y1), d=point(i,r1,y1);
      face([a,b,c,d],paint);
      face([a,b,[x,y0,z]],paint);
      face([c,d,[x,y1,z]],paint);
    }
  }
  // The world-space origin is the illuminated diffuser underneath the battery.
  drum(0,0,0,.043,.043,.071,lens);
  drum(0,0,.044,.109,.091,.105,carbon);
  drum(0,0,.11,.139,.11,.081,silver);
  for(const sx of [-1,1]) for(const sz of [-1,1]) {
    const x=.149*sx, z=.149*sz;
    const end=(d,y,f)=>[x*f+sz*d,y,z*f-sx*d];
    const a=end(-.012,.078,.3), b=end(.012,.078,.3), c=end(.009,.108,1), d=end(-.009,.108,1);
    const e=end(-.012,.101,.3), f=end(.012,.101,.3), g=end(.009,.13,1), h=end(-.009,.13,1);
    face([a,b,c,d],slate); face([e,f,g,h],carbon); face([a,d,h,e],slate); face([b,c,g,f],carbon);
    drum(x,z,.091,.143,.024,.029,slate);
    face([[x-.012,.089,z],[x,.089,z-.012],[x+.012,.089,z],[x,.089,z+.012]],
      sx<0?[.94,.05,.04,0]:[.02,.71,.39,0]);
    for(const s of [-1,1]) {
      face([[x,.149,z-.009*s],[x+.105*s,.149,z-.014*s],[x+.117*s,.149,z+.006*s],[x,.149,z+.01*s]],
        slate,[x,z,sx*sz]);
    }
  }
  const geo = new T.InstancedBufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setAttribute('paint',new T.Float32BufferAttribute(colours,4));
  geo.setAttribute('motor',new T.Float32BufferAttribute(axes,3));
  geo.setIndex(indices);
  instances(geo);
  const mat = new T.ShaderMaterial({
    uniforms:{seconds:clock},side:T.DoubleSide,
    vertexShader:`
      attribute vec4 craft,led,paint;
      attribute vec3 motor;
      uniform float seconds;
      varying vec3 body;
      mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
      void main(){
        vec3 p=position;
        if(motor.z!=0.)p.xz=motor.xy+rot(seconds*24.*motor.z+craft.w*7.)*(p.xz-motor.xy);
        p.xz=rot(craft.w)*p.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(craft.xyz+p,1.);
        body=paint.rgb+paint.a*led.rgb*led.w;
      }`,
    fragmentShader:'varying vec3 body; void main(){gl_FragColor=vec4(body,1.);}',
  });
  const mesh = new T.Mesh(geo,mat);
  mesh.name = '观山灯阵 · 四旋翼机体';
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  return mesh;
}
