// A small, hand-drawn landscape atlas. Positions are always in the same east
// and north axes as cartography.js. Only the callouts and motifs change scale.
import {eastX,eastZ,northX,northZ} from '../../../world/village/domain/site.js';
import {lake,falls,spring,springStart,springLip,inlet,waterway,shore} from '../../../world/water/domain/watershed.js';
import {cavern,torrent,ridge,sanctuaries,hydroSites} from '../../../world/atlas/application/sites.js';
import {flights,highWater,sourceX,joinX} from '../../../world/water/domain/highland.js';

const {min,max,round,PI,cos,sin}=Math;
const fmt=x=>Math.round(x*10)/10;
const xy=(x,y)=>fmt(x)+','+fmt(y);
const convert=({x,z})=>[x*eastX+z*eastZ,-x*northX-z*northZ];

// Normalised label positions, specified for wide, square and portrait
// compositions. Avoid placing long labels over the closely spaced markers.
const outer=[
  [ridge,'雪山 · 4,650 米雪道','snow',.211,.17, .165,.225, .185,.228],
  [sanctuaries[3],'文殊 · 佛光寺','gold',.627,.099, .679,.092, .607,.117],
  [sanctuaries[1],'普贤 · 万年寺','gold',.113,.501, .112,.597, .154,.576],
  [{id:'fanzai',name:'观山村',x:0,z:0,y:0},'番仔楼','home',.335,.361, .303,.364, .314,.415],
  [{id:'lake',name:'青潭',...lake},'水域 100 亩','aqua',.672,.33, .731,.357, .789,.352],
  [sanctuaries[0],'观音 · 普济寺','gold',.887,.492, .889,.597, .846,.576],
  [{...cavern,id:'cave'},'深 3,000 米','jasper',.237,.755, .275,.753, .243,.72],
  [{...flights[0],id:'high-fall',name:'第一叠'},'落差 192 米','aqua',.681,.56, .721,.479, .516,.68],
  [torrent,'海拔 1,200 米','aqua',.775,.733, .734,.751, .772,.746],
  [sanctuaries[2],'地藏 · 肉身宝殿','gold',.631,.917, .65,.915, .485,.889]
];
// Place the headwater marker *on* the channel even on the finest map.
const inner=[
  ['headwater','瀑顶山泉','山泉出涧',.841,.851,.834,.833,.843,.851],
  ['falls','溪源瀑布','水帘飞落',.83,.578,.838,.627,.819,.675],
  ['plunge','冲击潭','飞沫回旋',.34,.844,.271,.846,.22,.833],
  ['brook','石桥溪流','穿过观山村',.19,.574,.194,.584,.19,.592],
  ['inlet','溪流入潭','溪口浅滩',.217,.313,.238,.35,.203,.363],
  ['lake','青潭码头','垂钓与潜水',.727,.182,.781,.192,.816,.155]
];
const describe=([site,sub,tone,...label])=>({...site,sub,tone,label,point:convert(site)});
export const scenery=outer.map(describe);
export const river=inner.map(([id,name,sub,...label])=>{
  const site=hydroSites.find(s=>s.id===id);
  const {z}=id==='headwater'?spring(site.x):id==='brook'||id==='plunge'?waterway(site.x):site;
  return describe([{...site,z,name},sub,'aqua',...label]);
});

