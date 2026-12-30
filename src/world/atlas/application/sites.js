// Site axes are deliberately rotated relative to Three's world axes. Use
// the same north as the air-drop map, flight bearings and satellite layer.
import {eastX,eastZ,northX,northZ} from '../../village/domain/site.js';
import {datum} from '../../terrain/domain/elevation-grid.js';
import {valleyElevation} from '../../../features/snow/application/snow-course.js';
import {lake,mouth,falls} from '../../water/domain/watershed.js';

export function frame(e,n,y,dx,dz){
  const x=e*eastX+n*northX,z=e*eastZ+n*northZ;
  const d=Math.hypot(dx,dz),a=dx/d,b=dz/d;
  return {x,y,z,yaw:Math.atan2(a,b),a,b,
    at:(u,h,v)=>[x+u*b+v*a,y+h,z+v*b-u*a],
    u:(X,Z)=>(X-x)*b-(Z-z)*a,
    v:(X,Z)=>(X-x)*a+(Z-z)*b};
}
// Individual close views survive the switch between the full-scale figures
// and the historically proportioned portraits. Positions are in courtyard metres.
function carvings(p,kind){
  const x=[7.59,5.31,6.22,7.98][kind], z=[35.173,30.237,57.733,34.577][kind];
  const shot=(name,eye,look,fov=39)=>[name,[p.at(...eye),p.at(...look),fov]];
  const faces=[
    [shot('塔龛',[-30.96,6.18,38.33],[-31.86,5.94,35.1],41),shot('多宝塔',[-26,9,53],[-31.7,8.42,31.9],49)],
    [shot('折瓣花',[4.64,6.96,29.12],[4.76,6.84,26.26],33),shot('脊兽',[9.2,10.36,29.06],[6.99,9.4,25.27],38)],
    [shot('狮面',[x-1.17,3.1,z+2.8],[x,2.89,z+.29],36),shot('须弥座',[-x+.95,1.08,z+3.19],[-x,.73,z+.31],33)],
    [shot('大中幢',[-5.73,4.2,33.51],[-6.89,3.94,29.02],49),shot('乾符幢',[9.86,2.1,46.97],[8.43,1.91,42.54],50)]
  ][kind];
  return {
    stone:shot('绣球狮',[x-1.49,2.33,z+5.05],[x-.183,1.93,z+.12],44),
    cub:shot('护幼狮',[-x+1.21,2.11,z+4.83],[-x-.232,1.86,z+.15],45),
    relief:faces[0],carving:faces[1]
  };
}
function summit(id,name,dir,kind,e,n,h,saint,hall,description,source){
  const p=frame(e,n,h,-e*eastX-n*northX,-e*eastZ-n*northZ);
  return Object.assign(p,{id,name,dir,kind,saint,hall,source,title:name+' · '+saint,
    confidence:dir+'境 · 百米金身',description,
    eye:kind===1?p.at(14,6,61):kind===2?p.at(13,15,75):p.at(17,7.6,70),
    target:p.at(0,kind===1?8:kind===2?16:10,18),fov:46,
    stone:carvings(p,kind),
    figure:[
      [p.at(38,52,88),p.at(-12,55,-26),60],
      kind===2?[p.at(6,86,49),p.at(-7,88,-18),46]:[p.at(11,[93,86,94,94][kind],[34,40,31,26][kind]),p.at(-4,[94,84,99,95][kind],-24),kind===1?55:51],
      // Portraits pivot within the head, so orbiting from the new view
      // reveals the jaw, nape and ears rather than circling the entire court.
      [p.at([8,4.6,8,6.5][kind],[89.5,71,97.6,95.2][kind],[24,11,20,12][kind]),
       p.at([-5.17,-3.62,-5.12,-4.38][kind],[95.3,74.17,103.44,98.69][kind],[-17,-21,-24.44,-25][kind]),35],
      [p.at(-54,77,-17),p.at(0,78,-26),57],
      [p.at(34,76,-128),p.at(0,57,-26),65],
      [p.at(16,9,3),p.at(1,8,-20),57],
      ...(kind===2?[[p.at(6.2,72.32,14.7),p.at(-2.21,68.6,-10.99),37]]:[])
    ],
    aerial:{eye:p.at(51,63,183),target:p.at(-18,49,-9),fov:46},
    arrival:p.at(0,.05,60),orientation:p.yaw+Math.PI});
}
export const sanctuaries=[
  summit('putuo','普陀山','东',0,2890,0,434,'观音菩萨','普济寺',
    '取舟山南海观音铜像的化佛高冠、披巾和托轮手势。殿宇以普济寺圆通宝殿和多宝塔为原型，保留七开间与石台基。',
    'https://lingyinsi.org/detail_6797.html'),
  summit('emei','峨眉山','西',1,-2910,0,820,'普贤菩萨','万年寺',
    '取金顶十方普贤的三层十首、如意与六牙象，将坐姿改为立姿。石殿沿用万年寺无梁砖殿的方形殿身、券门和穹窿顶。',
    'https://www.merit-times.com/news/462224'),
  summit('jiuhua','九华山','南',2,0,-2940,622,'地藏菩萨','肉身宝殿',
    '取安徽池州九华山大愿文化园地藏铜像的比丘立姿、锡杖与明珠。石殿参考神光岭肉身宝殿，重檐歇山顶，回廊立二十根石柱。',
    'https://www.china-npa.org/info/1446.jspx'),
  summit('wutai','五台山','北',3,0,3130,693,'文殊菩萨','佛光寺',
    '取殊像寺文殊骑狮像的五佛宝冠、如意和青狮，将骑姿改为立姿。石殿参考佛光寺东大殿的七开间、单檐四阿顶和深远出檐。',
    'https://icomoschina.org.cn/Upload/File/202108/20210804181048_6645.pdf#page=33'),
];
export const ridge=Object.assign(frame(-2000,1830,valleyElevation-datum,-eastX,-eastZ),{
  name:'霁雪岭',id:'snow-ridge',title:'霁雪岭 · 雪山',confidence:'雪场全貌',
  description:'从海拔 2,090 米的西北风脊向东，沿林线、索道和连续弯道滑降至谷地。主雪道 4,650 米，峰谷落差 1,330 米。'});
