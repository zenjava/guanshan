import * as T from 'three';
import {lake,TAU,segments,shore,mouth,inlet,dock,pier} from '../domain/watershed.js';
import {tiles} from '../../graphics/surfaces.js';
import {air} from '../../weather/application/weather.js';
import {attachSpray,hydroUniforms,sampleGLSL} from '../application/basin.js';
import {mirrorUniforms} from './gpu.js';
import {mixingGLSL} from '../domain/jet.js';
import {cloudPatternGLSL} from '../../weather/rendering/climate-cloud.js';
import {wetOptics} from './optics.js';

const centre=new T.Vector2(lake.x,lake.z),radii=new T.Vector2(lake.rx,lake.rz);
const river=new T.Vector2(mouth.x,mouth.z);
const course=new T.Vector2(inlet.x,inlet.z).sub(river).normalize();
const deck=new T.Vector2(pier.x,pier.z);
const axis=deck.clone().sub(new T.Vector2(dock.x,dock.z)).normalize();

// A polar mesh with an exactly fixed boundary. Redistribute its *interior*
// samples toward the observer so the wake actually deforms the silhouette.
// The shore definition matches watershed.edge, including the inlet notch.
const surface=`
  varying vec3 P;
  varying float shore;
  uniform vec2 centre,radii,river;
  ${sampleGLSL}
  float edge(float a){
    return 1.+.063*cos(3.*a+.17)+.051*sin(5.*a-1.3)+.033*cos(8.*a+.4)
      +.012*sin(13.*a-.35)+.009*cos(17.*a);
  }
  void main(){
    vec2 delta=(cameraPosition.xz-centre)/radii;
    float nearAngle=atan(delta.y,delta.x+.000001);
    float centreR=clamp(length(delta)/edge(nearAngle),.001,.995);
    float concentrate=(1.-smoothstep(.99,1.68,length(delta)))*(1.-smoothstep(12.,99.,abs(cameraPosition.y-position.y)));
    float a=uv.y-.939*sin(uv.y-nearAngle)*concentrate*smoothstep(.03,.52,centreR)*(1.-smoothstep(.53,1.,uv.x)*.048);
    float d=uv.x-centreR;
    float q=d/(d>0.?1.-centreR:centreR);
    float r=uv.x-.913*d*(1.-q*q)*concentrate;
    P=position;
    P.xz=centre+vec2(cos(a),sin(a))*radii*edge(a)*r;
    float bank=(1.-r)*139.;
    float entry=1.-smoothstep(3.,12.,distance(P.xz,river));
    shore=bank+entry*6.3;
    // The projected mesh cannot resolve centimetre displacement at
    // grazing angles far from the camera. Transfer it to normal shading.
    float relief=1.-smoothstep(24.,117.,distance(P,cameraPosition));
    P.y+=waveField(P.xz,bank).x*relief;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`;

