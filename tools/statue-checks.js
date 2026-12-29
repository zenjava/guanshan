import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as T from 'three';
const output=document.querySelector('pre');
const reference=new URLSearchParams(location.search).has('reference');
const loader=new GLTFLoader();
const require=(condition,msg)=>{if(!condition)throw Error(msg)};
// Parts are exported with a shared vertex stream per node. Accumulate both
// material ranges. A watertight seam uses each undirected edge exactly twice
// in opposite directions. No coordinate tolerance hides a split or T-joint.
function checkDayuan(parts){
  const byTitle=s=>[...parts.keys()].find(p=>p.name.includes(s));
  const shells=['内衣与颈胸','袈裟前襟','袈裟披肩','袈裟左袖','袈裟右袖'];
  let edges=0,open=0,wrong=0,fan=0;
  for(const name of [...shells,'托珠左手','摩尼宝珠']){
    const node=byTitle(name);
    require(node,'地藏缺少'+name);
    const uses=new Map();
    node.traverse(o=>{
      if(!o.geometry)return;
      const vertices=o.geometry.attributes.position.count;
      const ix=o.geometry.index.array;
      for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
        const a=ix[i+j],b=ix[i+(j+1)%3];
        require(a!==b,name+' 零长边');
        const k=Math.min(a,b)*vertices+Math.max(a,b);
        uses.set(k,(uses.get(k)||0)+16+(a<b?1:-1));
      }
    });
    for(const u of uses.values()){
      if(u<20)open++;
      else if(u>40)fan++;
      else if(u!==32)wrong++;
    }
    if(shells.includes(name))edges+=uses.size;
    else output.textContent+=name+'　'+uses.size+' 条边，累计异常 '+(open+wrong+fan)+'\n';
  }
  output.textContent+='地藏衣料　'+shells.length+' 组　'+edges+' 条边　敞边 '+open+'　方向错误 '+wrong+'　多重边 '+fan+'\n';
  require(open+wrong+fan===0,'地藏衣缝');
  const pearl=byTitle('摩尼宝珠'),palm=byTitle('托珠左手'),staff=byTitle('持杖右手');
  require(pearl&&palm&&staff,'双手与明珠需独立可编辑');
  const box=new T.Box3().setFromObject(pearl);
  const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());
  const r=size.y/2;
  require(Math.abs(size.x-size.y)+Math.abs(size.z-size.y)<.015&&(reference?r>2.39&&r<2.57:r>2.86&&r<3.05),'明珠形体');
  require(new T.Box3().setFromObject(staff).max.x<center.x&&new T.Box3().setFromObject(palm).max.x>center.x,'左右手');
  const q=new T.Vector3();let low=Infinity,side=Infinity;
  palm.traverse(o=>{
    if(!o.geometry)return;
    const pos=o.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      q.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).sub(center);
      const d=q.length()-r;
      if(q.z>r*.68&&q.y>-r*.4)side=Math.min(side,d);
      if(q.y<-r*.61)low=Math.min(low,d);
    }
  });
  output.textContent+='明珠直径 '+(2*r).toFixed(2)+' m　下托接触 '+low.toFixed(3)+' m　拇指接触 '+side.toFixed(3)+' m\n';
  require(Math.abs(low)<.007&&Math.abs(side)<.007,'手掌、拇指需接触明珠，检查悬空或深穿');
}
async function measure(){
  for(const id of ['putuo','wutai','jiuhua','emei']){
    const glb=await loader.loadAsync('/statue/'+(reference?'reference/':'')+id+'.glb');
    const bounds=new T.Box3().setFromObject(glb.scene);
    // GLTFLoader splits a mesh with several material primitives into
    // children. Count the editable glTF nodes and verify all their faces.
    const faces=new Set(),counts=new Map();let triangles=0,draws=0,zeroNormals=0;
    const body=glb.scene.getObjectByName('金身');
    require(body,id+' 缺金身');
    const size=new T.Box3().setFromObject(body);
    const height={putuo:33,wutai:9.87,jiuhua:99,emei:48}[id];
    if(reference){
      require(Math.abs(size.max.y-height)<.07,id+' 参考高度 '+size.max.y);
      require(bounds.min.y>-.08&&bounds.min.y<.1,id+' 底面 '+bounds.min.y);
      if(id==='jiuhua')require(Math.abs(size.min.y-15)<.01,'地藏莲座高度');
      if(id==='putuo')require(Math.abs(size.min.y-15)<.01,'观音基座和莲座高度');
      if(id==='emei'||id==='wutai')require(size.min.y/height>.214&&size.min.y/height<.66,'坐姿下界');
      require(bounds.max.x-bounds.min.x<height*1.14&&bounds.max.z-bounds.min.z<height*1.14,'造像外包尺寸异常');
    }else require(Math.abs(size.min.y-12)<.001&&Math.abs(size.max.y-112)<.001,id+' 金身实测高度 '+size.min.y+' ～ '+size.max.y);
    const materials=new Set();
    glb.scene.traverse(m=>{
      if(!m.geometry)return;
      const {position,normal,color}=m.geometry.attributes;
      const index=m.geometry.index;
      require(color&&normal&&color.count===position.count&&normal.count===position.count,id+' 颜色和法线');
      require(index&&index.count%3===0,id+' 索引');
      const mat=Array.isArray(m.material)?m.material:[m.material];
      for(const entry of mat)materials.add(entry);
      let p=m;
      while(p&&!p.userData.role)p=p.parent;
      require(p&&p.userData.triangles>0,id+' 缺少可编辑组件 '+m.name);
      counts.set(p,(counts.get(p)||0)+index.count/3);
      if(p.userData.role==='part'&&p.name.includes('头面'))faces.add(p);
      for(let i=0;i<position.count;i++){
        require(Number.isFinite(position.getX(i)+position.getY(i)+position.getZ(i)),id+' 顶点');
        const norm=normal.getX(i)**2+normal.getY(i)**2+normal.getZ(i)**2;
        if(!(norm>.976&&norm<1.024))zeroNormals++;
      }
      for(const a of index.array)require(a<position.count,id+' 无效索引');
      draws++;triangles+=index.count/3;
    });
    for(const [part,n] of counts)require(part.userData.triangles===n,id+part.name+' 三角面数错误');
    require(faces.size===(id==='emei'?10:1),id+' 头面'+[...faces].map(v=>v.name).join('/'));
    if(!reference)require(bounds.max.y>111.8&&bounds.min.y<1,'高度');
    if(id==='jiuhua')checkDayuan(counts);
    require(zeroNormals===0,id+' 法线 '+zeroNormals);
    output.textContent+=id+'　'+faces.size+' 个独立头面　'+draws+' 组　'+triangles+' 面　'+materials.size+' 种材质　'+bounds.min.y.toFixed(2)+' ～ '+bounds.max.y.toFixed(2)+' m\n';
    glb.scene.traverse(o=>o.geometry?.dispose());
    for(const m of materials)m.dispose();
  }
  document.title='四个 GLB 均已通过';output.textContent+=document.title;
}
measure().catch(e=>{document.title='GLB 核对异常';output.textContent+='失败 '+String(e)});
