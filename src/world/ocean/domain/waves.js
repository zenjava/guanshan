import {hydrostaticPressure,RHO} from '../../water/domain/mechanics.js';
import {eastX,eastZ,northX,northZ} from '../../village/domain/site.js';
import {TAU} from './geography.js';
import records from './buoy-spectra.js';
import {waveHeights,seaStateCode} from './sea-state.js';
import {spectralField} from './spectral-field.js';

export {waveHeights as heights,seaStateCode};
export const spectra=['远洋长涌','交叉浪','强风白浪'];
export const seaPressure=depth=>hydrostaticPressure(depth)*1025/RHO;
const harmonics=[[12.4206,1.1,0],[12,.46,.8],[23.934,.25,0],[25.819,.18,.5]];
export const tideAt=h=>harmonics.reduce((v,[p,a,offset])=>v+a*Math.cos(TAU*h/p+offset),0);

export function waveEngine(geo){
  const state={grade:5,preset:2,offset:0,tide:0,mean:geo.seaLevel,current:0,
    hs:waveHeights[5],wmo:3,tp:0,wind:0,windAngle:0,scaleY:0,scaleXZ:1,time:2.4};
  let spectrum,spectrumHs,field,snapshot;
  function setGrade(value){
    if(value!==null && (!Number.isInteger(value)||value<0||value>=waveHeights.length))return;
    state.grade=value;
    const record=records[state.preset];
    state.hs=value===null?record.Hs:waveHeights[value];
    state.wmo=seaStateCode(state.hs);
    state.wind=record.speed;
    state.windAngle=record.wind*Math.PI/180;
    const gain=state.hs/record.Hs;
    state.scaleXZ=Math.max(.33,Math.sqrt(gain),gain**.78);
    state.scaleY=spectrumHs?state.hs/spectrumHs:gain;
    state.tp=state.hs?record.Tp*Math.sqrt(state.scaleXZ):0;
  }
  function setSpectrum(i){
    if(!Number.isInteger(i)||!records[i]||i===state.preset)return;
    state.preset=i;
    snapshot=null;spectrum=undefined;spectrumHs=undefined;
    setGrade(state.grade);
  }
  function step(dt,sky){
    const h=(sky.day-1)*24+sky.hour+state.offset+(sky.time||0)/120;
    state.tide=tideAt(h);state.mean=geo.seaLevel+state.tide;
    state.current=(tideAt(h+.05)-tideAt(h-.05))*4;
    if(dt){
      state.time+=dt/Math.sqrt(state.scaleXZ);
      snapshot=null;
    }
  }
  function frame(){
    if(!spectrum){
      field??=spectralField();
      spectrum=records[state.preset];
      spectrumHs=field.configure(spectrum,state.preset);
      setGrade(state.grade);
    }
    return snapshot??=field.at(state.time);
  }
  function sample(x,z,bed=geo.bed(x,z)){
    const depth=Math.max(0,state.mean-bed);
    if(!state.hs||!depth)return {y:state.mean,dx:0,dz:0,vy:0,depth};
    frame();
    const e=(eastX*x+eastZ*z)/state.scaleXZ;
    const s=(-northX*x-northZ*z)/state.scaleXZ;
    const wave=field.sample(e,s);
    const gain=state.scaleY*Math.min(1+.28*Math.exp(-depth*.18),.39*depth/(state.hs*.55));
    const grad=gain/state.scaleXZ;
    return {y:state.mean+gain*wave.height,dx:grad*(eastX*wave.dx-northX*wave.dz),
      dz:grad*(eastZ*wave.dx-northZ*wave.dz),vy:gain*wave.vy/Math.sqrt(state.scaleXZ),depth};
  }
  setGrade(state.grade);
  return {state,sample,step,setGrade,setSpectrum,frame,get spectrumHs(){frame();return spectrumHs}};
}
