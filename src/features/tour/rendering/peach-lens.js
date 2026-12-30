import * as T from 'three';

// Close-focus photography only. Accumulate radiance behind the focal plane
// separately, so a blossom never bleeds a pink fringe into the background.
// The scene colour, geometry and mouse picking keep their full resolution.
export function peachLens(source,lens){
  const plate=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
  plate.texture.colorSpace=T.LinearSRGBColorSpace;
  const focus={value:.16},mixStrength={value:1},crystal={value:0};
  const blur=new T.ShaderMaterial({
    uniforms:{...source.uniforms,focus},vertexShader:source.vertexShader,
    fragmentShader:`varying vec2 tc;
      uniform sampler2D pic,depth;
      uniform mat4 inv;
      uniform float focus;
      uniform vec2 px;
      void main(){
        // Golden-angle disc at quarter resolution, in linear scene light.
        vec2 r=vec2(px.x/px.y,1.)*.023;
        vec2 d=vec2(.862,.507);
        vec4 sum=vec4(0.);
        for(int i=0;i<48;i++){
          d=mat2(-.73737,.67549,-.67549,-.73737)*d;
          float f=(float(i)+.5)/48.;
          vec2 uv=tc+d*r*sqrt(f);
          vec4 p=inv*vec4(uv*2.-1.,texture2D(depth,uv).x*2.-1.,1.);
          float w=smoothstep(focus*1.17,focus*1.53,-p.z/p.w);
          sum+=vec4(texture2D(pic,uv).rgb,1.)*(w*(1.-.36*f));
        }
        gl_FragColor=sum;
      }`,depthTest:false,depthWrite:false
  });
  const pass=new T.Scene();pass.add(new T.Mesh(new T.PlaneGeometry(2,2),blur));
  const macro=new T.ShaderMaterial({
    uniforms:{...source.uniforms,focus,mixStrength,crystal,backgroundPlate:{value:plate.texture}},
    vertexShader:source.vertexShader,
    fragmentShader:`uniform float focus,mixStrength,crystal;uniform sampler2D backgroundPlate;
    `+source.fragmentShader
    .replace('float o=0.;','float o=0.;vec3 iceNormal=vec3(0.,0.,1.);')
    .replace('// stair-light','if(crystal>0.&&dot(n,n)>.5)iceNormal=n;')
    .replace('// stair-glow',`
      float blur=smoothstep(.115,.59,1.-focus/max(.001,-p.z))*mixStrength;
      if(crystal>0.&&blur<=.01){
        // Reuse the defocused light behind the ice. With the crystal masked
        // out of the plate there is no second full draw of the mountain.
        vec3 ray=normalize(p);
        float incidence=abs(dot(ray,iceNormal));
        vec3 transmitted=refract(ray,faceforward(iceNormal,ray,iceNormal),1./1.31);
        vec2 bend=(transmitted-ray).xy*vec2(px.x/px.y,1.)*.061;
        vec4 glass=texture2D(backgroundPlate,tc+bend);
        float ratio=(.12+.29*incidence)*smoothstep(.01,1.,glass.a);
        orig=mix(orig,glass.rgb/max(.01,glass.a),ratio);
        orig+=vec3(.28,.36,.41)*pow(1.-min(incidence,1.),2.);
        o*=.28;
      }
      if(blur>0.){
        vec2 t=px*3.8;
        vec4 sum=texture2D(backgroundPlate,tc+vec2(t.x,t.y))
          +texture2D(backgroundPlate,tc+vec2(-t.x,t.y))
          +texture2D(backgroundPlate,tc+vec2(t.x,-t.y))
          +texture2D(backgroundPlate,tc-vec2(t.x,t.y));
        // Keep silhouettes intact if a very narrow gap contains no background.
        float amount=blur*smoothstep(.05,1.1,sum.a);
        orig=mix(orig,sum.rgb/max(sum.a,.01),amount);
        o*=1.-amount;
      }
    `)
  });
  return function focusFlower(renderer,distance,width,height,ice=false){
    crystal.value=ice?1:0;
    plate.setSize(Math.ceil(width*.25),Math.ceil(height*.25));
    focus.value=distance;
    mixStrength.value=ice?1:1-T.MathUtils.smoothstep(distance,.28,1.3);
    renderer.setRenderTarget(plate);
    renderer.render(pass,lens);
    return macro;
  };
}
