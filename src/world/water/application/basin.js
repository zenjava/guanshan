import * as T from 'three';
import {inletFoam} from '../rendering/tracers.js';
import {sprayPool} from '../rendering/splash.js';
import {inflowAt} from '../domain/jet.js';
import {sprayRate} from '../domain/channel.js';
import {lake,lakeDepth,lakeRadius,pier,dock} from '../domain/watershed.js';
import {BANDS, waveBand} from '../domain/mechanics.js';
import {DX,WAKE_SIDE,disturbance} from '../domain/disturbance.js';

const {abs,sin,cos,hypot,min,max,exp}=Math;
const bands=BANDS.map((b,i)=>waveBand(b,1907+i*89));
let grid,texture,lastRevision=-1,tracked=null,ready=false,anchorTime=0;
const offset = new T.Vector2(), airDrift = new T.Vector2();
const phase = {value:0};
const origin = new T.Vector2(-1000,-1000);
export const hydroUniforms={
  cloudMap:{value:null},riverClock:{value:0},riverSpeed:{value:1},sprayClock:{value:0},
  flowTime:phase,flowDrift:{value:offset},flowWind:{value:airDrift},
  waveLong:{value:null},waveChop:{value:null},
  wakePack:{value:null},wakeCorner:{value:origin},wakeOn:{value:0},
  waveReady:{value:0},
};
export {bands};

// Reuse exactly the same pile positions as the timber jetty.
const length=hypot(pier.x-dock.x,pier.z-dock.z);
const ax=(pier.x-dock.x)/length,az=(pier.z-dock.z)/length;
function piling(x,z){
  const u=(x-dock.x)*ax+(z-dock.z)*az;
  if(u< -1.2||u>length+1.57)return false;
  const nearest=-1+2.9*Math.round((u+1)/2.9);
  if(nearest>=length+1.35)return false;
  const v=abs((z-dock.z)*ax-(x-dock.x)*az);
  return (u-nearest)**2+(v-(nearest>length-2?4:1.23))**2<.145**2;
}
function near(x,z){
  if(!grid){
    grid=disturbance(lakeDepth,piling);
    texture=new T.DataTexture(grid.packed,WAKE_SIDE,WAKE_SIDE,T.RGBAFormat);
    texture.minFilter=texture.magFilter=T.LinearFilter;
    hydroUniforms.wakePack.value=texture;
  }
  grid.focus(x,z);
  return grid;
}
function sync(){
  if(!grid)return;
  hydroUniforms.wakeOn.value=grid.active?1:0;
  origin.set(grid.x,grid.z);
  if(lastRevision!==grid.revision){
    lastRevision=grid.revision;
    texture.needsUpdate=true;
  }
}

