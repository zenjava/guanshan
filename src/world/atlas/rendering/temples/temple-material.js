import * as T from 'three';
import {tiles} from '../../../graphics/surfaces.js';
import {kit,painted,randFor} from '../statues/mesh.js';

// Local metre-scale UVs keep the same stone grain across all four summits.
// Only the visited sanctuary asks for the three generated tile/sign textures.
let materials;
function surface(id,scale,n=.34){
  return painted({map:tiles[id],color:new T.Color(...scale),normalMap:tiles[id+'-n']||null,
    normalScale:new T.Vector2(n,n)});
}
function texture(canvas,repeat=false){
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=4;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}
function tileSkin(){
  const el=document.createElement('canvas');el.width=el.height=512;
  const ctx=el.getContext('2d'),rng=randFor(1959);
  // Paired cover and pan tiles. A course casts a tiny shadow on the one below.
  for(let i=0;i<8;i++)for(let j=0;j<8;j++){
    const x=i*64,y=j*64,k=.91+.09*rng();
    const edge=ctx.createLinearGradient(x,0,x+64,0);
    for(const [a,b] of [[0,105],[.082,129],[.16,214],[.35,249],[.46,220],[.53,179],[.61,94],[.69,174],[.8,205],[1,105]]){
      const g=b*k|0;edge.addColorStop(a,'rgb('+g+','+g+','+g+')');
    }
    ctx.fillStyle=edge;ctx.fillRect(x,y,64,64);
    ctx.fillStyle='rgba(0,0,0,.38)';ctx.fillRect(x,y,64,5);
    ctx.fillStyle='rgba(255,255,255,.44)';ctx.fillRect(x,y+60,64,3);
    ctx.fillStyle='rgba(0,0,0,.24)';ctx.fillRect(x+32,y+25,23,3);
  }
  const map=texture(el,true);
  return painted({map,bumpMap:map,bumpScale:.025,roughness:.51,color:new T.Color(1.34,1.31,1.27)});
}
function details(){
  return materials??={
    stone:surface('granite',[2.98,3.76,5.28]),
    pave:surface('pavers',[1.99,2.32,2.68],.4),
    color:surface('stain',[2.27,2.49,2.74],.22),
    roof:tileSkin(),
    needles:painted({map:tiles.pine_tree_01,alphaMap:tiles['pine_tree_01-alpha'],
      alphaTest:.35,color:new T.Color(1.32,1.61,1.07)})};
}

const plaques=new Map();
// Foguang does not use Jiuhua's motto. Turn that strip of the same atlas
// on its side for two dated extracts, with shadows inside the strokes.
function sutraNames(g){
  const rng=randFor(857);
  const records=[
    ['大中十一年十月石幢立','女弟子佛殿主寧公遇'],
    ['唐乾符四年歲次丁酉','佛頂陀羅尼經一卷']
  ];
  g.save();
  g.translate(1018,871);g.rotate(Math.PI*.5);
  g.fillStyle='#aaa18e';g.fillRect(0,0,147,502);
  for(let j=0;j<2700;j++){
    g.fillStyle=j%3?'rgba(81,70,50,.11)':'rgba(238,222,186,.31)';
    g.fillRect(147*rng(),502*rng(),.46+rng()*1.75,.66+rng()*2.8);
  }
  g.font='bold 26px "STKaiti","Kaiti SC","KaiTi","Noto Serif CJK SC",serif';
  records.forEach((columns,i)=>columns.forEach((name,j)=>{
    const x=i*75+51-j*30;
    for(let k=0;k<name.length;k++){
      const y=54+35*k+j*39;
      g.fillStyle='#d4cdbb';g.fillText(name[k],x+.6,y+1.5);
      g.fillStyle='#655d4f';g.fillText(name[k],x,y);
    }
  }));
  g.restore();
}
// A single atlas carries the carved name board, door panels, straight lattice
// windows and the coloured cloud frieze. It ships with the offline scene.
function inscription(title){
  if(plaques.has(title))return plaques.get(title);
  const el=document.createElement('canvas');el.width=el.height=1024;
  const g=el.getContext('2d'),gold='#edc06b',ink='#162f32';
  const stroke=(x,y,w,h,c,l)=>{g.strokeStyle=c;g.lineWidth=l;g.strokeRect(x,y,w,h)};
  g.fillStyle=ink;g.fillRect(0,0,1024,1024);
  stroke(10,10,1004,230,'#9a541e',14);stroke(18,18,988,214,gold,4);stroke(31,30,962,189,'#9a7134',3);
  g.font='bold 169px "STKaiti","Kaiti SC","KaiTi","Noto Serif CJK SC",serif';
  g.textBaseline='middle';g.textAlign='center';
  for(let j=0;j<title.length;j++){
    const x=512+(title.length-1-2*j)*(title.length===5?84:104);
    g.fillStyle='#9d4a1b';g.fillText(title[j],x+2,136);
    g.fillStyle='#ffdf8b';g.fillText(title[j],x,131);
  }
  const door=g.createLinearGradient(0,255,0,862);
  door.addColorStop(0,'#431418');door.addColorStop(.83,'#9a3022');door.addColorStop(1,'#6b2517');
  g.fillStyle=door;g.fillRect(0,252,510,609);
  for(let i=0;i<2;i++){
    const x=i*250+10;
    stroke(x,257,237,593,'#461a15',14);stroke(x+9,264,218,578,'#b86629',4);
    for(let col=0;col<5;col++)for(let row=0;row<9;row++){
      const u=x+36+40*col,v=303+61*row;
      if((row===4||row===5)&&col===(i?0:4))continue;
      g.fillStyle='#522313';g.beginPath();g.arc(u,v+3,8,0,2*Math.PI);g.fill();
      g.fillStyle='#c88731';g.beginPath();g.arc(u,v,7,0,2*Math.PI);g.fill();
      g.fillStyle=gold;g.beginPath();g.arc(u-2,v-1,4,0,2*Math.PI);g.fill();
    }
  }
  g.fillStyle='#301f1e';g.fillRect(513,251,511,609);
  for(let i=0;i<17;i++){
    const x=525+i*30;g.fillStyle='#925037';g.fillRect(x,264,10,572);
    g.fillStyle='#d28451';g.fillRect(x,264,2,572);
  }
  for(const y of [261,329,770,830]){
    g.fillStyle='#914026';g.fillRect(518,y,502,12);
    g.fillStyle='#cb763d';g.fillRect(519,y,502,3);
  }
  stroke(522,260,490,583,'#894834',15);
  stroke(8,872,1008,144,'#943f25',12);stroke(18,880,988,125,gold,4);
  for(let i=0;i<8;i++){
    const x=i*124+77;
    for(let j=0;j<7;j++){
      const a=j*Math.PI*2/7;
      g.beginPath();g.ellipse(x+22*Math.sin(a),942+22*Math.cos(a),8,20,-a,0,2*Math.PI);
      g.fillStyle=i%2?'#367b72':'#2d676f';g.fill();g.lineWidth=2;g.strokeStyle=gold;g.stroke();
    }
    g.beginPath();g.arc(x,942,11,0,2*Math.PI);g.fillStyle=gold;g.fill();
  }
  if(title==='肉身寶殿'){
    g.fillStyle='#321e17';g.fillRect(511,866,512,158);
    stroke(519,875,498,141,'#ad733a',8);stroke(529,885,478,121,gold,2);
    g.font='bold 85px "STKaiti","Kaiti SC","KaiTi","Noto Serif CJK SC",serif';
    g.fillStyle='#f4ce85';g.fillText('山一第南東',768,954);
  }
  if(title==='佛光寺')sutraNames(g);
  const mat=new T.MeshStandardMaterial({map:texture(el),roughness:.68,side:T.DoubleSide});
  plaques.set(title,mat);
  return mat;
}