Object.assign(ridge,{eye:ridge.at(104,1398,81),target:ridge.at(0,1304,-46),fov:51,
  aerial:{eye:ridge.at(2670,3305,-3160),target:ridge.at(-110,569,-1810),fov:48},
  arrival:ridge.at(0,1330,0),orientation:ridge.yaw+Math.PI});
export const cavern=Object.assign(frame(-425,-464,212,eastX*.49+northX,eastZ*.49+northZ),{
  name:'地底岩洞',id:'cave-gate',title:'岩洞 · 石门',confidence:'地底入口',
  description:'从林间矿灯旁走近石门。岩洞的水平投影约 800 亩，最深处在洞口下方 3,000 米。'});
Object.assign(cavern,{eye:cavern.at(4,4,28),target:cavern.at(0,3,0),fov:47,
  arrival:cavern.at(0,0,13),orientation:cavern.yaw+Math.PI});
const tx=-1110,tz=273;
export const torrent=Object.assign(frame(tx*eastX+tz*eastZ,tx*northX+tz*northZ,1200-datum,1,0),{
  name:'瀑布山',id:'torrent',title:'瀑布山 · 五叠泉',confidence:'海拔 1,200 米',
  description:'泉水从主峰东坡涌出，沿四级岩壁逐级跌入溪谷，再从 98 米的主瀑落入冲击潭。循石桥往下游，就能看见溪水汇入青潭。',
  eye:[108,978,847],target:[-676,357,210],fov:48,
  aerial:{eye:[52,993,1366],target:[-657,381,235],fov:46},
  arrival:[tx,1200-datum,tz],orientation:Math.PI*.5
});
export const districts=[ridge,...sanctuaries,cavern,torrent];
export const hydroSites=[
  {id:'headwater',name:'瀑顶山泉',x:falls.x-22,z:falls.z},
  {id:'falls',name:'溪源瀑布',x:falls.x,z:falls.z},
  {id:'plunge',name:'冲击潭',x:falls.x+10,z:falls.z},
  {id:'brook',name:'石桥溪流',x:-30.5,z:43},
  {id:'inlet',name:'溪流入潭',x:mouth.x,z:mouth.z},
  {id:'lake',name:'青潭码头',x:lake.x,z:lake.z}
];
export const markers=[...districts,...hydroSites];