const motifs=`<defs>
  <radialGradient id="aw-light"><stop stop-color="#aac898" stop-opacity=".21"/><stop offset="1" stop-color="#59bc9f" stop-opacity="0"/></radialGradient>
  <radialGradient id="aw-gilt"><stop stop-color="#fcd693" stop-opacity=".22"/><stop offset="1" stop-color="#fcdd93" stop-opacity="0"/></radialGradient>
  <linearGradient id="aw-rock" x2="0" y2="1"><stop stop-color="#82b69d"/><stop offset=".28" stop-color="#438775"/><stop offset=".68" stop-color="#215950"/><stop offset="1" stop-color="#193b36" stop-opacity=".05"/></linearGradient>
  <linearGradient id="aw-face" x2=".8" y2=".8"><stop stop-color="#173535"/><stop offset="1" stop-color="#133a38" stop-opacity=".06"/></linearGradient>
  <linearGradient id="aw-snow" x2="0" y2="1"><stop stop-color="#fff7e3"/><stop offset=".34" stop-color="#b0d4cd"/><stop offset=".72" stop-color="#458a89"/><stop offset="1" stop-color="#2a6863" stop-opacity=".04"/></linearGradient>
  <linearGradient id="aw-water" x2=".66" y2=".76"><stop stop-color="#24575a"/><stop offset=".7" stop-color="#318c86"/><stop offset="1" stop-color="#79b9a6"/></linearGradient>
  <linearGradient id="aw-fall" x2="0" y2="1"><stop stop-color="#e2ffee"/><stop offset="1" stop-color="#69c9c2" stop-opacity=".2"/></linearGradient>
  <g id="aw-tower" fill="#152c2b" stroke="#f1d499" stroke-width="1.25">
    <path d="M-18 0h36m-32-3h28m-24-1v-15h20v15m-18-19v-11H8v11m-14-18v-10H6v10M0-66v13"/>
    <path d="M-21-23Q-12-20 0-32Q12-20 21-23L15-18H-15ZM-17-39Q-10-37 0-46Q10-37 17-39L12-35H-12ZM-14-53Q-8-50 0-60Q8-50 14-53L10-49H-10Z"/>
    <path d="M-3-5v-10h6v10M0-32v6M0-46v4" fill="#d7af62"/>
  </g>
  <g id="aw-hall" fill="#1c3833" stroke="#f2cf8b" stroke-width="1.15">
    <path d="M-29 0h58m-53-3h48m-43-2v-15h38v15M-13-22v-11h26v11M-18-45q2 4 6 3h24q4 1 6-3"/>
    <path d="M-31-23q9 5 19-6h24q10 11 19 6l-6 5h-50zM-25-34q8 4 13-8h24q5 11 13 8l-5 4h-40z"/>
    <path d="M-12-15v10m24 0v-10M-5-5v-9H5v9" fill="#e4b361"/>
  </g>
  <g id="aw-dome" fill="#203835" stroke="#edd094" stroke-width="1.25">
    <path d="M-24-1h48M-18-4v-21h36v21zm-2-24h40M-16-28a16 16 0 0 1 32 0M0-55v10M-18-28v-8m36 8v-8"/>
    <path d="M-12-4v-9a3 3 0 0 1 6 0v9m12 0v-9a3 3 0 0 1 6 0v9M-4-4v-13a4 4 0 0 1 8 0v13" fill="#f6cf80"/>
  </g>
  <g id="aw-house" stroke="#f2d9aa" stroke-width="1.33" fill="#7c4532">
    <path d="M-27-3V-31H19V-3L31-10V-35L19-31M-33-31h55l14-5-13-14h-41zm0 0l15-19m-10 32h47l12-5m-61 20h51l12-7M19-31L8-47h-25" />
    <path d="M-21-4v-8q3-6 6 0v8M-9-4v-8q3-6 6 0v8M3-4v-8q4-6 7 0v8M-21-20v-6h7v6M-8-20v-6h7v6M5-20v-6h7v6" fill="#efc375"/>
  </g>
  <g id="aw-pine" fill="#183f35" stroke="#9cb98b" stroke-width=".81">
    <path d="M0 0V-19M-8-7L-4-11H-6L-2-16H-4L0-23L4-16H2L6-11H4L8-7L1-8L0-7L-1-8Z"/>
  </g>
  <g id="aw-bird" stroke="#dac897" stroke-width="1.5" fill="none"><path d="M-14-4q10-1 14 6Q6-8 16-7"/></g>
  <g id="aw-cloud" fill="none" stroke="#b2d7be" stroke-width=".88">
    <path d="M-170 5h90q14 0 17-8q3-9-6-11c-8-2-9 8-2 7M-102 0h42q7 0 10-6c7-19 39-16 40 5h64m-124 12h193m-57-6h97m-169 12h85"/>
    <path d="M-45 3h23q9 0 7-8q-2-7-11-7"/>
  </g>
  <g id="aw-bridge" fill="#5a6654" stroke="#f6dc99" stroke-width="1.2">
    <path d="M-38 0l19-9h38l19 9h-13q-25-11-50 0zM-23-8v-9m10 9v-9m12 9v-9m12 9v-9m10 9v-9m-44 3h44"/>
  </g>
  <g id="aw-boat" fill="#69472d" stroke="#f8dfa3" stroke-width="1.3">
    <path d="M-32-3Q-18 1 0-2t30-3L20 3h-41zM-12-2q0-15 9-15h12q8 0 8 14M-3-17q8-1 8 14m16-5l-1-9m-2 3h6"/>
    <path d="M-36 6h47m6 0h16m-43 3h34"/>
  </g>
  <g id="aw-door" fill="#0a2726" stroke="#ffd684" stroke-width="1.1">
    <path d="M-30 0l3-18 12-13 20-3 16 9 8 25M-21 0l2-16 11-8h12l9 5 5 19M-32 1h68m-58 4h42" />
    <path d="M-10-1v-7m-1 0h2M7-1v-7m-1 0h2" stroke-width="2"/>
  </g>
</defs>`;
function use(id,x,y,s,opacity=1,rot=0){
  return `<use href="#aw-${id}" transform="translate(${xy(x,y)}) scale(${s.toFixed(2)}) rotate(${rot})" opacity="${opacity}"/>`;
}
function path(points,fill='none',stroke='none',sw=1,op=1){
  return `<path d="${points}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" opacity="${op}"/>`;
}
function glow(x,y,r,kind='light'){
  return `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r)}" fill="url(#aw-${kind})"/>`;
}