// Surface wind drift and the expanding jet from the creek. The advected
// foam, suspended droplets, float and bathers all sample this field.
const current={};
export function currentAt(x,z,depth,out){
  const wind=.022*exp(-.76*max(0,depth));
  inflowAt(x,z,depth,hydroUniforms.riverClock.value,hydroUniforms.riverSpeed.value,out);
  out.x+=airDrift.x*wind;out.z+=airDrift.y*wind;
  return out;
}
function transport(x,z,dt){
  if(!grid?.active)return;
  currentAt(x,z,0,current);
  grid.drift(current.x*dt,current.z*dt);
}
let spray,foam;
export function attachSpray(sheet,air){
  const sample={};
  foam=inletFoam(sheet,{...air,...hydroUniforms},sampleGLSL);
  spray=sprayPool(sheet,air,(x,z)=>lake.y+waveAt(x,z,sample).y,rainImpact);
}
export function waterImpact(x,z,radius,height,froth=0) {
  if(lakeDepth(x,z)<.01)return;
  anchorTime=phase.value+3;
  near(x,z).impulse(x,z,radius,height,froth);
  spray?.launch(x,z,radius,abs(height));
}
export function rainImpact(x,z,size) {
  // Only drive high-amplitude individual drops in a visible local patch.
  if(!grid||x<grid.x||z<grid.z||x>=grid.x+WAKE_SIDE*DX||z>=grid.z+WAKE_SIDE*DX)return;
  grid.impulse(x,z,.29,-.0021*size);
}
export function releaseBody(){tracked=null}
export function trackBody(p,heading,vel,depth,mode,stroke,dt){
  const sub=mode==='submarine',dragon=mode==='dragon-dive',machine=sub||dragon;
  if(depth>3.4||!mode){tracked=null;return}
  const contact=exp(-max(0,depth-.12)*(machine?1.24:3.1));
  const jump=!tracked||hypot(tracked.x-p.x,tracked.z-p.z)>6;
  transport(p.x,p.z,dt);
  const wake=near(p.x,p.z);
  if(jump){
    tracked={x:p.x,z:p.z,depth,stroke};
    if(depth<.33){
      wake.impulse(p.x,p.z,machine?1.7:.79,-.064,.44);
      spray?.launch(p.x,p.z,machine?1.7:.79,.061);
    }
  }
  const speed=hypot(vel.x,vel.z);
  const fx=speed>.01?vel.x/speed:sin(heading),fz=speed>.01?vel.z/speed:cos(heading);
  const size=dragon?1.45:sub?1.1:.43;
  const forcing=min(1,speed/(machine?7:2.4))*contact;
  if((tracked.depth>.36)!==(depth>.36)){
    wake.impulse(p.x,p.z,size*1.5,Math.sign(tracked.depth-depth)*.061,.54);
    spray?.launch(p.x,p.z,size*1.64,.067);
  }
  // Propagate in world coordinates, distributing pressure along the swept path
  // even when a fast vehicle covers multiple cells during a display frame.
  wake.tick(dt,(fraction,h,impulse)=>{
    const x=tracked.x+(p.x-tracked.x)*fraction,z=tracked.z+(p.z-tracked.z)*fraction;
    if(forcing<.012)return;
    const count=max(1,Math.ceil(speed*h/(size*.54)));
    const amplitude=min(.053,.024*speed*h/size*13)*forcing/count;
    for(let j=0;j<count;j++){
      const back=(count-j-1)*h*speed/count;
      const u=x-fx*back,v=z-fz*back;
      impulse(u+fx*size*.85,v+fz*size*.85,size*1.27,amplitude*.52);
      impulse(u-fx*size*.72,v-fz*size*.72,size*1.57,-amplitude*.74,forcing*.155/count);
    }
  });
  // Alternate left and right splashes on the same half-cycles as the arms.
  if(!machine&&Math.floor(stroke/Math.PI)!==Math.floor(tracked.stroke/Math.PI)){
    const side=cos(stroke)>.0?1:-1;
    const x=p.x+fz*side*.47,z=p.z-fx*side*.47,strength=(.014+.024*forcing)*contact;
    wake.impulse(x,z,.5,-strength,.36*contact);
    spray?.launch(x,z,.43,strength,vel.x,vel.z);
  }
  Object.assign(tracked,{x:p.x,z:p.z,depth,stroke});
  sync();
}
export function advanceWater(dt,air,camera,body=false){
  dt=min(.166,max(0,dt));
  const v=air.uVelocity.value;
  phase.value+=dt;
  // A retarded catchment response. Relative speed, depth and discharge
  // scale as Q^.4, Q^.6 and Q in the wide-channel approximation.
  const speed=hydroUniforms.riverSpeed;
  const target=(1+.82*air.uRain.value+.16*air.uWet.value)**.4;
  speed.value+=(target-speed.value)*(1-exp(-dt/(target>speed.value?12:38)));
  hydroUniforms.riverClock.value+=speed.value*dt;
  hydroUniforms.sprayClock.value+=sprayRate(speed.value)*dt;
  // Integrate velocity, never multiply the latest wind vector by absolute time.
  // This avoids a discontinuity after each gust or change of direction.
  airDrift.lerp(v,ready?1-exp(-dt*1.32):1);
  offset.addScaledVector(airDrift,dt*.022);
  for(const band of bands)band.advance(dt,airDrift.x,airDrift.y);
  ready=true;
  foam?.(dt,camera,hydroUniforms.riverClock.value,speed.value,airDrift);
  spray?.step(dt,airDrift);
  if(!body){
    const p=camera?.position;
    if(p&&phase.value>=anchorTime&&air.uRain.value>.04&&p.y-lake.y<15&&lakeRadius(p.x,p.z)<1.03)near(p.x,p.z);
    if(grid?.active){
      transport(grid.x+WAKE_SIDE*.5*DX,grid.z+WAKE_SIDE*.5*DX,dt);
      grid.tick(dt);
    }
    sync();
  }
}
const rotated={};
export function waveAt(x,z,out){
  out.y=out.dx=out.dz=0;
  for(const b of bands){
    const s=b===bands[0]?.422618:-.422618,c=.906308;
    b.sample(x,z,out);
    rotated.y=rotated.dx=rotated.dz=0;
    b.sample(x*c-z*s+5.37,z*c+x*s-1.81,rotated);
    out.y+=.623*rotated.y;
    out.dx+=.623*(c*rotated.dx+s*rotated.dz);
    out.dz+=.623*(c*rotated.dz-s*rotated.dx);
  }
  const bank=(1-lakeRadius(x,z))*139;
  const s=.849*T.MathUtils.smoothstep(bank,0,4.8);
  out.y*=s;out.dx*=s;out.dz*=s;
  return grid?grid.sample(x,z,out):out;
}

// Shared sampling for floating geometry, surface optics and the underwater view.
export const sampleGLSL=`
 uniform highp sampler2D waveLong,waveChop,wakePack;
 uniform vec2 wakeCorner;
 uniform float wakeOn,waveReady;
 vec4 localWater(vec2 p){
   vec2 uv=(p-wakeCorner)/${(DX*WAKE_SIDE).toFixed(5)};
   if(wakeOn<.5||any(lessThan(uv,vec2(.001)))||any(greaterThan(uv,vec2(.999))))return vec4(0.);
   vec4 readout=texture2D(wakePack,uv);
   return vec4(((readout.rgb*255.-128.)/127.)*vec3(.1666667,.5,.5),readout.a);
 }
 vec4 waveField(vec2 p,float bank){
   vec4 field=vec4(0.);
   if(waveReady>.5){
     vec4 longWave=texture2D(waveLong,p/${BANDS[0].span});
     vec4 chop=texture2D(waveChop,p/${BANDS[1].span});
     // A second orientation at the same wavenumbers keeps the dispersion
     // intact and prevents a repeating square pattern in long vistas.
     mat2 turn=mat2(.906308,.422618,-.422618,.906308);
     vec2 bias=vec2(5.37,-1.81);
     vec3 longB=texture2D(waveLong,(turn*p+bias)/${BANDS[0].span}).xyz;
     vec3 shortB=texture2D(waveChop,(transpose(turn)*p+bias)/${BANDS[1].span}).xyz;
     vec3 rotated=vec3(longB.x+shortB.x,transpose(turn)*longB.yz+turn*shortB.yz);
     field.xyz=(longWave.xyz+chop.xyz+.623*rotated)*(.849*smoothstep(0.,4.8,bank));
   }
   return field+localWater(p);
 }
`;

