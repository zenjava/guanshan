import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeGold} from '../atlas/gold.js';
import {statueLinks} from '../atlas/photo-links.js';

const sites=[
  {id:'putuo',kind:0,saint:'南海观音',province:'浙江舟山',name:'普陀山',
   intro:'眉如新月，垂眸下视。披巾拢住双肩，宝冠正中安坐一尊化佛。',
   note:'以普陀山南海观音铜像为原型。沿发际刻出分缕的鬓发，依侧面近照重塑鼻梁、厚下眼睑与微抿的双唇。右手施无畏印，左手托起法轮。'},
  {id:'wutai',kind:3,saint:'文殊菩萨',province:'山西忻州',name:'五台山',
   intro:'五佛冠下，双目低垂，唇留一抹朱色。斜持如意，青狮立于座前。',
   note:'参考五台山殊像寺文殊骑狮像。保留彩绘的宝冠、鬓发和青狮，将原来的骑狮坐姿改为立姿。冠侧悬饰参考历史绘画，背面纹样按可见部分补绘。'},
  {id:'jiuhua',kind:2,saint:'地藏菩萨',province:'安徽池州',name:'九华山',
   intro:'剃发比丘相，长耳垂肩。右手持锡杖，左掌上托一颗明珠。',
   note:'原型是安徽池州九华山大愿文化园的地藏铜像。按平视、仰视和斜侧实拍重塑比丘相。右手握锡杖，左手四指上托，拇指轻扶摩尼宝珠。'},
  {id:'emei',kind:1,saint:'十方普贤',province:'四川乐山',name:'峨眉山',
   intro:'十面分列三层，冠饰随面向次第展开。转到身后，能看见另一双手。',
   note:'金顶原作是坐像。这里按四、四、二排布十张面孔，前后双身分别持如意、结手印，脚下为四方六牙象。切换至冠面可看三层全貌。'}
];
const scans=[
  ['观音坐像 · 明尼阿波利斯艺术博物馆','https://zenodo.org/records/10358128'],
  ['十一面观音 · 克利夫兰艺术博物馆','https://zenodo.org/records/10222415'],

];
const $=id=>document.getElementById(id);
const canvas=$('stage'),panel=document.querySelector('dialog');
const modes=[...document.querySelectorAll('[data-angle]')],statues=[...document.querySelectorAll('[data-id]')];
const scene=new T.Scene(),camera=new T.PerspectiveCamera(30,1,.1,620);
const target=new T.Vector3();
let renderer,controls,site,dimensions,view='face',root,key,fill,edge,ambient;
let frame=0,clean=false,preset=0,ready=false;
const lightNames=['柔光','侧光','暖光'];
const clamp=T.MathUtils.clamp;
// One WebGL context, no continuous render loop. Four clipped viewports use
// the same camera response and illumination, so differences are in the mesh.
const studyCam=new T.PerspectiveCamera(30,1,.1,400);
let quartet=null;
function mountSculpture(place){
  const group=new T.Group();group.position.z=26;
  const dims=makeGold(group,place,true);
  group.visible=false;
  scene.add(group);
  return {group,dims};
}
function release(group){
  scene.remove(group);
  group.traverse(o=>o.geometry?.dispose());
}
const grids=['#compare','#compare-low','#compare-figure','#compare-back'];
const whole=()=>grids.indexOf(location.hash)>=2;
function compare(){
  if(quartet){invalidate();return}
  quartet=sites.map(place=>place===site?{group:root,dims:dimensions}:mountSculpture(place));
  root.visible=false;
  controls.enabled=false;
  $('compareGrid').hidden=false;
  document.body.classList.add('comparing');
  document.title='四像对照 · 四山造像';
  if(!grids.includes(location.hash))history.replaceState(null,'','#compare');
  invalidate();
}
function leaveCompare(next=site){
  if(!quartet)return;
  const saved=quartet[sites.indexOf(next)];
  for(const {group} of quartet)if(group!==saved.group)release(group);
  root=saved.group;dimensions=saved.dims;root.visible=true;
  site=null;
  quartet=null;
  controls.enabled=true;
  $('compareGrid').hidden=true;
  document.body.classList.remove('comparing','frieze');
  choose(next,whole()?(location.hash==='#compare-back'?'reverse':'figure'):'face',true);
}
function paintGrid(){
  const full=whole(),back=location.hash==='#compare-back';
  $('rise').textContent=full?(back?'正面':'背面'):location.hash==='#compare-low'?'平视':'仰视';
  $('whole').textContent=full?'面容':'全身';
  const line=full&&innerWidth>=780&&innerWidth>innerHeight*1.19;
  document.body.classList.toggle('frieze',line);
  renderer.setScissorTest(true);
  for(let i=0;i<4;i++){
    const k=sites[i].kind,{group,dims}=quartet[i];
    const x=line?Math.round(i*innerWidth/4):i%2?Math.floor(innerWidth/2):0;
    const y=line?0:i<2?Math.floor(innerHeight/2):0;
    const w=line?Math.round((i+1)*innerWidth/4)-x:x?innerWidth-x:Math.floor(innerWidth/2);
    const h=line?innerHeight:y?innerHeight-y:Math.floor(innerHeight/2);
    const portrait=w/h<.91;
    const height=line?Math.max([152,152,177,168][k],53*h/w):full?[132,132,151,146][k]*(portrait?1.32:1):[26.9,18.65,25.8,23.15][k]*Math.max(1,.823*h/w);
    const below=location.hash==='#compare-low';
    const bearing=full?(back?Math.PI+.25:.132):(below?[.111,.041,.159,-.101]:[.177,-.094,.185,-.187])[k],alt=full?.067:below?-.501:[-.093,-.13,-.155,-.088][k];
    const focus=full?new T.Vector3(0,[56,56,64.4,61.54][k],0):new T.Vector3(0,dims.faceY-[.84,.52,.23,.36][k],[9.5,5.05,1.51,.95][k]);
    const radius=height/(2*Math.tan(Math.PI/12));
    studyCam.position.set(Math.sin(bearing)*Math.cos(alt),Math.sin(alt),Math.cos(bearing)*Math.cos(alt))
      .multiplyScalar(radius).add(focus);
    studyCam.setViewOffset(w,h,portrait?0:full?-.034*w:-.072*w,line?.038*h:portrait?.066*h:full?0:-.018*h,w,h);
    studyCam.lookAt(focus);
    renderer.setViewport(x,y,w,h);
    renderer.setScissor(x,y,w,h);
    group.visible=true;
    renderer.render(scene,studyCam);
    group.visible=false;
  }
  renderer.setScissorTest(false);
  renderer.setViewport(0,0,innerWidth,innerHeight);
}
function paint(){
  frame=0;
  if(ready&&!document.hidden){
    if(quartet)paintGrid();
    else renderer.render(scene,camera);
    $('progress').hidden=true;
  }
}
function invalidate(){
  if(!frame)frame=requestAnimationFrame(paint);
}
function light(){
  const config=[
    [[-5,4,4.7],3.15,[5,1.7,3],.55,[3.6,4.1,-4.7],3.36,.59,.34,0xffeed6,0xbddcff],
    [[-6,1.6,2],4.6,[3,3.3,5],.61,[3,2,-3.7],3.48,.63,.52,0xfff1d9,0xffedda],
    [[5,1.8,4],3.03,[-2,1.6,2],.73,[-2.8,1,-5],4.7,.67,.59,0xffcf83,0xffdfad]
  ][preset];
  key.position.set(...config[0]);key.intensity=config[1];key.color.set(config[8]);
  fill.position.set(...config[2]);fill.intensity=config[3];fill.color.set(config[9]);
  edge.position.set(...config[4]);edge.intensity=config[5];edge.color.set(0xffe4b6);
  ambient.intensity=config[6];scene.environmentIntensity=config[7];
  $('lightname').textContent=lightNames[preset];invalidate();
}
function size(){
  const w=innerWidth,h=innerHeight,ratio=w/h,portrait=ratio<=.9;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(3750000/(w*h))));
  renderer.setSize(w,h,false);
  camera.aspect=ratio;
  // Maintain a clear area for the guide, without tilting the verticals.
  const x=clean?0:portrait?.04:-.157;
  const y=clean?0:portrait?.147:view==='figure'||view==='reverse'?-.006:.009;
  camera.setViewOffset(w,h,x*w,y*h,w,h);
  const k=site.kind;
  const scale=clean?1:portrait?Math.max(1.74,.99/ratio):Math.max(1,1.405/ratio);
  camera.fov=2*Math.atan(Math.tan(Math.PI/12)*scale)*180/Math.PI;
  camera.updateProjectionMatrix();invalidate();
}
function angle(id){
  if(id==='mani'&&site.kind!==2||!modes.some(m=>m.dataset.angle===id))id='face';
  view=id;
  modes.forEach(b=>b.setAttribute('aria-pressed',String(view===b.dataset.angle)));
  const i=site.kind;
  // Pivot, field height at pivot, horizontal and vertical bearing.
  const frames={
    face:[0,dimensions.faceY-[1.01,.52,.23,.37][i],[9.5,5.05,1.51,.95][i],
      [29.2,20.1,28.5,25.6][i],[.292,.209,.218,.238][i],[-.134,-.093,-.065,-.06][i]],
    side:[0,dimensions.faceY-[.92,.63,.08,.39][i],[8.43,4.26,1.53,1.17][i],
      [31.8,23.8,29.84,26.7][i],[1.132,.69,1.247,.946][i],[-.19,-.186,-.213,-.138][i]],
    mani:[.31,68.59,14.91,20.52,.148,.128],
    gold:i===2?[0,87.52,6.81,64,.091,.012]:[0,[94,88,97,95][i],[7.21,1.4,.73,.64][i],[44.5,65,46,44.4][i],.11,-.052],
    figure:[0,[56,56,64,61.4][i],-.1,[151,151,175,169][i],i===2?.085:.274,.026],
    reverse:[0,[56,56,64,61.4][i],0,[151,151,175,169][i],Math.PI+.36,.086],
    lotus:[0,9.3,8.3,34.8,[.357,.53,.331,.214][i],.149],
  };
  const [x,y,z,height,az,alt]=frames[view];
  const dist=height/(2*Math.tan(Math.PI/12));
  controls.target.set(x,y,z);
  target.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt));
  camera.position.copy(controls.target).addScaledVector(target,dist);camera.lookAt(controls.target);
  controls.minDistance=view==='figure'||view==='reverse'?27:12;
  controls.maxDistance=418;
  controls.update();size();
  const hash='#'+site.id+'-'+id;
  const dest=new URL(location.href);
  if(document.body.hasAttribute('data-studio')){
    dest.searchParams.delete('portraits');
    dest.hash=hash;
    $('trip').href=dest.href;
  }else $('trip').href=(/^\/v\/[a-f0-9]{12}\/?$/.test(location.pathname)?'/':'./index.html')+hash;
  if(location.hash!==hash)history.replaceState(null,'',hash);
  $('hint').title='左右方向键切换造像，按 R 复位';
}
function links(id,rows){
  $(id).replaceChildren(...rows.map(([label,url])=>{
    const a=document.createElement('a');a.textContent=label;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
  }));
}
function choose(next,which=view,reuse=false){
  if(next!==site){
    if(!reuse){
      if(root)release(root);
      const entry=mountSculpture(next);
      root=entry.group;dimensions=entry.dims;root.visible=true;
    }
    site=next;
    for(const id of ['province','saint','intro','note'])$(id).textContent=site[id];
    $('mount').textContent=site.name;
    document.title=site.name+' · '+site.saint+' | 四山造像';
    statues.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===site.id)));
    $('studyTitle').textContent=site.saint;
    links('photos',statueLinks[site.id].map(r=>[r.angle,r.source]));
    const jiuhua=site.id==='jiuhua';
    modes.find(m=>m.dataset.angle==='mani').hidden=!jiuhua;
    modes.find(m=>m.dataset.angle==='gold').textContent=jiuhua?'半身':'冠面';
    $('basis').textContent=jiuhua?'实物资料':'三维参考';
    $('how').textContent=jiuhua?'地藏按本尊照片手工建模。背部和袖内按侧面补形，双眼保留一线下视。游戏统一为百米金身，莲座另计。':'用开放馆藏网格（CC0）估计面部深度，再据各山实拍重塑。游戏统一为百米金身，莲座另计。';
    links('scans',jiuhua?[
      ['九华山大愿文化园 · 持杖托珠','https://news.sina.com.cn/o/2012-11-18/000425602470.shtml'],
      ['地藏圣像 · 锡杖倾角','https://www.fobao.cn/mobile/news/show-7652.html']
    ]:scans);
  }
  angle(which);
}
function fromURL(){
  const [key,id='face']=location.hash.slice(1).split('-');
  if(key==='compare'){
    if(!site)choose(sites[0]);
    if(['low','figure','back'].includes(id))history.replaceState(null,'','#compare-'+id);
    compare();return;
  }
  const place=sites.find(t=>t.id===key)||sites[0];
  if(quartet)leaveCompare(place);
  choose(place,id);
}
function ui(hide){
  clean=hide;
  document.body.classList.toggle('clean',hide);
  $('returnUi').hidden=!hide;
  size();
}
function start(){
  renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.758;
  const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer);
  scene.environment=pmrem.fromScene(room,.04).texture;
  pmrem.dispose();room.dispose();
  scene.environmentRotation.y=.43;
  ambient=new T.HemisphereLight(0xfff6e2,0xb0976d);
  key=new T.DirectionalLight();fill=new T.DirectionalLight();edge=new T.DirectionalLight();
  scene.add(ambient,key,fill,edge);
  controls=new OrbitControls(camera,canvas);
  controls.enablePan=true;
  controls.enableDamping=false;controls.zoomSpeed=.69;controls.rotateSpeed=.59;
  controls.addEventListener('change',invalidate);
  addEventListener('resize',size);addEventListener('hashchange',fromURL);
  document.addEventListener('visibilitychange',invalidate);
  $('compare').onclick=compare;
  function changeGrid(mask){
    const idx=Math.max(0,grids.indexOf(location.hash));
    history.replaceState(null,'',grids[idx^mask]);invalidate();
  }
  $('rise').onclick=()=>changeGrid(1);
  $('whole').onclick=()=>changeGrid(2);
  $('leaveGrid').onclick=()=>leaveCompare();
  document.querySelectorAll('[data-portrait]').forEach(b=>{
    b.onclick=()=>leaveCompare(sites.find(s=>s.id===b.dataset.portrait));
  });
  $('reading').onclick=()=>panel.showModal();
  $('dismiss').onclick=()=>panel.close();
  $('illuminate').onclick=()=>{preset=(preset+1)%3;light()};
  $('resetView').onclick=()=>angle(view);
  $('clean').onclick=()=>ui(true);
  $('returnUi').onclick=()=>ui(false);
  canvas.ondblclick=()=>angle(view);
  statues.forEach((b,i)=>b.onclick=()=>choose(sites[i]));
  modes.forEach(b=>b.onclick=()=>angle(b.dataset.angle));
  addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||panel.open)return;
    if(quartet){if(e.key==='Escape')leaveCompare();return}
    if(e.key==='Escape'&&clean)ui(false);
    if(e.code==='KeyR')angle(view);
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      const d=e.key==='ArrowRight'?1:-1;
      choose(sites[(sites.indexOf(site)+d+sites.length)%sites.length]);
    }
  });
  light();fromURL();ready=true;invalidate();
}
try{start()}catch(error){
  $('progress').textContent='造像未能显示，请检查 WebGL 2 支持';
  $('progress').hidden=false;
  console.error(error);
}
