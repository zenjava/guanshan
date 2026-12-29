import * as T from 'three';

// Wind, snowfall and passage through the lift cloud are shared with the
// snow particles. Air near the observer has a finite path length. Beyond
// the local snow shower the high summits still see clear alpine air.
export const mountainAir=`
uniform vec4 uAlpine;
uniform vec2 uSkyDrift;
uniform sampler2D rockNoise;
vec3 aerialPerspective(vec3 p, vec3 radiance){
  vec3 offset=p-cameraPosition;
  float distanceM=length(offset);
  float snowfall=uAlpine.x,storm=uAlpine.y,front=uAlpine.z;
  float altitude=smoothstep(340.,1940.,p.y);
  vec2 blowing=(p.xz-uSkyDrift*1.37)/256.;
  vec3 bank=texture2D(rockNoise,blowing*.00109+vec2(.7,.2)).rgb;
  float wisp=texture2D(rockNoise,blowing*.00412+.0012*bank.xy).b;
  float level=520.+420.*snowfall+175.*storm+490.*(bank.b-.49)+216.*(wisp-.5);
  float valley=1.-smoothstep(level-335.,level+674.,p.y+.055*(p.y-cameraPosition.y));
  float local=1.-exp(-distanceM*.00119);
  float haze=distanceM*(.000051+.000027*snowfall+.000059*storm)*(.97-.226*altitude);
  haze+=local*(.049+.073*front*snowfall+.13*snowfall+.49*storm);
  haze+=smoothstep(270.,2800.,distanceM)*valley*
    (.31+.42*snowfall+.76*storm)*(.53+.55*bank.r+.34*wisp);
  haze+=smoothstep(1250.,8500.,distanceM)*(.12+.19*snowfall);
  haze+=smoothstep(80.,740.,distanceM)*(.74*uAlpine.w+storm*(.48+.64*front));
  float t=exp(-haze);
  vec3 highSky=mix(vec3(.252,.432,.695),vec3(.391,.503,.657),snowfall);
  vec3 lowSky=mix(vec3(.535,.705,.831),vec3(.53,.615,.721),snowfall);
  vec3 air=mix(highSky,lowSky,.22+.39*valley+.28*(1.-altitude));
  air=mix(air,vec3(.37,.49,.612),.76*storm+.14*uAlpine.w);
  return mix(air,radiance,t);
}`;