// Each ridge is an asymmetric ink wash. Follow the same crest for the
// illuminated skyline, the fluted faces and the streams of exposed rock.
function ridgeWash(seed,span,height,snow=false){
  const crest=t=>min(1,max(.01,Math.pow(Math.abs(t),.71)*
    (1+.155*sin(11*t+seed)+.082*sin(29*t-seed)+.093*cos(t*53+seed)+.038*cos(t*119))));
  const cut=(t,k=0)=>xy(span*(t+.093*sin(13*t+seed)*k),height*(crest(t)+(1-crest(t))*k));
  let line='M'+cut(-1),shadow='',light='';
  for(let i=1;i<=78;i++){
    const u=i/39-1;
    line+='L'+cut(u);
    const h=.55+.33*cos(31*u+seed);
    const stroke='M'+cut(u)+'L'+cut(u+.017,.082)+'L'+cut(u+.032,h*.5)+'L'+cut(u+.092,h)+'L'+cut(u+.018,h*.44)+'Z';
    if((i+seed)%4&&i>39)shadow+=stroke;
    else if(i%2)light+=stroke;
  }
  return path(line+'V'+fmt(height)+'H'+fmt(-span)+'Z',snow?'url(#aw-snow)':'url(#aw-rock)')+
    path('M0 0L'+cut(.28,.43)+'L'+cut(.08,.91)+'L'+cut(.51,.97)+'L'+cut(.74,.58)+'L'+cut(.68)+'L'+cut(.2)+'Z','url(#aw-face)')+
    path(shadow,'#0d3534','none',0,.42)+path(light,snow?'#effff0':'#afdbc1','none',0,.36)+
    path(line,'none',snow?'#f7f7ea':'#b9cc98',.87,.7);
}
function sceneMotifs(){
  let d='<defs>';
  for(let j=0;j<5;j++)d+=`<g id="aw-crest${j}">${ridgeWash(j+1,116,94,j===4)}</g>`;
  return d+'</defs>';
}
function peak(x,y,s,seed,kind){
  const snow=kind==='snow';
  let detail='';
  if(kind==='fall'){
    detail=path('M-8-10L-12 10L-7 21L-12 33L-5 58H12L6 31L9 15L4-10Z','url(#aw-fall)')+
      path('M-6-11Q-11 5-4 14L-7 25L-3 56M1-5L-1 9L2 20L-1 35L7 54M-11 51Q-8 42 1 49T9 53T20 57','none','#e1f7de',1.4,.78);
  }else if(kind&&!snow){
    detail=glow(0,-25,66,'gilt')+use(kind,0,-6,1.11);
  }
  for(let j=0;j<19;j++){
    const x=(j%2?-1:1)*(22+66*(.5+.5*cos(j*2.42+seed)));
    detail+=use('pine',x,15+Math.abs(x)*.49+13*cos(j*3),.41+.27*(.5+.5*sin(j*3)),.94);
  }
  return `<g transform="translate(${xy(x,y)}) scale(${s.toFixed(2)})">`+
    use(snow?'crest4':'crest'+seed%4,-59,-26,1.05,.58)+
    use(snow?'crest4':'crest'+(seed+1)%4,42,-44,.96,.74)+
    use(snow?'crest4':'crest'+(seed+3)%4,0,snow?-62:-17,1.1,.96)+
    detail+use('cloud',-8,52,.95,.48)+'</g>';
}
// Draw the actual channel centreline and use successive scaled copies of
// the measured shoreline as shallow-water isobaths. Mid-channel texture
// and banks are separated so the smallest curves remain legible.
function water(to,k,near){
  const course=(start,end,f,steps)=>{
    const coords=[];
    for(let i=0;i<=steps;i++){
      const x=start+(end-start)*i/steps;
      coords.push(to({x,z:f(x).z}));
    }
    return coords;
  };
  const line=points=>'M'+points.map(([x,y])=>xy(x,y)).join('L');
  const outline=r=>line(Array.from({length:106},(_,i)=>to(shore(i*PI*2/106,r))))+'Z';
  const trace=line([...course(sourceX,joinX,highWater,near?168:53),...course(springStart,springLip,spring,24),...course(falls.x,inlet.x,waterway,near?176:26)]);
  let out=path(trace,'none','#0b3936',near?10:4)+path(trace,'none','#70cfc8',near?5:2);
  if(near){
    const left=[],right=[];
    for(let i=0;i<=212;i++){
      const x=falls.x+(inlet.x-falls.x)*i/212,{z,w}=waterway(x);
      left.push(to({x,z:z-w}));right.push(to({x,z:z+w}));
    }
    out+=path(line([...left,...right.reverse()])+'Z','#62bcb0','#abdfb9',.84)+
       path(trace,'none','#cefff0',1.13)+path(outline(1.19),'none','#a1c9a8',.9,.37)+path(outline(1.09),'none','#b9cc98',.83,.51);
  }
  const [cx,cy]=to(lake);
  out+=glow(cx,cy,264*k)+path(outline(1),'url(#aw-water)','#b0eace',1.24);
  if(near){
    for(let i=1;i<=5;i++)out+=path(outline(1-.059*i),'none','#c3eece',.65,.44-.056*i);
    let waves='';
    for(let y=-92;y<=92;y+=15)for(let x=-90;x<90;x+=37){
      const dx=x+10*cos(x+y);
      if(Math.hypot(dx,y)>86)continue;
      const [sx,sy]=[cx+dx*k,cy+y*k];
      waves+='M'+xy(sx,sy)+'q'+xy(6*k,-3*k)+' '+xy(12*k,0)+'t'+xy(12*k,0);
    }
    out+=path(waves,'none','#e7f4cc',.99,.52)+use('boat',cx-44*k,cy+4*k,.69*k);
  }
  return out;
}