const regions={board:[3,3,1020,246],door:[4,256,505,853],window:[518,256,1019,853],
  frieze:[5,870,509,1018],motto:[515,870,1019,1019],
  dazhong:[519,875,1015,939],qianfu:[519,950,1015,1014]};
function panels(parent,title){
  const pos=[],uv=[],indices=[];
  function panel(type,x,y,z,w,h,turn=0,lean=0){
    const k=pos.length/3,[u,v,r,b]=regions[type];
    const dx=Math.cos(turn)*w/2,dz=-Math.sin(turn)*w/2;
    for(const sy of [-1,1])for(const sx of [-1,1]){
      if(lean){
        pos.push(x+sx*dx+sy*lean*Math.sin(turn),y+sy*h/2,z+sx*dz+sy*lean*Math.cos(turn));
        uv.push((sy===1?r:u)/1024,1-(sx===1?b:v)/1024);
      }else{
        pos.push(x+sx*dx,y+sy*h/2,z+sx*dz);
        uv.push((sx===1?r:u)/1024,1-(sy===1?v:b)/1024);
      }
    }
    indices.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  function finish(){
    const g=new T.BufferGeometry();g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.computeVertexNormals();
    const m=new T.Mesh(g,inscription(title));m.name=title+' · 题匾与槅扇';m.receiveShadow=true;parent.add(m);
  }
  return {panel,finish};
}

let distant;
export function craft(parent,detail,title,kind){
  const stone=kit(),color=detail?kit():stone,pave=detail?kit():stone;
  const roof=detail?kit():stone,needles=detail?kit():null;
  const courses=[];
  const ink=detail?panels(parent,title):null;
  function finish(){
    if(!detail){stone.make(distant??=painted(),title+' · 石寺远影',parent);return}
    const m=details();
    for(const [bucket,name] of [[stone,'stone'],[color,'color'],[pave,'pave'],[roof,'roof'],[needles,'needles']]){
      const batch=bucket.make(m[name],title+' · '+name,parent);
      if(batch){
        batch.receiveShadow=true;
        batch.castShadow=name!=='pave'&&name!=='needles';
      }
      if(batch&&name==='roof'){
        // Planar tile rows stop at the diagonal hip rather than squeezing
        // into a single point there. V measures the curved distance uphill.
        const tc=batch.geometry.attributes.uv;
        let at=0;
        for(const {cols,rows} of courses)for(const [width,distance] of rows){
          for(let i=0;i<=cols;i++,at++){
            const across=(i/cols-.5)*width;
            tc.setXY(at,across/(8*.336),distance/(8*.289));
          }
        }
      }
      if(batch&&name==='needles'){
        // Narrow UV island of the project's scanned pine branch.
        const tc=batch.geometry.attributes.uv;
        for(let i=0;i<tc.count;i++){
          const j=i%6>>1,k=i%2===0?-1:1;
          tc.setXY(i,([139,130,121][j]+k*[28,95,91][j])/1024,1-[448,221,33][j]/1024);
        }
      }
    }
    ink.finish();
  }
  return {stone,color,pave,roof,courses,needles,panel:ink?.panel,finish,kind,detail,rng:randFor(2851+kind)};
}
