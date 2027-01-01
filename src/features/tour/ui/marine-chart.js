import {islands,radial,outer,globalPoint,islandPoint,shore} from '../../../world/ocean/domain/geography.js';
import {berths,deckPoint,flightDeck} from '../../../world/ocean/domain/berths.js';
import {marineLanding,seaStateLabel} from '../domain/marine-landing.js';
const {cos,sin,PI,min,round,hypot}=Math;
const colors=[[0,99,198,183],[200,48,158,164],[1750,29,117,143],[3850,23,76,110],[4800,16,57,89],[8000,8,28,63]];
export function marineChart({layout,surface,terrain,ocean,geo,screen,getScale,view,setPin}){
 const el=(type,id,par)=>{const a=document.createElement(type);a.id=id;par.append(a);return a};
 const wrap=el('div','blue-labels',layout),layer=el('canvas','depth-map',layout);
 const css=el('style','ocean-drop-css',layout);
 css.textContent=`
 #jump-map{background:none}
 #blue-labels,#depth-map{position:absolute;inset:0;pointer-events:none;width:100%;height:100%;overflow:hidden}
 #depth-map{z-index:-1}
 #blue-labels button[hidden],#depth-map[hidden],#blue-labels[hidden]{display:none!important}
 #jump-map #marine-list{display:block;margin-top:13px;pointer-events:auto;max-width:100%;border:1px solid #8ac7cd75;color:#ddf4e9;border-radius:5px;background:#143b45;width:100%;padding:7px;font:13px system-ui}
 #depth-info option{background:#143b45}
 #depth-info p{white-space:nowrap}
 #jump-map #depth-info{width:218px}
 #jump-map.marine #jump-surface{background:none}
 #jump-map .map-tools,#jump-map .map-top,#jump-map .map-bottom{z-index:4}
 #jump-map .map-tools{gap:6px}
 #jump-map .map-tools button{min-height:clamp(28px,5.6vh,40px)}
 #blue-labels button{position:absolute;pointer-events:auto;transform:translate(-50%,-50%);font:500 13px system-ui;color:#f4f4dc;text-shadow:0 1px 3px #001d2b;white-space:nowrap;min-height:26px;background:#0a283477;border-radius:16px;padding:3px 9px;cursor:pointer}
 #blue-labels button:hover,#blue-labels .marked{color:#142c3b;background:#f0dba9;text-shadow:none}
 #jump-map #jump-sea,#jump-map #jump-fleet{border:1px solid #8ad9d5b0;color:#bbf8ef}
 #jump-map #depth-info{position:absolute;top:17%;left:var(--gap);color:#d9eae9;background:#081f2ccd;border:1px solid #c3eee333;border-radius:12px;padding:18px;width:218px;pointer-events:none}
 #depth-info strong{font:24px brush,serif;color:#faeac5}#depth-info em{font:13px system-ui;color:#9dded8;display:block;margin:6px 0}
 #depth-info p{font:13px/1.75 system-ui;margin:11px 0}#depth-info i{display:block;height:6px;background:linear-gradient(90deg,#63c6b7,#309ea4 4%,#1d758f 22%,#174c6e 48%,#103959 60%,#081c3f);border-radius:4px}
 #depth-info small{display:flex;justify-content:space-between;font:11px system-ui;margin-top:4px}
 #jump-map #jump-readout{white-space:normal;text-align:center}
 @media(max-width:800px),(max-height:560px){#jump-map #depth-info{width:166px;padding:6px 10px;top:82px;max-width:72vw}#depth-info strong,#depth-info i,#depth-info small{display:none}#depth-info p,#depth-info em{margin:0;font-size:11px}#jump-map #marine-list{font-size:12px;padding:4px;margin-top:4px}#jump-map #blue-labels button{font-size:12px;padding:2px 6px}#jump-map .map-tools{gap:3px}#jump-map .map-tools button{min-height:30px}#jump-map #jump-bar{bottom:135px}}
 @media(max-height:540px){#jump-map #depth-info{display:none}#jump-map .map-tools{flex-direction:row;flex-wrap:wrap;left:12px;top:62px;justify-content:center;transform:none}#jump-map #jump-bar{bottom:85px}}
 `;
 const box=el('div','depth-info',layout),info=el('div','point-summary',box);
 const listBox=el('select','marine-list',box);listBox.setAttribute('aria-label','选择海洋落点');
 const boats=berths.map(v=>({ship:v.i,get x(){return terrain.pointFor(v.i).x},get z(){return terrain.pointFor(v.i).z},name:v.name,key:'deck'+v.i}));
 const locations=[{...radial(3969),name:'白沙湾',key:'sand'},{...radial(30000),name:'海沟',key:'trench'},{...radial(4150),name:'珊瑚礁',key:'reef'},...islands.map((o,i)=>({...o,key:'island'+i}))];
 listBox.innerHTML='<option value="">选择海洋落点</option><optgroup label="海岸与海域">'+locations.slice(0,3).map(p=>'<option value="'+p.key+'">'+p.name+'</option>').join('')+'</optgroup><optgroup label="舰艇甲板">'+boats.map(p=>'<option value="'+p.key+'">'+p.name+'</option>').join('')+'</optgroup><optgroup label="群岛">'+locations.slice(3).map(p=>'<option value="'+p.key+'">'+p.name+'</option>').join('')+'</optgroup>';
 listBox.onchange=()=>{const dest=[...locations,...boats].find(p=>p.key===listBox.value);if(!dest)return;
 view(dest.x,dest.z,dest.ship!=null?1100:dest.scale?Math.max(2200,dest.scale*4.3):1450);setPin(dest.x,dest.z);surface.focus({preventScroll:true});listBox.value=''};
 const group={get x(){return berths[0].x},get z(){return berths[0].z},name:'福建舰编队',key:'fleet'};
 const pins=[group,...boats,...locations].map(item=>{
  const el=document.createElement('button');wrap.append(el);el.textContent=item.name;el.dataset.ocean=item.key;
  el.onclick=()=>{if(item===group)return focusFleet();setPin(item.x,item.z);surface.focus({preventScroll:true})};
  return Object.assign(item,{el})
 });
 function focusFleet(){view(group.x,group.z,1150);setPin(boats[0].x,boats[0].z)}
 function focusSea(){const p=globalPoint(13600,10700);view(p.x,p.z,27000)}
 const base=document.createElement('canvas'),side=760;let ready=false;
 function bathymetry(){
  base.width=base.height=side;const c=base.getContext('2d'),pic=c.createImageData(side,side);
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
   const e=(x+.5)*outer/side,s=(y+.5)*outer/side;
   if(hypot(e,s)>outer||hypot(e,s)<terrain.radius)continue;
   const p=globalPoint(e,s),d=geo.seaLevel-geo.bed(p.x,p.z),o=(y*side+x)*4;
   let j=1;while(j<colors.length-1&&colors[j][0]<d)j++;
   const l=colors[j-1],r=colors[j],a=(d-l[0])/(r[0]-l[0]);
   for(let k=0;k<3;k++)pic.data[o+k]=d<=0?[179,167,114][k]:l[k+1]+(r[k+1]-l[k+1])*a+(d>640&&d%500<25?9:0);
   pic.data[o+3]=255
  }
  c.putImageData(pic,0,0);ready=true
 }
 const read=(x,z)=>marineLanding(x,z,terrain,geo,ocean.status(),locations);
 function draw(center,scale,chosen){
  const w=innerWidth,h=innerHeight,k=getScale(),origin=screen(0,0).clone(),r=outer/k;
  const enabled=origin.x<w&&origin.y<h&&origin.x+r>0&&origin.y+r>0&&hypot(w-origin.x,h-origin.y)>terrain.radius/k;
  layout.classList.toggle('marine',enabled);wrap.hidden=layer.hidden=box.hidden=!enabled;
  if(!enabled)return false;
  if(!ready)bathymetry();
  const dpr=min(2,devicePixelRatio);layer.width=round(w*dpr);layer.height=round(h*dpr);
  const c=layer.getContext('2d');c.scale(dpr,dpr);
  c.fillStyle='#0d201e';c.beginPath();c.rect(0,0,w,h);c.arc(origin.x,origin.y,terrain.radius/k,0,2*PI);c.fill('evenodd');
  c.save();c.beginPath();c.moveTo(origin.x,origin.y);c.arc(origin.x,origin.y,r,0,PI/2);c.closePath();c.clip();
  c.drawImage(base,origin.x,origin.y,r,r);c.restore();
  const px=(x,z)=>{const p=screen(x,z);return [p.x,p.y]};
  const path=(pts,fill,stroke,line=1)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}};
  const arc=d=>Array.from({length:201},(_,j)=>[origin.x+d/k*cos(j*PI/400),origin.y+d/k*sin(j*PI/400)]);
  path([...arc(terrain.radius),...arc(outer).reverse()],null,'#5f8787');
  c.save();c.clip();

  path([...arc(terrain.radius),...arc(shore).reverse()],'#e6cb92','#fff1b9',1.35);
  for(const o of islands){
   const x=origin.x+o.e/k,y=origin.y+o.s/k,a=o.scale/k;
   if(x< -a*2||y< -a*2||x>w+a*2||y>h+a*2)continue;
   for(const [u,color] of [[1.19,'#70c5beb0'],[1,'#eed89d'],[.90,'#7caa76'],[.63,'#477c61'],[.28,'#3a6b59']])path(Array.from({length:120},(_,i)=>{const p=islandPoint(o,PI*i/60,u);return px(p.x,p.z)}),color,null);
  }
  const step=[50,100,500,1000,2000,5000,10000].find(s=>s/k>75)||10000;
  c.strokeStyle='#d8ede71a';c.lineWidth=1;c.beginPath();
  for(let x=origin.x%(step/k);x<w;x+=step/k){c.moveTo(x,0);c.lineTo(x,h)}
  for(let y=origin.y%(step/k);y<h;y+=step/k){c.moveTo(0,y);c.lineTo(w,y)}
  c.stroke();
  if(scale<4300)for(const v of berths){
   const pts=v.i===0?flightDeck:[[-v.b,-v.length*.48],[v.b,-v.length*.48],[v.b,v.length*.26],[0,v.length*.5],[-v.b,v.length*.26]];
   path(pts.map(([x,z])=>{const p=deckPoint(v,x,z);return px(p.x,p.z)}),'#a3b8ba','#eff5ed');
  }
  c.restore();
  if(scale>11000){c.textAlign='center';c.font='14px system-ui';c.fillStyle='#fff1be';c.shadowColor='#0c2327';c.shadowBlur=4;c.fillText('观山村',origin.x,origin.y-22);c.shadowBlur=0}
  const list=[],small=w<800||h<560;
  for(const p of pins){
   const [x,y]=px(p.x,p.z);p.el.hidden=true;
   if(x<5||y<0||x>w||y>h||p.key==='fleet'&&scale<4300||p.ship!=null&&scale>=4300)continue;
   c.beginPath();c.arc(x,y,p.ship!=null?4:3.2,0,Math.PI*2);c.fillStyle='#ffe297';c.fill();c.strokeStyle='#253844';c.lineWidth=1.5;c.stroke();
   if(scale>32000&&(p.key==='reef'||p.scale<190))continue;
   const width=p.name.length*13+20;
   for(const [dx,dy] of [[0,p.ship!=null?29:-25],[0,p.ship!=null?-28:25],[width/2+11,0],[-width/2-11,0],[0,49],[0,-49]]){
    const X=x+dx,Y=y+dy;
    if(X<width/2+8||X>w-width/2-74||Y<(small?127:85)||Y>h-(small?135:91)||(!small&&X<239&&Y<h*.17+202)||list.some(([a,b,c])=>Math.abs(a-X)<(width+c)*.5+4&&Math.abs(b-Y)<31))continue;
    list.push([X,Y,width]);p.el.hidden=false;p.el.style.left=X+'px';p.el.style.top=Y+'px';p.el.classList.toggle('marked',!!chosen&&hypot(chosen.x-p.x,chosen.y-p.z)<2);
    c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle='#ffebad9c';c.lineWidth=1;c.stroke();break
   }
  }
  const st=ocean.status(),item=chosen&&read(chosen.x,chosen.y);
  info.innerHTML='<strong>'+(item?.name||'东南远海')+'</strong><em>'+(item?.type||''+islands.length+' 座岛屿　'+boats.length+' 艘舰艇')+'</em><p>'+seaStateLabel(st)+'<br>有效波高 '+st.hs.toFixed(2)+' m<br>潮位 '+(st.tide>=0?'+':'')+st.tide.toFixed(2)+' m'+(item?.depth?'<br>平均海面下 '+round(item.datumDepth)+' m':'')+'</p><i></i><small><span>浅滩</span><span>4 km</span><span>8 km</span></small>';
  return scale>11000;
 }
 return {draw,read,focusFleet,focusSea}
}