function background(w,h,to,k,near){
  const [cx,cy]=to({x:0,z:0}),brush=min(1.85,max(.49,min(w/815,h/508)));
  let base=glow(.49*w,.45*h,.58*w);
  if(!near){
    let lines='';
    for(let d=1000;d<=4000;d+=1000)lines+=`<circle cx="${cx}" cy="${cy}" r="${fmt(k*d)}"/>`;
    base+=`<g fill="none" stroke="#d9d09b" opacity=".23" stroke-width=".85" stroke-dasharray="2 5">${lines}<path d="M${xy(0,cy)}H${w}M${xy(cx,0)}V${h}"/></g>`;
  }
  // Low-contrast mountain chains carry the composition into the margins.
  for(let j=0;j<3;j++){
    const radius=(j===0?.245:.194)*w;
    for(let i=0;i<8;i++){
      const x=(i/7+.04*sin(i+3*j))*w;
      const y=h*(j*.39+.14+.127*sin(2*i+4*j));
      if(x>w*.27&&x<w*.73&&j===1)continue;
      base+=`<g transform="translate(${xy(x,y)}) scale(${(radius/116).toFixed(2)},${(h/461).toFixed(2)})">`+
        use('crest'+(2*j+i)%4,0,-15,1,.24-.09*(i%3))+'</g>';
    }
  }
  for(let i=0;i<8;i++){
    const x=w*(.071+.119*i),y=h*(.51+.38*sin(2.5*i+1.4));
    base+=use('cloud',x,y,brush*(1.38+.25*cos(i+1)),.237);
  }
  const mx=w*.81,my=h*.158,r=brush*36;
  base+=glow(mx,my,r*3.3,'gilt')+
    `<circle cx="${mx}" cy="${my}" r="${r}" fill="#e2ab64" opacity=".47"/>`+
    use('cloud',mx+r*.33,my+r*.39,brush*1.17,.53);
  for(let i=0;i<6;i++)base+=use('bird',mx-r*(2.8-.48*i),my+r*(.38+.29*cos(i*2)),brush*(i+3)*.066,.71,-12);
  const mont=(where,s,d,kind)=>peak(...to(where),s*brush,d,kind);
  if(near){
    base+=mont({x:falls.x-38,z:falls.z-18},1.51,3,'fall');
    base+=mont({x:-134,z:-83},1.14,1)+mont({x:18,z:263},1.27,2)+mont({x:111,z:-25},1.17,1);
    base+=water(to,k,true)+use('house',cx-20*brush,cy-8*brush,1.03*brush);
    base+=use('bridge',...to(river[3]),.92*brush,1,-17)+use('cloud',cx-117*brush,cy-4*brush,.76*brush,.43);
  }else{
    for(const p of scenery){
      const icon={emei:'dome',putuo:'tower',jiuhua:'hall',wutai:'hall',torrent:'fall','snow-ridge':'snow'}[p.id];
      if(icon)base+=mont(p,p.id==='snow-ridge'?1.11:.831,p.kind??2,icon);
    }
    base+=water(to,k,false);
    base+=use('house',cx,cy-2,.68*brush)+use('door',...to(cavern),.66*brush);
  }
  return base;
}