export function mountainMaterial({massif,env,tiles},noise){
  return new T.ShaderMaterial({
    name:'霁雪岭 · 岩脊与冰川',
    uniforms:{
      rockNoise:{value:noise},uAlpine:{value:env.mountainAir},uSkyDrift:{value:env.drift},
      uHorizon:{value:massif.field},uArea:{value:massif.rect},uSunDir:{value:env.sun},
      uStone:{value:tiles.rock},uNormal:{value:tiles['rock-n']}
    },
    vertexShader:`
      attribute vec4 spine;
      varying vec3 vPeak;
      varying vec4 vSpine;
      void main(){
        vPeak=position;
        vSpine=spine;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D uHorizon,uStone,uNormal;
      uniform vec4 uArea;
      uniform vec3 uSunDir;
      varying vec3 vPeak;
      varying vec4 vSpine;
      ${mountainAir}
      // Strike and dip follow the rock across slope breaks. The two faces
      // of a buttress have different projections but share bedding height.
      vec3 alpineTexture(sampler2D tex,vec3 p,vec3 w){
        return texture2D(tex,p.zy).rgb*w.x + texture2D(tex,p.xz).rgb*w.y
             + texture2D(tex,p.xy).rgb*w.z;
      }
      void main(){
        vec3 p=vPeak;
        vec3 n=normalize(vSpine.xyz);
        float dist=length(p-cameraPosition);
        vec3 base=texture2D(uHorizon,(p.xz-uArea.xy)*uArea.zw).rgb;
        // R slope, G sunlight after terrain occlusion, B sky visibility
        // and signed ridge/valley confinement, all measured on the 10 m grid.
        float incline=clamp(mix(base.r,n.y,.29),0.,1.);
        float lip=clamp(.58*vSpine.w+.82*(base.b-.664),-.51,.55);
        float shelter=smoothstep(.08,.86,base.b);
        float cap=smoothstep(380.,2090.,p.y);
        vec3 w=n*n;
        w=w*w;w/=dot(w,vec3(1.));
        vec3 folds=alpineTexture(rockNoise,p/25700.,w)-.5;
        vec3 rib=p+vec3(82.,19.,73.)*folds;
        rib.y+=.216*p.x-.139*p.z;
        vec3 slate=alpineTexture(rockNoise,rib*vec3(.00019,.000307,.000186),w)-.5;
        vec3 stria=alpineTexture(rockNoise,(rib+slate*9.)*vec3(.00081,.000265,.00073),w)-.5;
        vec3 seam=vec3(.79*p.x-.22*p.z,p.y,p.z+.28*p.x);
        seam.y+=.23*p.x-.16*p.z+12.*slate.y+36.*folds.z;
        vec3 beds=alpineTexture(rockNoise,seam*vec3(.00032,.00117,.00035),w)-.5;
        vec3 quarry=seam+vec3(26.,6.,31.)*slate;
        vec3 rockTex=alpineTexture(uStone,quarry*vec3(.0048,.0091,.0056),w);
        vec3 fault=alpineTexture(uNormal,quarry*vec3(.0071,.0105,.0067),w)-.5;
        float seamShade=abs(beds.y)+.36*abs(stria.y);
        float fracture=.39*folds.r+.25*slate.r+.21*stria.r+.17*beds.r;
        // Persistent ice in the troughs; scoured projecting spurs, snow
        // streaks running down gullies and bright, narrow horizontal shelves.
        float scoured=.182*lip+.055*n.x-.042*n.z;
        float pockets=.41*slate.b+.209*stria.g+.22*beds.g+.28*folds.g;
        float cliff=incline+.11*cap-scoured+pockets-.071*seamShade;
        float footprint=clamp(fwidth(cliff)*.29,0.,.115);
        float ice=smoothstep(.69-footprint,.825+footprint,cliff);
        float cornice=smoothstep(.05,.44,lip)*smoothstep(.66,.936,incline);
        ice=max(ice,.95*cornice);
        float shelf=smoothstep(.215,.419,beds.z+.24*slate.g)*smoothstep(.24,.77,incline);
        ice=max(ice,.86*shelf);
        float overcast=uAlpine.x,squall=uAlpine.y;
        vec2 cloudPt=(p.xz-p.y*uSunDir.xz/uSunDir.y-uSkyDrift)/256.;
        float cloud=texture2D(rockNoise,cloudPt*.00142).g+.34*texture2D(rockNoise,cloudPt*.00364).b;
        float sunlit=mix(1.,.69,smoothstep(.61,1.13,cloud))*(1.-.35*overcast-.42*squall);
        float scatter=.56+.44*shelter;
        float diffuse=max(0.,base.g*(1.+.29*stria.y+.32*fracture));
        float lambert=max(0.,dot(n,uSunDir));
        float glint=dot(fault.xy,uSunDir.xy)*.73+.28*beds.z+.34*slate.x;
        float cragLight=max(0.,diffuse*(1.+1.69*glint)+.18*lambert*max(0.,beds.r));
        vec3 sun=vec3(1.,.926,.817)*sunlit;
        vec3 sky=mix(vec3(.193,.317,.524),vec3(.291,.384,.506),overcast);
        sky*=scatter*(.61+.39*incline);
        float warm=smoothstep(-.32,.41,.44*folds.g+.43*slate.b+.34*beds.g);
        vec3 granite=mix(vec3(.124,.164,.205),vec3(.234,.194,.149),warm);
        granite*=clamp(.63+2.36*rockTex.g+1.28*fracture+.33*beds.z-.46*seamShade,.36,1.72);
        vec3 rock=granite*(sky*.94+sun*cragLight+vec3(.047,.055,.064));
        // Striations break up the ice, but have lower contrast and a
        // different grain compared with exposed granite.
        float drift=.139*folds.r+.091*slate.g+.082*beds.b+.068*stria.b;
        vec3 snow=(sky+sun*diffuse*1.034+.053*scatter)*(1.+drift);
        snow*=mix(vec3(.744,.902,1.01),vec3(1.,1.,1.),smoothstep(-.474,.028,lip));
        vec3 color=mix(rock,snow,ice);
        color+=max(0.,lip)*vec3(.103,.129,.149)*(.41+.59*ice);
        color=aerialPerspective(p,color);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
