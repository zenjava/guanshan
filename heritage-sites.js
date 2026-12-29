// Roof centres and approximate eaves in metres, projected with site.js.
// +Z points out of the front door before yaw. See docs/heritage-refs.md.
// H06 is reserved for the detailed Chengqi model.
const natv = 'https://www.sohu.com/a/350470863_673065';
const fj = 'https://qz.fjsen.com/wap/2020-12/11/content_30573238_0.htm';
const map = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=118.3241,25.0682,118.3291,25.0735&bboxSR=4326&imageSR=4326&size=960,1024&format=jpg&f=image';
const hill = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=118.3201,25.0682,118.3301,25.0788&bboxSR=4326&imageSR=4326&size=1920,2048&format=jpg&f=image';
const family = 'https://www.sohu.com/a/338323865_746918';
const audit = 'https://www.sohu.com/a/147018120_761456';
const prov = 'https://www.fujian.gov.cn/zwgk/zxwj/szfwj/201809/t20180930_4523957.htm';
const nanan = 'https://www.nanan.gov.cn/zwgk/zfxxgkzl/zfxxgkml/qxjzyfjjshjzdkwdglsyhfpqk/202511/t20251127_3235706.htm';

export const heritageSites = [
  {
    id: 'H01', x: -47.7, z: -181.1, w: 40, d: 21, yaw: -0.314,
    name: '下新厝 · 眉山家风记忆馆', reference: '开馆报道，海峡乡村门牌，南安电视台航拍 3',
    source: family, confidence: '多图比对',
    description: '正厅和两侧护厝各设一道入口，中央门旁有家风记忆馆牌匾。右端另接一条长脊侧屋，临坡石基高过下层白顶楼。',
  },
  {
    id: 'H02', x: -42.6, z: -216.3, w: 18, d: 17, yaw: -0.279,
    name: '岔路上层石基厝', reference: '南安电视台航拍 3、23，东南网 5-4',
    source: natv, confidence: '多图比对',
    description: '一座窄身合院坐落在上一级石台。门厅两侧各有两扇直棂窗，前后厅高低错开，门前铺石。',
  },
  {
    id: 'H03', x: 0.8, z: -216.5, w: 19, d: 17, yaw: -0.733,
    name: '岔路北侧小厝', reference: '南安电视台航拍 23，东南网 5-15',
    source: natv, confidence: '多图比对',
    description: '紧靠北侧大厝的小院，门前平台略高。正面为单门四窗，山墙下半部用深浅不一的毛石砌成。',
  },
  {
    id: 'H04', x: 17, z: -195.9, w: 30, d: 21, yaw: -0.733,
    name: '岔路北侧双护厝', reference: '东南网 5-5、5-15，南安电视台航拍 23',
    source: fj, confidence: '厝名推定',
    description: '与下新厝和高台院落相邻，按中新厝形制复原。三个入口各自内退，主门居中，山墙以毛石垒高，右侧另设边门。',
  },
  {
    id: 'H05', x: 70, z: -210.4, w: 27, d: 18, yaw: -0.716,
    name: '高台三门厝', reference: '清新眉山实拍 11，南安电视台航拍 23，东南网 5-0',
    source: audit, confidence: '厝名推定',
    description: '以顶新厝实拍为参考。前方是高石坎，左中右三门分列，右侧山墙开浅色边门，背后还有更高一层坡屋。',
  },
  {
    id: 'H06', x: 1.2, z: -74.3, w: 31, d: 17, yaw: -1.833,
    name: '弯道南向大厝', reference: '清新眉山实拍 9，南安电视台实拍 19–22',
    source: natv, confidence: '位置待核',
    description: '按成器厝的五开间、两进双护厝和三处石阶绘制。实拍可确认门廊石刻，弯道边这座院落的名称仍待核对。',
  },
  {
    id: 'H07', x: -116.4, z: -92.7, w: 27, d: 16, yaw: -1.815,
    name: '田畔南向小院', reference: 'Esri 卫星影像 (467,455)',
    source: map, confidence: '影像推定',
    description: '田地北沿的瓦屋中段有小天井，西头略突出。朝向按屋脊与空地推定，门窗参考同村石基红砖厝。',
  },
  {
    id: 'H08', x: -119.8, z: -163, w: 31, d: 24, yaw: -0.733,
    name: '梯田西侧回字院', reference: '南安市历史建筑名录第 7 项，卫星影像 (357,525)',
    source: nanan, confidence: '位置待核',
    description: '参考丰墘大厝模拟。卫星影像可见瓦面围合的院落，东侧沿梯田设窄埕，外廊与砖雕按同村工艺推定。',
  },
  {
    id: 'H10', x: -34.6, z: -241.1, w: 21, d: 14, yaw: -0.314,
    name: '石印厝', reference: '东南网 5-10、5-11，海峡乡村 3-5，南安电视台航拍 23',
    source: fj, confidence: '多图比对',
    description: '低缓的深灰瓦顶落在红砖方柱上。转角外廊连着侧向山花，花岗岩墙脚嵌有石雕，后部另有浅色红顶楼。',
  },
  {
    id: 'H11', x: 92.3, z: 81.7, w: 31, d: 20, yaw: -0.681,
    name: '北坡田边大厝', reference: '清新眉山实拍 7，北坡影像 (1306,1009)',
    source: audit, confidence: '位置待核',
    description: '按西金大厝实拍布置三个入口，低矮石栏沿着门前的平台延伸，墙角红砖泛白。位置按梯田和后排古厝的关系推定。',
  },
  {
    id: 'H12', x: 135.1, z: 79.3, w: 30, d: 19, yaw: -0.646,
    name: '北坡林下大厝', reference: '清新眉山实拍 10，北坡影像 (1259,948)',
    source: audit, confidence: '位置待核',
    description: '按建南居样式模拟。灰绿石裙上砌红砖墙，主门廊有彩绘和垂花。照片可见门前石埕与成对石柱，未见完整后进。',
  },
  {
    id: 'H13', x: 74.8, z: -35.2, w: 20, d: 18, yaw: -0.82,
    name: '坡路南侧小院', reference: '南安市历史建筑名录第 8 项，卫星影像 (367,119)',
    source: nanan, confidence: '位置待核',
    description: '借此处的灰瓦院落模拟西庚大厝。现有资料只能核实上训的门牌和建造年代范围，房屋朝向和立面细节按相邻院落推定。',
  },
  {
    id: 'H14', x: 100.1, z: -16.3, w: 24, d: 15, yaw: -1.012,
    name: '坡路上层小厝', reference: '北坡影像 (1140,1088)',
    source: hill, confidence: '影像推定',
    description: '沿着山路向北的第二组屋顶。院口偏窄，前坡与后坡相接，临谷一侧紧挨下行小径，门窗样式待核。',
  },
  {
    id: 'H15', x: -87.4, z: -127.3, w: 16, d: 15, yaw: -0.75,
    name: '田头拱廊屋', reference: '清新眉山实拍 12，卫星影像 (382,444)',
    source: audit, confidence: '位置待核',
    description: '借八角楼的五道砖拱与端部侧拱复原。照片可见一层，右侧石墙上排列四个直棂窗，屋角由斜砌石块托起。位置按坡脚方屋推定。',
  },
  {
    id: 'H16', x: 20.2, z: -275.7, w: 24, d: 15, yaw: -1.623,
    name: '上坡双顶屋', reference: '清新眉山实拍 13，卫星影像 (34,422)',
    source: audit, confidence: '位置待核',
    description: '依雨伞厝背面实拍模拟。两片四坡瓦顶一高一低，后墙石基上有窄通风孔，檐下留出山巷。正门方向和相邻建筑尚待核实。',
  },
  {
    id: 'H17', x: 0.8, z: -297.7, w: 19, d: 18, yaw: -0.314,
    name: '坡口两进厝', reference: '福建省文保名录第 155 项，卫星影像 (18,471)',
    source: prov, confidence: '位置待核',
    description: '参照石碣大厝模拟两进合院。屋顶中部可见狭长天井，与北面的坡屋相隔一条窄巷。此处与档案中的石碣厝能否对应还需核实。',
  },
  {
    id: 'H18', x: 79.2, z: -357.1, w: 35, d: 19, yaw: -0.663,
    name: '高坡红顶廊楼', reference: '清新眉山实拍 15，西坡影像 (611,1434)',
    source: audit, confidence: '位置待核',
    description: '以永胜居为参考。前低后高，燕尾脊下有一排绿色直棂窗，左翼架在立柱上，红瓦二层外廊转向山谷。屋址按深灰主顶与红顶侧翼推定。',
  },
  {
    id:'H19',x:22.4,z:-235.9,w:19,d:16.5,yaw:-.750,
    name:'新厝角石墙院',reference:'海峡乡村远景、观山村简介、卫星影像 (96,382)',
    source:'https://www.sohu.com/a/206721335_508265',confidence:'厝名推定',
    description:'粉色楼房旁可见溪石、山石砌成的外墙和红砖窗套。石墙院可能是大墘居，门牌尚未确认。背墙开窗和天井按同类院落推演。',
  },
  {
    id:'H20',x:109,z:-396.1,w:35,d:19,yaw:-.995,
    name:'高坡西端长厝',reference:'西坡影像 (518,1426)',
    source:hill,confidence:'影像推定',
    description:'高坡背面的长条瓦顶。院落范围与方向参照卫星影像，厝名未确认。山墙、两翼和前埕采用邻近民居的做法。',
  },
  {
    id:'H21',x:-23,z:-325.6,w:29,d:16,yaw:-1.117,
    name:'上坡路弯院',reference:'西坡影像 (765,1556)',
    source:hill,confidence:'影像推定',
    description:'上坡路转弯处的灰瓦院落，屋面窄而长，前后两进间留有小天井。屋名、立面和内部分隔待实拍确认。',
  },
  {
    id:'H22',x:-103.6,z:-416.2,w:32,d:20,yaw:-.698,
    name:'西南梯田院',reference:'西坡影像 (700,1759)',
    source:hill,confidence:'影像推定',
    description:'梯田边的独立院落。按影像可辨屋顶范围替换此处的简化楼块，檐口、门窗和内部格局取自村内同类建筑，厝名待核。',
  },
];
