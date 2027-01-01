import {thunderstorm} from '../domain/characters.js';

// The settings belong to this game session. The weather preset, the saved
// forecast and other characters' skills remain independent.
export function stormSettings(panel, trigger, isThor, status) {
  const values={...thunderstorm.domain};
  const controls=document.createElement('details');
  controls.id='storm-domain';
  controls.hidden=true;
  const title=document.createElement('summary');
  title.style.cssText='cursor:pointer;padding:7px 0 10px;color:#cbe7ff';
  controls.append(title);
  const items=[
    ['radius','领域半径',10,85,1,n=>n+' 米'],
    ['intervalMs','落雷间隔',100,1000,20,n=>(n/1000).toFixed(2)+' 秒'],
    ['limit','每波目标上限',1,5,1,n=>n+' 人'],
  ];
  const sliders=[];
  function refresh() {
    title.textContent='雷神 · 雷暴领域　'+values.radius+' 米';
    for (const {id,input,output,format} of sliders) {
      input.value=values[id];
      output.textContent=format(values[id]);
      input.setAttribute('aria-valuetext',output.textContent);
    }
    const cast=status();
    stats.textContent=cast?.waves ? cast.waves+' 波 · 击中 '+cast.affected+' 人 '+cast.hits+' 次'
      : thunderstorm.seconds+' 秒 · 每击 '+thunderstorm.damage+' 点';
  }
  for (const [id,text,min,max,step,format] of items) {
    const input=document.createElement('input'), output=document.createElement('output');
    Object.assign(input,{id:'storm-'+id,type:'range',min,max,step});
    const label=document.createElement('label');
    label.htmlFor=input.id;
    output.setAttribute('for',input.id);
    label.append(text, output);
    input.oninput=()=>{values[id]=input.valueAsNumber;refresh();};
    sliders.push({id,input,output,format});
    controls.append(label,input);
  }
  const row=document.createElement('div'), stats=document.createElement('small');
  row.className='skyRow';
  const reset=document.createElement('button');
  reset.type='button';
  reset.textContent='重置领域';
  reset.onclick=()=>{Object.assign(values,thunderstorm.domain);refresh();};
  row.append(stats,reset);
  controls.append(row);
  panel.querySelector('#climateValues').before(controls);
  trigger.addEventListener('click',()=>{
    controls.hidden=!isThor();
    if (!controls.hidden) refresh();
  });
  return values;
}