const water=`
  varying vec3 P;
  varying float shore;
  uniform vec2 river,course,deck,axis;
  uniform sampler2D normals,shoreView,cloudMap;
  uniform vec2 uSkyOffset;
  ${cloudPatternGLSL}
  uniform mat4 shoreVP;
  uniform float shoreReady,flowTime,riverClock,riverSpeed;
  ${mixingGLSL}
  uniform vec2 flowWind,flowDrift;
  uniform float uWind,uRain,uCloud,uSunPower,uNight,uFlash,uMoonPower,uTwilight;
  uniform vec3 uLight,uMoonDir,uNightZenith;
  ${sampleGLSL}
  ${wetOptics}
  vec2 detail(vec2 p){return texture2D(normals,p).xy-.5;}
  vec3 reflectedLight(vec3 eye,vec3 ray,float range,float rough){
    // At high altitude and outside the reflection camera, project the
    // weather system's cloud field at its own advection coordinates.
    vec3 sky=mix(vec3(.58,.77,.88),vec3(.12,.34,.55),smoothstep(.04,.91,ray.y));
    if(shoreReady<.5){
      vec2 point=P.xz+ray.xz*(165.-P.y)/max(.08,ray.y);
      float density=cloudDensityAt((point-uSkyOffset)*.00156,.93);
      float limit=.536-.142*uCloud-.101*uRain;
      float vapor=smoothstep(limit-.062,limit+.103,density);
      sky=mix(sky,vec3(.92,.934,.941),vapor*.88);
    }
    sky=mix(sky,vec3(.47,.58,.63),uCloud*.91);
    sky*=mix(1.,.27,uTwilight);
    sky=mix(sky,uNightZenith,uNight);
    if(shoreReady<.5)return sky;
    vec3 flatRay=vec3(-eye.x,eye.y,-eye.z);
    // Below-horizon rays are blocked by nearer facets. Do not gather the
    // sky from behind the opposite bank as a bright horizontal stripe.
    ray.y=max(ray.y,min(eye.y,.043));
    vec3 look=vec3(P.x,${lake.y},P.z)+(ray-flatRay)*range*.82;
    vec4 clip=shoreVP*vec4(look,1.);
    vec2 tc=clip.xy/max(.0001,clip.w)*.5+.5;
    vec2 border=min(tc,1.-tc);
    float coverage=smoothstep(0.,.078,min(border.x,border.y));
    // Explicit mip footprint: per-fragment reflected slopes can fluctuate
    // much faster than the shape of the hills. Do not alias these into bars.
    vec3 reflected=textureLod(shoreView,clamp(tc,vec2(.001),vec2(.999)),rough).rgb;
    return mix(sky,reflected,coverage);
  }
  void main(){
    vec2 p=P.xz;
    vec3 sight=cameraPosition-P;
    float range=max(.001,length(sight));
    vec3 eye=sight/range;
    float footprint=max(length(dFdx(p)),length(dFdy(p)));
    float farRipples=1.-smoothstep(.055,.86,footprint);
    float speed=length(flowWind);
    vec2 rel=p-river;
    float along=dot(rel,course);
    float crossFlow=dot(rel,vec2(-course.y,course.x));
    vec4 mixField=mixingLayer(along,crossFlow,riverClock);
    float jet=mixField.z*mixField.w;
    float bank=shore-6.3*(1.-smoothstep(3.,12.,length(rel)));
    vec4 waves=waveField(p,max(0.,bank));
    // A spreading, decelerating stream jet, separate from wind-driven drift.
    vec2 stream=mixField.xy;
    vec2 current=detail(stream*vec2(.23,.48));
    vec2 plumeNoise=texture2D(cloudMap,stream*vec2(.049,.196)+current*.051).rg-.5;
    float plume=jet*(.97+1.44*plumeNoise.y);
    float vortices=.5+.5*sin(1.565*stream.x+4.3*stream.y+plumeNoise.x*9.);
    float wakeShape=smoothstep(.01,.31,jet)*mixField.w;
    float aeration=exp(-max(0.,along)*.096)*wakeShape;
    mat2 turn=mat2(.6157,.788,-.788,.6157);
    vec2 a=detail((p-flowDrift)*.411);
    vec2 b=detail(turn*(p-1.71*flowDrift)*1.173+.07*a);
    vec2 small=(.068*a+.042*transpose(turn)*b)*min(1.4,speed*.23+.34*uRain);
    vec2 impact=rainfall(p,flowTime,uRain);
    // Broad, wind-stretched roughness patches remain resolvable when
    // individual facets have dropped below the pixel footprint.
    vec2 fetch=flowWind/max(.45,speed);
    mat2 windAxis=mat2(fetch,vec2(-fetch.y,fetch.x));
    // Sample a short line in the wind direction. A change of wind tilts
    // the filter at each location without spinning the whole lake.
    vec2 windUV=(p-flowDrift*2.)*.0098;
    vec2 reach=fetch*.028;
    vec3 textureWind=texture2D(cloudMap,windUV).rgb*.5
      +.25*(texture2D(cloudMap,windUV+reach).rgb+texture2D(cloudMap,windUV-reach).rgb)-.5;
    float roughPatch=clamp(1.+.46*textureWind.r,.74,1.3);
    vec2 slopes=waves.yz*(.77+.23*farRipples)*roughPatch+small*farRipples+impact;
    slopes+=windAxis*textureWind.gb*(.105*min(1.5,speed*.4))*(1.-farRipples);
    slopes+=mat2(course,vec2(-course.y,course.x))*(jet*.42*current
        +vec2(1.,-.22)*aeration*(.033+.059*vortices)*sin(stream.x*6.1+2.93*stream.y));
    vec3 n=normalize(vec3(-slopes.x,1.,-slopes.y));
    vec3 ray=reflect(-eye,n);
    // At grazing angles average the subpixel back-facing facets towards
    // the mean surface normal instead of switching the reflection off.
    float horizon=smoothstep(.13,1.7,footprint)*(1.-smoothstep(.026,.16,eye.y));
    float cosine=clamp(mix(dot(eye,n),max(.042,eye.y),horizon),.001,1.);
    float fresnel=fresnelWater(cosine);
    float rough=clamp(.24+.31*log2(1.+footprint*14.)+.082*speed+.42*uRain,0.,2.05);
    vec3 reflected=reflectedLight(eye,ray,range,rough);
    // Beer-Lambert path down to the littoral shelf and back through water.
    float d=max(0.,shore/139.);
    vec3 bottomTexture=texture2D(cloudMap,p*.006+vec2(.381,.643)).rga-.5;
    float depth=32.*d+310.*pow(max(0.,d-.08),2.);
    depth*=1.+.41*bottomTexture.x+.185*bottomTexture.z;
    float path=depth*(1.+inversesqrt(.4375+.5625*cosine*cosine));
    vec3 transmit=exp(-vec3(.95,.43,.29)*min(42.,path));
    vec3 stones=vec3(.191,.257,.14)*(1.+.32*a.x+.2*b.y+.46*bottomTexture.y);
    vec3 tint=mix(vec3(.028,.159,.132),vec3(.008,.064,.073),smoothstep(.51,9.5,depth));
    tint*=1.+.18*bottomTexture.x+.19*textureWind.x;
    tint=mix(tint,vec3(.053,.216,.173),min(.88,1.24*plume));
    vec2 pier=p-deck;
    vec2 local=vec2(dot(pier,axis),dot(pier,vec2(-axis.y,axis.x)));
    float shade=1.-smoothstep(-.64,.94,max(abs(local.x+.33)-1.65,abs(local.y)-4.14));
    shade=max(shade,(1.-smoothstep(1.,2.14,abs(local.y)))*(1.-smoothstep(-2.,0.,local.x)));
    vec3 bed=mix(tint,stones,transmit);
    bed*=mix(1.,.53,shade)*(1.-.34*uCloud)*mix(1.,.27,uTwilight*(1.-uNight))*mix(1.,.092+.043*uMoonPower,uNight);
    // Approximate unresolved facets with a broader, energy-limited solar lobe.
    float sharpness=mix(740.,164.,min(1.,rough*.29));
    float glint=pow(clamp(dot(ray,uLight),0.,1.),sharpness)*uSunPower*(1.-.93*uCloud);
    float moon=pow(max(0.,dot(ray,uMoonDir)),380.)*uMoonPower;
    float masking=cosine/(cosine+.024+.016*min(1.,speed*.25));
    masking=mix(masking,.62,horizon);
    vec3 color=mix(bed,reflected,fresnel*masking);
    color+=vec3(1.,.91,.71)*glint*masking*(2.2+.002*sharpness)*(.22+.78*fresnel);
    color+=vec3(.47,.68,.91)*moon*.84;
    color+=uNight*vec3(.0021,.0064,.011)*(.43+.41*fresnel+.12*roughPatch)*(.81+.26*uMoonPower);
    float breakup=clamp(.7+1.41*b.x+1.16*a.y,.07,1.);
    float tongues=smoothstep(.086,.542,1.62*plumeNoise.y+1.71*current.x+.78*current.y+.27*vortices);
    float white=waves.w*breakup+aeration*(.093+.73*tongues)*(.79+.21*riverSpeed);
    float wash=(1.-smoothstep(.25,1.84,shore))*min(.55,speed*.048);
    white+=wash*breakup*smoothstep(.08,.41,.8*a.y+b.x);
    white+=.23*length(impact);
    color=mix(color,vec3(.63,.775,.734)*mix(1.,.062,uNight),clamp(white,0.,.83));
    // The same broad cloud shadow extends across deep water and shelf.
    if(range>35.){
      vec2 sunPoint=p+uLight.xz*(165.-P.y)/max(.065,uLight.y);
      float density=cloudDensityAt((sunPoint-uSkyOffset)*.00156,1.);
      float edge=.536-.142*uCloud-.101*uRain;
      float shadeCloud=smoothstep(edge-.067,edge+.095,density);
      color*=1.-shadeCloud*smoothstep(35.,126.,range)*(.141+.26*uCloud)*(1.-uNight);
    }
    color+=vec3(.52,.65,.77)*uFlash*.53;
    gl_FragColor=vec4(color,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
export function pool(scene){
  const vertices=[],coords=[],index=[],count=segments,rows=96;
  for(let i=0;i<=rows;i++){
    const r=i/rows;
    for(let j=0;j<count;j++){
      const angle=j*TAU/count,{x,z}=shore(angle,r);
      vertices.push(x,lake.y,z);coords.push(r,angle);
      if(i){
        const a=i*count+j,b=i*count+(j+1)%count;
        if(i>1)index.push(a-count,b-count,b);
        index.push(a-count,b,a);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(coords,2));g.setIndex(index);
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...air,...hydroUniforms,...mirrorUniforms,normals:{value:tiles['valley-river-n']},
      centre:{value:centre},radii:{value:radii},river:{value:river},course:{value:course},deck:{value:deck},axis:{value:axis}},
    vertexShader:surface,fragmentShader:water,
  });
  const sheet=new T.Mesh(g,m);
  sheet.name='青潭 · 一百亩水面';scene.add(sheet);
  scene.userData.lakeSurface=sheet;
  attachSpray(sheet,air);
}
