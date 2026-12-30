import * as T from 'three';
import {randomStream} from '../domain/spring-blossom-plots.js';

// A single sRGB sheet shared by all of the near flowers. Three 384-pixel
// swatches carry the vascular fans. The shoot reuses the lower left quarter
// but the sepals, stamens and leaves keep their unprinted corner at UV (0,0).
let cached;
export function peachPetalMap(){
  if(cached)return cached;
  const size=384,canvas=document.createElement('canvas');
  canvas.width=canvas.height=2*size;
  const c=canvas.getContext('2d',{willReadFrequently:true}),r=randomStream(1510847);
  c.fillStyle='#fff';c.fillRect(0,0,canvas.width,canvas.height);
  const tones=[
    ['#a32d50','#df607a','#f69eaf','#ffcace','#ffe5de'],
    ['#b73959','#e66c84','#fbaeba','#ffd7d6','#fff0e9'],
    ['#921d46','#c63d65','#e87897','#f9a9bf','#ffd0d5']
  ];
  for(let j=0;j<3;j++){
    const left=j===1?0:size,top=j===0?size:0;
    c.save();c.translate(left,top+size);c.scale(size,-size);
    const wash=c.createLinearGradient(0,0,0,1);
    [.025,.175,.385,.704,.99].forEach((x,i)=>wash.addColorStop(x,tones[j][i]));
    c.fillStyle=wash;c.fillRect(0,0,1,1);
    c.beginPath();c.rect(0,0,1,1);c.clip();
    // Diffuse patches of pigment extend from the throat towards the rim.
    for(let i=0;i<36;i++){
      const x=r(.08,.92),y=r(.07,.95),w=r(.066,.27);
      const stain=c.createRadialGradient(x,y,0,x,y,w);
      stain.addColorStop(0,r()<.5?'rgba(232,86,125,.14)':'rgba(255,248,229,.19)');
      stain.addColorStop(1,'rgba(251,163,179,0)');
      c.fillStyle=stain;c.fillRect(x-w,y-w,w*2,w*2);
    }
    // Sparse, shorter lines between vascular strands. Keep this stream
    // independent of the cultivar colour and long-vein pattern.
    const cells=randomStream(50913+j*1787);
    for(let i=0;i<341;i++){
      const f=cells(.12,.97),s=cells(-.5,.5),h=cells(.018,.107);
      const x=.5+s*(1.25*f-.25*f*f),bend=s*h*(1.-.45*f);
      c.lineWidth=cells(.0008,.0036);
      c.strokeStyle=cells()<.55?'rgba(123,45,64,.102)':'rgba(255,246,221,.202)';
      c.beginPath();c.moveTo(x,f);
      c.quadraticCurveTo(x+.6*bend+cells(-.004,.004),f+.45*h,x+bend,f+h);c.stroke();
    }
    c.lineCap='round';
    // Primary veins separate at the claw. Secondary veins branch and
    // become faint before reaching the edge of the blade.
    for(let n=-9;n<=9;n++){
      const slope=n*.049+r(-.013,.013),length=r(.71,.99)-.12*Math.abs(slope);
      const root=.5+.055*slope,bend=r(-.038,.038);
      const xAt=t=>root+slope*(1.36*t-.36*t*t)+bend*Math.sin(Math.PI*t)
        +.0058*t*Math.sin(17*t+4*n)+.0028*t*Math.sin(33*t-7*n);
      const ink=c.createLinearGradient(0,0,0,1);
      ink.addColorStop(.04,'rgba(143,8,45,.37)');ink.addColorStop(.37,'rgba(166,33,70,.23)');
      ink.addColorStop(.85,'rgba(177,52,94,.055)');ink.addColorStop(1,'rgba(166,42,74,0)');
      c.beginPath();c.moveTo(xAt(.04),.04);
      for(let i=1;i<=28;i++){
        const t=.04+(length-.04)*i/28;
        c.lineTo(xAt(t),t);
      }
      c.lineWidth=r(.003,.009);c.strokeStyle='rgba(246,146,154,.17)';c.stroke();
      c.lineWidth=r(.0013,.0036);c.strokeStyle=ink;c.stroke();
      for(let i=0;i<6;i++){
        const t=(i+r(.43,1))*length/8,side=i%2?-1:1;
        const end=t+r(.073,.181),near=side*(.013+.019*t);
        c.beginPath();c.moveTo(xAt(t),t);
        c.quadraticCurveTo(xAt(t+.06)+near,t+.042,xAt(end)+near*1.5,end);
        c.lineWidth=r(.00085,.002);c.strokeStyle=ink;c.stroke();
        if(i>1){
          const x=.25*xAt(t)+.5*(xAt(t+.06)+near)+.25*(xAt(end)+near*1.5);
          const y=.75*t+.021+.25*end;
          c.beginPath();c.moveTo(x,y);
          c.quadraticCurveTo(x+near*.62,y+.018,xAt(end)+near*2.27,end+.026);
          c.lineWidth=.0009;c.stroke();
        }
      }
    }
    c.restore();
    const im=c.getImageData(left,top,size,size);
    for(let i=0;i<im.data.length;i+=4){
      const grain=(r()+r()+r()-1.5)*7.9;
      im.data[i]+=grain;im.data[i+1]+=grain;im.data[i+2]+=grain;
    }
    c.putImageData(im,left,top);
  }
  cached=new T.CanvasTexture(canvas);
  cached.name='桃花 · 三色瓣脉';
  cached.colorSpace=T.SRGBColorSpace;cached.anisotropy=4;
  return cached;
}

// The reverse of a thin petal passes warm light through its pigmented veins.
// Use the actual directional light so moonlight and cloudy scenes stay dim.
export function peachPetalShader(shader) {
  shader.fragmentShader=shader.fragmentShader
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      float peachTissue=step(.49,max(vMapUv.x,vMapUv.y));
      float peachRim=fract(vMapUv.y*2.);
      roughnessFactor*=mix(1.,.76+.08*peachRim,peachTissue);`)
    .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      #if NUM_DIR_LIGHTS > 0
        vec3 peachSun=directionalLights[0].direction;
        float peachBack=max(0.,dot(-normal,peachSun));
        float peachGrazing=1.-abs(dot(normal,normalize(vViewPosition)));
        float peachLight=peachTissue*(.046+.62*peachBack+.155*peachGrazing)*(.36+.64*peachRim);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.82,.79)*directionalLights[0].color*peachLight*.31831;
      #endif`);
}
