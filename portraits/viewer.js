import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {makeGold} from '../src/world/atlas/rendering/statues/gold.js';
import {statueLinks} from '../src/world/atlas/rendering/statues/photo-links.js';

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
const forms={
  putuo:['冠中有化佛，右掌施无畏印，左掌托起法轮。','参照舟山南海观音的正面、背面与斜航实拍。金身、仰莲、石台分段取 18、2、13 米。三券门与石栏依据远景推形，未复原整座广场。','南海观音 · 台基与莲座','https://www.zgs.org.tw/ebook/book13/book13.pdf#page=121'],
  wutai:['文殊垂眸，斜持如意，端坐于回首的青狮背上。','参照五台山殊像寺实拍，右膝横盘，左足下垂，青狮转首张口，背光有火焰纹。眼神按场景要求略向下收。殿内胁侍未纳入本体。','故宫学刊 · 殊像寺文殊骑狮像','https://www.dpm.org.cn/Uploads/File/2022/03/09/u6228283859ac9.pdf#page=6'],
  jiuhua:['比丘披袈裟，右手握杖，左掌承珠。仰莲下另有一层覆莲。','参照安徽九华山大愿文化园地藏铜像。整体按金身与莲台合高 99 米取比例。托珠手和锡杖按握持位置对齐，杖首高过头顶。','九华山 · 持杖托珠','https://news.12371.cn/2012/11/18/ARTI1353169746314127.shtml'],
  emei:['十首分三层，四方各有一头六牙象。正面持如意，背面结定印。','峨眉山金顶。按正背两侧照片造出正面一腿垂下、背面盘膝的坐姿，四、四、二层叠的十首在中层错开。金身与基座按总高 48 米取比例。','峨眉山 · 十方普贤','https://fo.ifeng.com/c/8HqpokcRJiZ']
};
let reference=new URL(location.href).searchParams.get('form')!=='standing';
const editions=[...document.querySelectorAll('[data-form]')];
// Pivots in the photo reference coordinate systems, distinct from the
// 100 m standing geographies. The screen above Manjusri extends past him.
const photoFace=[
  [.54545,5.16],[.865,4.22],[.84849,1.31],[.568,.65]
];
const photoFull=[
  [0,49.5,11,153,.007,.039],[0,50,2.8,145,.025,-.03],
  [0,57.5,.42,157,.02,.071],[0,50,1.8,139,-.021,-.084]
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
const studyCam=new T.PerspectiveCamera(30,1,.1,1800);
let quartet=null;
function mountSculpture(place){
  const group=new T.Group();group.position.z=26;
  const dims=makeGold(group,{...place,reference},true);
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
    let height=line?Math.max([152,152,177,168][k],53*h/w):full?[132,132,151,146][k]*(portrait?1.32:1):[26.9,18.65,25.8,23.15][k]*Math.max(1,.823*h/w);
    const below=location.hash==='#compare-low';
    let bearing=full?(back?Math.PI+.25:.132):(below?[.111,.041,.159,-.101]:[.177,-.094,.185,-.187])[k],alt=full?.067:below?-.501:[-.093,-.13,-.155,-.088][k];
    let focus=full?new T.Vector3(0,[56,56,64.4,61.54][k],0):new T.Vector3(0,dims.faceY-[.84,.52,.23,.36][k],[9.5,5.05,1.51,.95][k]);
    if(reference){
      const [s,z]=photoFace[k];
      if(full){
        const [cx,cy,cz,frame,a,b]=photoFull[k];
        const width=[99,68,43,47][k];
        height=Math.max(frame*(line?1.026:portrait?1.19:1),width*h/w*(line?1.06:1.02));
        focus.set(cx,cy,cz);
        bearing=back?Math.PI+.214:a;alt=back?.127:b;
      }else{
        focus.set(0,dims.faceY-[.84,.52,.23,.36][k]*s,z);
        height*=s;
      }
    }
    const radius=height/(2*Math.tan(Math.PI/12));
    studyCam.far=Math.max(620,radius+191);studyCam.near=Math.max(.1,radius-126);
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
  camera.near=reference&&['figure','reverse'].includes(view)?1.31:.1;
  // Maintain a clear area for the guide, without tilting the verticals.
  const x=clean?0:portrait?.04:-.157;
  const full=view==='figure'||view==='reverse';
  const y=clean?0:portrait?(full?.107:.147):full?-.006:.009;
  camera.setViewOffset(w,h,x*w,y*h,w,h);
  const k=site.kind;
  const scale=clean?1:!portrait?Math.max(1,1.405/ratio):
    full?Math.max(1.346,(reference?[.795,.58,.365,.406][k]:.55)/ratio):Math.max(1.74,.99/ratio);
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
  if(reference){
    const [s,z]=photoFace[i];
    for(const type of ['face','side']){
      const f=frames[type];
      f[1]=dimensions.faceY+(f[1]-dimensions.faceY)*s;
      f[2]=z+(f[2]-[9.5,5.05,1.51,.95][i])*s;f[3]*=s;
    }
    frames.mani=[.26,63.15,12.66,17.41,.148,.128];
    frames.figure=photoFull[i];
    frames.reverse=photoFull[i].slice();frames.reverse[4]=Math.PI+.26;frames.reverse[5]=.132;
    frames.gold=[[0,86.2,5.4,33,.092,-.064],[0,78.1,2.5,61,.076,-.141],[0,79.24,5.78,55,.083,.019],[0,72.47,2.3,35.8,-.107,-.083]][i];
    frames.lotus=[[0,42.4,1.4,23,.24,.188],[0,23.1,12,45,.37,.064],[0,12.3,6.84,34,.172,.211],[0,36,14.6,51,.106,-.017]][i];
  }
  const [x,y,z,height,az,alt]=frames[view];
  const dist=height/(2*Math.tan(Math.PI/12));
  controls.target.set(x,y,z);
  target.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt));
  camera.position.copy(controls.target).addScaledVector(target,dist);camera.lookAt(controls.target);
  controls.minDistance=view==='figure'||view==='reverse'?27:reference?4:12;
  controls.maxDistance=418;
  controls.update();size();
  const hash='#'+site.id+'-'+id;
  const dest=new URL(location.href);
  if(document.body.hasAttribute('data-studio')){
    dest.searchParams.delete('portraits');
    dest.searchParams.set('form',reference?'reference':'standing');
    dest.hash=hash;
    $('trip').href=dest.href;
  }else $('trip').href=(/^\/v\/[a-f0-9]{12}\/?$/.test(location.pathname)?'/':'./index.html')+(reference?'?form=reference':'?form=standing')+hash;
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
    const [summary,notes,sourceName,source]=forms[site.id];
    if(reference){
      $('intro').textContent=summary;
      $('note').textContent=notes;
    }
    const jiuhua=site.id==='jiuhua';
    modes.find(m=>m.dataset.angle==='lotus').textContent=reference?['莲座','象座','莲座','青狮'][site.kind]:'莲座';
    modes.find(m=>m.dataset.angle==='mani').hidden=!jiuhua;
    modes.find(m=>m.dataset.angle==='gold').textContent=jiuhua?'半身':'冠面';
    $('basis').textContent=jiuhua?'实物资料':'三维参考';
    $('how').textContent=jiuhua?'地藏按本尊照片手工建模。背部和袖内按侧面补形，双眼保留一线下视。游戏统一为百米金身，莲座另计。':'用开放馆藏网格（CC0）估计面部深度，再据各山实拍重塑。游戏统一为百米金身，莲座另计。';
    if(reference)$('how').textContent=(jiuhua?'地藏头面独立按本尊照片雕刻。':'参照本尊照片，馆藏开放网格辅助估计面部深度。')+'未作现场扫描，背面和遮挡处包含推测。图录按取景缩放。';
    links('scans',[[sourceName,source],...(jiuhua?[
      ['九华山大愿文化园 · 持杖托珠','https://news.sina.com.cn/o/2012-11-18/000425602470.shtml'],
      ['地藏圣像 · 锡杖倾角','https://www.fobao.cn/mobile/news/show-7652.html']
    ]:scans)]);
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
function showEdition(){
  for(const b of editions)b.setAttribute('aria-pressed',String((b.dataset.form==='reference')===reference));
}
function changeEdition(next){
  if(next===reference)return;
  reference=next;showEdition();
  const dest=new URL(location.href);
  dest.searchParams.set('form',reference?'reference':'standing');
  try{history.replaceState(null,'',dest.href)}catch{}
  const prev=site,mode=view,grid=!!quartet,loc=location.hash;
  if(grid){
    for(const {group} of quartet)release(group);
    quartet=null;
  }else if(root)release(root);
  root=null;site=null;
  choose(prev,mode);
  if(grid){
    history.replaceState(null,'',loc);
    compare();
  }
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
  showEdition();
  for(const b of editions)b.onclick=()=>changeEdition(b.dataset.form==='reference');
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
