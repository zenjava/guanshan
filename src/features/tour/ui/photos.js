import {houseRegister} from '../../../world/village/domain/house-register.js';
// The framing, eye heights and focal lengths are estimated from the published photographs.
const coast = ['海峡乡村杂志社', 'https://www.peopleapp.com/rmharticle/30049139039'];
const mn = ['闽南网 · 泉州记忆', 'https://www.mnw.cn/nanan/ml/2478156.html'];
const xin = [
  '新华网 · 成冬冬',
  'https://www.zytzb.gov.cn/zytzb/2024-12/23/article_2024122309344930724.shtml',
];
const se = ['东南网 · 林婕', 'https://qz.fjsen.com/wap/2020-12/11/content_30573238_0.htm'];
const mei=['闽南文化～影视传媒','https://www.meipian.cn/14aezrjo'];
const local=['闽南网 · 观山观树','https://www.mnw.cn/nanan/news/816689.html'];
const sunset=['闽南网 · 茶乡','https://www.mnw.cn/nanan/news/691824.html'];
const ssrb=['石狮日报','https://ssrb.fjdaily.com/pc/con/202311/10/content_318959.html'];
const qzfb=['泉州网 · 泉州发布','https://www.qzwb.com/qzfb/content/2019-10/23/content_7008359.htm'];
const photoLog=['闽南志 · 小李','https://xinjiapo.news/news/245063'];
const A='https://www.douyin.com/video/7643824124586859898',B='https://www.douyin.com/video/7510036682659761467';
export const views = [
  [
    '3-8',
    '正面与副楼',
    coast,
    [-38, 17.5, 49],
    [5, 6.6, 0],
    29,
    '左侧是双脊副楼。右后方两进古厝以航拍确定平面，门楼另参照东南网近照。',
  ],
  ['8-2', '右侧转角', mn, [16, 2.1, 16], [5, 5.27, 5], 61, '从石阶上来，转角两侧的拱廊在这里相接。'],
  [
    'xin',
    '楼后石墙',
    xin,
    [13, 10.22, -13.4],
    [1.8, 5.1, -2],
    69,
    '楼后依山砌石。木护栏按这张照片设置，墙高与后门位置为估算。',
  ],
  [
    '3-10',
    '侧后方通道',
    coast,
    [12.35, 10, -14.5],
    [2, 5.32, -2],
    81,
    '可见靠墙的窄通道与沿檐管线。照片拍摄时期不同，护栏有差异。',
  ],
  [
    '3-7',
    '对面山坡',
    coast,
    [0.4,14.8,-27.94],
    [0,10.07,3],
    39,
    '越过屋脊看对面梯田。对岸的 30 处屋顶和墙面据此图定位，进深和背面为推测。',
  ],
  [
    '3-9',
    '上山石径',
    coast,
    [25.82, -6.92, 21.34],
    [11.83, 3.58, 14.733],
    52,
    '石阶两边有低石墙。坡度、级数和树木位置为估算。',
  ],
  [
    '8-0',
    '村道与溪桥',
    mn,
    [13, 109, 27.3],
    [13, 0, 27.3],
    71,
    '沿航拍图描出村道转弯和桥头位置。树冠下的路段由两端推估。',
  ],
  [
    '5-7',
    '二层回廊',
    se,
    [-5.7, 6.02, 6.92],
    [0.3, 6.29, 11.4],
    71,
    '这张旧照挂了灯笼。模型沿用走访视频里的日常布置，石栏下留空。',
  ],
 ['persimmon','楼后柿树',se,[2.33,6.37,-9.82],[3.471,8.517,-12.372],45,'深秋的番仔楼后。参考照片中的宽叶、稀疏枝梢和橙红果实，树形和坐标为推估。'],
 ['greenCorner','侧后桂花',se,[9.72,5.97,-.648],[14.66,8.169,-5.55],59,'报道记载侧后方有百年桂花。照片展示侧面树冠，未明确指认单株。模型以灰褐树皮和窄长对生叶重建。'],
 ['tea','茶垄与嫩梢',se,[-14.7,-7.385,32.99],[-13.63,-7.851,34.569],57,'观山村有铁观音茶园。借用村内茶垄形态展示枝叶，画面中的茶田位置为模拟。'],
 ['walk','廊下的柱影',mei,[10.825,2.138,7.641],[-1.526,2.291,6.953],63,'沿正面石柱望入一层。浅色板顶、花岗岩门窗和烟炙砖墙围合出长廊。'],
 ['portal','拱下入口',mei,[9.962,2.237,7.59],[-3.61,2.118,7.078],69,'转角可以看到拱券的厚度、柱顶雨渍和台基旁的管线。'],
 ['grille','二楼窗栅',mei,[7.176,6.052,6.034],[7.481,6.037,-.66],65,'铁栅内收，石框比砖墙厚。局部木窗扇向廊下打开。'],
 ['outlook','石栏远眺',mei,[-4.011,6.12,6.969],[4.15,6.08,10.994],78,'回廊木顶下露出线管，石栏外可以望见对面的村屋与田地。'],
 ['court','沿前埕看山',mei,[-8.6,1.631,10.753],[5.724,1.86,11.74],60,'前埕沿墙铺长石板。靠山谷的一侧砌着低矮砖墙。'],
 ['porch','石阶看拱廊',mei,[9.742,1.09,13.38],[-1.63,3.487,7.834],78,'从右侧低机位沿台基望向副楼。砖拱和石柱的风化程度不一。'],
 ['passage','侧墙窄道',mei,[11.66,4.168,6.144],[11.446,3.63,-6.261],57,'高石墙边留出通道，靠上还有一层走道，石缝里生有杂草。'],
 ['back','后角挡墙',mei,[14.149,10.37,-13.407],[.442,5.325,-1.616],65,'台地沿墙逐级升高。护栏和连桥参考不同时间的照片，未做实测。'],
 ['qzfb','斜脊与瓦垄',qzfb,[13.845,11.741,-14.578],[1.555,6.331,-1.27],69,'四坡瓦垄向斜脊收束，中央留下短脊与通风山墙。'],
 ['rearwalk','转角管线',photoLog,[12.17,7.38,-12.389],[2.871,5.427,-3.672],84,'两面小拱在转角交汇，石栏下透空。实拍年代不同，管线及护栏有差别。'],
 ['oldroof','早年屋面',sunset,[13.58,11.86,-14.324],[1.098,5.709,-3.122],73,'早期屋面仍可看到不同颜色的补瓦。'],
 ['approach','转折上坡',mei,[18.49,-2.137,17.801],[6.52,3.101,8.764],53,'近楼的一段石阶转向前埕。坡度和级数按影像估计。'],
 ['bend','村道路口',mei,[46.564,-6.95,24.62],[12.317,.219,12.341],41,'山脚村道分出上坡石阶。近楼一端有平台，转弯处视线随高度变化。'],
 ['elevation','正面远望',mei,[-18.307,-2.011,45.232],[-2.71,3.714,4.199],26,'坡下朝向主楼和护厝。二层左端的拱位封砌，留有小窗。'],
 ['treelight','树下仰望',local,[13.845,1.475,14.419],[7.667,5.513,7.209],73,'照片中的树叶在斜射光下透亮，转角石柱两面的亮度不同。'],
 ['hillside','林间望楼',ssrb,[39.273,10.359,25.487],[2.683,4.26,.661],37,'通过枝叶看向番仔楼。林木的生长和修剪状态随拍摄年份变化。'],
 ['gongcang','功藏厝门楼',se,[28.74,9.67,-11.76],[29.24,9.53,-16.8],65,'右后方两进大厝。入口石雕、两级石阶、蓝门牌和土石墙参考实拍。门联、后墙和遮挡处细部为推估。'],
 ['pair','对岸看两座古厝',['福建日报 · 王毅','https://www.fjdaily.com/app/content/2021-07/16/content_1077934.html'],[-65.18,33.86,121.29],[13.538,9.449,0],14.6,'从对岸回望。副楼的窗栅、封拱留窗和功藏厝的前埕可见。拍摄距离为估算。'],
 ['streetlamp','石阶入口与路灯',['泉州晚报 · 闽南网','https://www.mnw.cn/nanan/news/2281202.html'],[30.162,-7.344,24.587],[14.92,-2.868,15.94],72.392,'照片摄于夜间。可辨认白杆蓝底的太阳能路灯、石阶和挡墙，杆高与间距为估算。']
];
export const photoCount=views.length;
export const buildings=houseRegister.concat([{
 id:'C01',photo:'8-0',u:.94375,v:.43944,point:[-21.94,10.4,-10.76],size:[10.2,7,4],name:'左后台地灰屋',
 evidence:'航拍右侧露出灰色平顶。楼后斜照也能看到一段浅色檐口。',inferred:'屋顶超出画面，平面及后墙为估算。'
}]);
for(const b of buildings){
 const [x,y,z]=b.point,[w,d,h]=b.size;
 const across=b.id.startsWith('A'), lane=b.id.startsWith('B');
 const angle=across?Math.atan2(.4-x,-27.94-z)+(x>0?.21:-.21):lane?Math.atan2(13-x,27.3-z)+.36:1.19;
 const r=Math.max(10,w*1.38+d*.25);
 const eye=[x+Math.sin(angle)*r,y+r*(across?.34:.59),z+Math.cos(angle)*r];
 const target=[x,y-h*.32,z+(across?.24*d:0)];
 views.push([b.id,b.name,across?coast:mn,eye,target,36,b.evidence+b.inferred,b]);
}
const chapters = {
 '3-8':[A,'00:11','左前航拍'], '8-2':[A,'00:08','右前航拍'], '3-9':[B,'00:46','回望石阶'], '3-10':[A,'02:08','挡墙与管线'],
 'walk':[B,'01:13','石板与廊柱'], 'grille':[A,'02:37','木窗细部'], 'outlook':[B,'06:02','二楼远眺'],
 'passage':[B,'01:37','侧面台阶'], 'back':[A,'01:41','过桥'], 'porch':[A,'01:06','石柱雨痕'],
 'bend':[B,'00:30','村道转折'], 'approach':[A,'00:23','沿阶上行'], '5-7':[A,'03:25','二楼廊下']
};
export const images = JSON.parse(document.getElementById('scans').textContent);
export let inspectCourt;
export function album(select, exit) {
  const $ = (s) => document.querySelector(s);
  const list = $('#angles'),
    light = $('#light');
  const groups=new Map();
  const nearest=key=>buildings.filter(b=>b.photo===key);
  views.forEach(([key,title,,,,,,b],i)=>{
    const group=b?key[0]==='A'?'对岸房屋 · 30 处':key[0]==='B'?'溪桥村道 · 8 处':'楼后邻屋':'取景对照 · 30 张';
    if(!groups.has(group)){
       const tag=document.createElement('optgroup');
       tag.label=group;
       groups.set(group,tag);
       list.append(tag);
    }
    groups.get(group).append(new Option((b?key:String(i+1).padStart(2,'0'))+'  ·  '+title,i));
  });
  let studyTitle=null;
  let subject=null,sourceKey,zoomed=false,focusHome;
  const preview=$('#enlarge img'),large=$('#light img'),pin=$('#refer'),stage=$('#survey');
  function crop(){
    if(!preview.naturalWidth||!preview.clientWidth||!subject){preview.style.transform='';return;}
    const w=preview.clientWidth,h=preview.clientHeight;
    const k=Math.min(w/preview.naturalWidth,h/preview.naturalHeight);
    const sw=preview.naturalWidth*k,sh=preview.naturalHeight*k;
    const mag=subject.photo==='3-7'?3.55:2.48;
    const dx=Math.min((mag*sw-w)/2,Math.max((w-mag*sw)/2,(.5-subject.u)*mag*sw));
    const dy=Math.min((mag*sh-h)/2,Math.max((h-mag*sh)/2,(.5-subject.v)*mag*sh));
    preview.style.transform='translate('+dx+'px,'+dy+'px) scale('+mag+')';
    pin.style.left=(w*.5+dx+(subject.u-.5)*mag*sw)+'px';
    pin.style.top=(h*.5+dy+(subject.v-.5)*mag*sh)+'px';
  }
  preview.onload=crop;
  new ResizeObserver(crop).observe(preview);
  function layout(){
    if(light.hidden||!large.naturalWidth)return;
    const ratio=large.naturalWidth/large.naturalHeight;
    const fit=Math.min(innerWidth*.96,(innerHeight-110)*ratio);
    const w=zoomed?Math.max(fit*1.25,sourceKey==='3-7'?1700:815):fit;
    stage.style.width=w+'px';
    stage.style.height=(w/ratio)+'px';
    const ref=subject||focusHome;
    const sx=ref?.u??.54,sy=ref?.v??(sourceKey==='3-7'?.29:.53);
    $('#survey-wrap').scrollTo(sx*w-innerWidth*.5,sy*w/ratio-(innerHeight-99)*.5);
    $('#lightZoom').textContent=zoomed?'看全图':'放大查看';
  }
  let marks;
  function inspect(numbered){
    marks=numbered;
    const references=nearest(sourceKey);
    light.hidden=false;
    $('main').inert=true;
    $('#houseMarks').replaceChildren();
    for(const b of references){
      const spot=document.createElement('button');
      spot.type='button';
      spot.title=b.id+' · '+b.name;
      spot.setAttribute('aria-label',spot.title);
      spot.textContent=b.id;
      spot.style.left=b.u*100+'%';
      spot.style.top=b.v*100+'%';
      if(subject===b)spot.className='selected';
      spot.onclick=e=>{
        e.stopPropagation();
        hide();
        select(views.findIndex(v=>v[0]===b.id));
      };
      $('#houseMarks').append(spot);
    }
    $('#toggleMarks').hidden=!references.length;
    $('#houseMarks').hidden=!marks;
    $('#toggleMarks').textContent=marks?'隐藏编号':'标注房屋';
    $('#lightTitle').textContent=studyTitle||(subject?subject.id+' · '+subject.name:views[list.selectedIndex][1]);
    focusHome=subject||null;
    zoomed=!!(marks&&references.length);
    light.focus({preventScroll:true});
    layout();
  }
  function hide(){
    light.hidden=true;
    $('main').inert=false;
    $(studyTitle?'#tour-zoom':'#enlarge').focus({preventScroll:true});
    studyTitle=null;
  }
  inspectCourt=(src,title)=>{
    studyTitle=title;sourceKey='courtyard';subject=null;focusHome=null;
    large.src=src;large.alt=title;inspect(false);
  };
  $('#lightZoom').onclick=e=>{e.stopPropagation();zoomed=!zoomed;layout()};
  $('#toggleMarks').onclick=e=>{e.stopPropagation();inspect(!marks)};
  $('#relate').onclick=()=>inspect(true);
  $('#roamHouse').onclick=()=>select(views.findIndex(v=>v[0]===sourceKey));
  large.onload=layout;
  window.addEventListener('resize',layout);
  list.onchange = () => select(list.selectedIndex);
  $('#compare').onclick = () => ($('#match').hidden ? select(list.selectedIndex) : exit());
  $('#prev').onclick = () => select((list.selectedIndex + views.length - 1) % views.length);
  $('#next').onclick = () => select((list.selectedIndex + 1) % views.length);
  $('#leave').onclick = exit;
  $('#enlarge').onclick=()=>inspect(false);
  light.onclick=e=>{if(e.target===light||e.target===large||e.target===$('#survey-wrap')||e.target.closest('#closePhoto'))hide()};
  return (i) => {
    $('#match').hidden = i < 0;
    $('#compare').setAttribute('aria-expanded', i >= 0);
    if (i < 0){document.body.classList.remove('has-home');return;}
    const [key, title, [credit, url], , , , note] = views[i];
    list.selectedIndex = i;
    subject=views[i][7];
    sourceKey=subject?.photo||key;
    const count=nearest(sourceKey).length;
    const available=!!images[sourceKey];
    $('#enlarge').hidden=!available;
    pin.hidden=!subject||!available;
    $('#relate').hidden=!count||!available;
    $('#relate').textContent='看图选房  ·  '+count+' 处';
    $('#roamHouse').hidden=!subject;
    $('#match').scrollTop=0;
    document.body.classList.toggle('has-home',!!subject);
    const clip=chapters[key],link=$('#visitClip');
    link.hidden=!clip;
    if(clip){
      link.href=clip[0];link.textContent='实拍视频  '+clip[1]+' · '+clip[2]+' ↗';
    }
    for (let img of document.querySelectorAll('#enlarge img, #light img')) {
      if(available)img.src=images[sourceKey];
      else img.removeAttribute('src');
      img.alt = title + '实拍 · ' + credit;
    }
    $('#source').textContent = credit + ' ↗';
    $('#source').href = url;
    $('#note').textContent = available?note:note+' 本地未附照片，可点上方出处查看原文。';
    crop(); $('#number').textContent = subject?subject.id:(i+1)+' / '+photoCount;
  };
}
