// World cameras are in metres. Keep the same temple plans, entrance
// points and terrain as the 100 m edition. Near views aim past the roof.
const views=[
  {scale:.33,face:90.69,z:5.3,half:[86.2,5.1,33],base:[43,2,27],height:'33 米 · 含台基',
    note:'普陀山南海观音。金身、仰莲与石台按 18、2、13 米取比例。正面三座拱门，右手施无畏印，左手托法轮。'},
  {scale:.48,face:66.1,z:4.26,half:[77.36,3.62,61],base:[23.17,11.32,48],height:'48 米 · 含象座',
    note:'峨眉山金顶十方普贤。十首分三层，正面舒坐持如意，背面盘膝结定印，下有四方六牙象。'},
  {scale:.99,face:92.9,z:1.34,half:[79.24,5.78,55],base:[11.8,6.39,33],height:'99 米 · 含莲台',
    note:'九华山大愿地藏。右手持杖，左掌托珠。总高取至颅顶，杖首另计。'},
  {scale:.117,face:76.49,z:.68,half:[71.2,2.3,37.1],base:[39.3,14.61,52],height:'约 9.87 米 · 含青狮',
    note:'五台山殊像寺文殊。垂眸骑青狮，斜持如意，足下有小莲座，身后有火焰背光。'}
];
export function mountainPortraits(h,p){
  const j=p.kind,s=views[j],a=s.scale;
  const pivot=(x,y,z)=>p.at(x*a,y*a+.082,z*a-26);
  const portrait=(y,z,size,az=.165,alt=.025,fov=39)=>{
    const d=size/(2*Math.tan(fov*Math.PI/360));
    const eye=pivot(Math.sin(az)*Math.cos(alt)*d,y+Math.sin(alt)*d,z+Math.cos(alt)*Math.cos(az)*d);
    return [eye,pivot(0,y,z),fov];
  };
  const f=[16.06,17.42,24.19,14.31][j],y=j===2?57.8:51.61;
  h.reference=true;
  h.confidence=p.dir+'境 · '+s.height;
  h.description=s.note+' 根据实拍推形，寺院和山体为游戏布局。';
  h.figure=[
    portrait(y,j===0?7:1,j===2?154:143,j===2?.33:.561,.132,54),
    portrait(...s.half,.175,-.024,44),
    portrait(s.face,s.z,f,.196,-.042,31),
    portrait(s.face,s.z,f*1.17,j===1?.706:1.187,-.081,33),
    portrait(y,0,j===2?156:144,Math.PI+.266,.143,55),
    portrait(...s.base,.333,.173,43),
    ...(j===2?[portrait(63.16,12.65,17.84,.158,.09,34)]:[])
  ];
}
