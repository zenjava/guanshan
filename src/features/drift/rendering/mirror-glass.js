import * as T from 'three';

// The mirror and the driver's eye share chassis coordinates. Only the
// rear camera moves in world space, so no uniforms need updating per frame.
export function mirrorGlass(optics,seat){
  const {center,normal,out,up,curve,cameraRotation,halfView}=optics;
  const rearBasis=new T.Matrix3().setFromMatrix4(
    new T.Matrix4().makeRotationFromQuaternion(cameraRotation)
  ).transpose();
  const glass=new T.ShaderMaterial({
    name:'黄旗尖 · 微凸镀银侧镜',
    side:T.DoubleSide,toneMapped:false,blending:T.NoBlending,
    uniforms:{
      uRear:{value:null},
      uEye:{value:seat},
      uCenter:{value:center},
      uNormal:{value:normal},
      uOut:{value:out},
      uUp:{value:up},
      uCurve:{value:curve},
      uRearBasis:{value:rearBasis},
      uHalfView:{value:halfView}
    },
    vertexShader:`
      attribute float mirrorEdge;
      varying vec3 vLocal;
      varying vec2 vUv;
      varying float vEdge;
      void main(){
        vLocal=position;
        vUv=uv;
        vEdge=mirrorEdge;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D uRear;
      uniform vec3 uEye,uCenter,uNormal,uOut,uUp;
      uniform float uCurve;
      uniform mat3 uRearBasis;
      uniform vec2 uHalfView;
      varying vec3 vLocal;
      varying vec2 vUv;
      varying float vEdge;

      // Project the reflected ray once. A WebGL render target already has
      // the correct vertical origin and the camera basis supplies handedness.
      vec2 rearUV(vec3 ray){
        vec3 p=uRearBasis*ray;
        return clamp(.5+.5*p.xy/(max(-p.z,.001)*uHalfView),.002,.998);
      }
      void main(){
        vec3 offset=vLocal-uCenter;
        vec3 tangent=uOut*dot(offset,uOut)+uUp*dot(offset,uUp);
        vec3 n=normalize(uNormal+uCurve*tangent);
        vec3 ray=normalize(vLocal-uEye);
        float incidence=clamp(-dot(ray,n),0.,1.);
        vec3 front=texture2D(uRear,rearUV(reflect(ray,n))).rgb;

        // 1.9 mm glass. Front-surface reflection and the slightly displaced
        // silver backing are both views of the same moving road.
        const float eta=1./1.52;
        vec3 inside=refract(ray,n,eta);
        float path=1./max(.7,-dot(inside,n));
        vec3 slip=.0019*path*(inside-n*dot(inside,n));
        vec3 silverNormal=normalize(n+uCurve*slip);
        vec3 back=texture2D(uRear,rearUV(reflect(ray,silverNormal))).rgb;
        float fresnel=.04258+.95742*pow(1.-incidence,5.);
        vec3 transmittance=exp(-path*vec3(.163,.084,.054));
        vec3 light=front*fresnel+back*(.947*(1.-fresnel)*(1.-fresnel))*transmittance;

        // A ground bevel and the narrow shadow cast by the seal. Convert
        // the radial derivative to pixels to avoid a blinking subpixel rim.
        vec2 q=abs(vUv*2.-1.);
        float radius=vEdge>=0.?vEdge:pow(dot(q*q,q*q),.25);
        vec2 gradient=vec2(dFdx(radius),dFdy(radius));
        float rate=max(length(gradient),.0001);
        float edge=(1.-radius)/rate;
        float width=clamp(.022/rate,.8,2.7);
        float lip=1.-smoothstep(0.,width*1.75,edge);
        float bevel=1.-smoothstep(.1,width,abs(edge-width*.78));
        float sky=.5+.5*dot(gradient/rate,vec2(-.45,.89));
        light*=mix(vec3(1.),vec3(.40,.58,.64),lip);
        light+=bevel*(.016+.134*sky*sky)*vec3(.66,.91,1.);
        // atmosphere.js applies the filmic shoulder and display transfer.
        gl_FragColor=vec4(light,1.);
      }`
  });
  // Optional radial interpolation for a hand-shaped lens with a curved rim.
  glass.defaultAttributeValues.mirrorEdge=[-1];
  return glass;
}