// Both charts use one scale on both axes. Labels are offset for legibility,
// so only bare paper is inverted here. Pins use their actual site coordinates.
export function atlasProjection(w,h,near){
  const k=near?min(w/672,h/855):min(w/7560,h/8020);
  const cx=w*.5,cy=h*(near?.694:.515);
  const east=near?42:0;
  const project=([a,b])=>[cx+k*(a-east),cy+k*b];
  const unproject=(x,y)=>{
    const e=east+(x-cx)/k,n=(cy-y)/k;
    return {x:e*eastX+n*northX,z:e*eastZ+n*northZ};
  };
  return {k,project,unproject,to:site=>project(convert(site))};
}
let symbols;
export function drawAtlas(canvas,group,entries,near,radius){
  const w=group.clientWidth,h=group.clientHeight;
  if(!w||!h)return;
  const ratio=w/h,col=ratio>=1.42?0:ratio>=.9?2:4;
  const {k,project,unproject,to}=atlasProjection(w,h,near);
  group.classList.toggle('aw-tight',w<570||h<292||ratio<1.42&&h<485);
  group.classList.toggle('aw-tiny',w<344||h<212||ratio<1.42&&h<405);
  const unit=near?(k<.49?100:50):(k<.05?1000:500);
  const scale=group.parentElement.querySelector('.aw-scale');
  scale.textContent=unit===1000?'1 公里':unit+' 米';
  scale.style.width=fmt(k*unit)+'px';
  const leader=[];
  const buttonList=group.querySelectorAll('button');
  for(let i=0;i<entries.length;i++){
    const site=entries[i],{label,point}=site;
    const px=label[col]*w,py=label[col+1]*h;
    const [a,b]=project(point);
    const btn=buttonList[i];
    btn.dataset.side=px>a?'l':'r';
    btn.style.left=fmt(px)+'px';btn.style.top=fmt(py)+'px';
    const short=near&&i<3;
    const close=!near&&(site.id==='high-fall'||site.id==='torrent');
    const r=short?min(4.4,max(1.5,k*3.7)):close?min(3.95,max(1.76,k*55)):w<441?3.25:4.55;
    const tone=site.tone==='aqua'?'#a1e7cf':site.tone==='home'?'#ffab81':'#f4d99a';
    const d=Math.sign(px-a),bend=Math.max(10,Math.abs(px-a)*.41);
    const start=short&&i===0?b+12:b;
    const wire='M'+xy(a,b)+(start===b?'':'l'+xy(12*d,12))+'L'+xy(px-bend*d,py)+'L'+xy(px,py);
    leader.push(`<g class="aw-lead" data-wire="${site.id}"><title>前往${site.name}</title>`+
      path(wire,'none','#0f2c2a',2.4,.72)+path(wire,'none',tone,.97,.89)+
      `<circle cx="${a}" cy="${b}" r="${r}" fill="#163531" stroke="${tone}" stroke-width="1.4"/>
       <circle cx="${a}" cy="${b}" r="${r*.43}" fill="${tone}"/>
       <circle cx="${a}" cy="${b}" r="${short||close?r+1.3:9.8}" fill="transparent"/></g>`);
  }
  canvas.setAttribute('viewBox',`0 0 ${w} ${h}`);
  const [cx,cy]=project([0,0]);
  const ring=!near&&Number.isFinite(radius)?`<circle class="aw-reach" cx="${cx}" cy="${cy}" r="${radius*k}"/>`:'';
  canvas.innerHTML=(symbols??=motifs+sceneMotifs())+background(w,h,to,k,near)+ring+leader.join('');
  return {w,h,unproject};
}
