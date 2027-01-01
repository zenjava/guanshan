import {local,globalPoint,islands,islandPoint,radial,outer,shore} from '../../../world/ocean/domain/geography.js';
import {scenery} from './compass-art.js';
export function joinedAtlas(map,terrain,walker,redraw){
 const paper=map.querySelector('.aw-ink'),body=paper.parentElement,pins=map.querySelector('.aw-pins');
 const style=document.createElement('style');style.textContent=`
 .linked .aw-body{overflow:hidden;touch-action:none;background-color:#0d2829!important}
 #shanhe-map.linked .aw-pins button[data-go]{min-height:22px!important;padding:1px 5px!important;pointer-events:auto;border-radius:14px;background:none!important;font:18px brush,serif!important;color:#fff3cf;text-shadow:0 2px 3px #001c23,0 0 6px #00181d,1px 1px #08282a!important}
 #shanhe-map .sailmenu{position:absolute;left:2.2%;top:6%;width:180px;display:grid;gap:5px;z-index:2;background:linear-gradient(100deg,#0d2323f5,#102c2cd4);padding:16px;border:1px solid #c0ac733d;border-radius:7px;color:#e9d6aa;font:22px brush,serif}
 #shanhe-map .sailmenu small{font:12px system-ui;color:#a7c7bb;margin-bottom:6px}
 #shanhe-map .sailmenu button{justify-content:space-between;text-align:left;font:15px system-ui;display:flex;color:#ecedd3;border-top:1px solid #d2c57f30;padding:8px 2px;cursor:pointer}
 .sailmenu em{font:12px system-ui;color:#9bc3b8}
 #shanhe-map .seaZoom{position:absolute;right:2%;bottom:4%;display:flex;gap:4px;flex-wrap:wrap;justify-content:end}
 #shanhe-map .seaZoom button{font:14px system-ui;padding:8px 12px;border:1px solid #e4d5a948;color:#eedfb5;background:#0b292ae0;border-radius:4px;cursor:pointer}
 #shanhe-map:not(.linked) :is(.seaZoom,.sailmenu){display:none}
 .linked .aw-wind{left:auto!important;right:2%!important} #shanhe-map.linked .aw-pins button:hover{color:#f6c06d!important} .linked .aw-scale{left:3%!important}
 @media(max-width:850px),(max-height:600px){#shanhe-map .sailmenu{display:flex;flex-wrap:wrap;width:96%;left:2%;top:2%;padding:3px;gap:0;justify-content:center;font-size:0}
 #shanhe-map .sailmenu :is(em,small){display:none}
 #shanhe-map .sailmenu button{font-size:13px;padding:5px 7px;border:none}
 #shanhe-map .seaZoom button{font-size:12px;padding:6px}
 #shanhe-map.linked .aw-wind{display:none}
 #shanhe-map.linked .aw-pins button[data-go]{font-size:14px!important;padding:1px 4px}}
 `;map.append(style);
 const ships=terrain.berths.map(v=>({get x(){return v.x},get z(){return v.z},name:v.name,id:'deck'+v.i,ship:v.i}));
 const atSea=[{...radial(3969),name:'白沙湾',id:'sand'},{...radial(4150),name:'珊瑚礁',id:'reef'},{...radial(30000),name:'深海沟',id:'trench'},...islands.map((i,k)=>({...i,id:'isle'+k}))];
 const home=scenery.find(s=>s.id==='fanzai');
 const sites=[home,atSea[0],ships[0],atSea[3],atSea[2],...ships.slice(1),...scenery.filter(s=>s!==home),...atSea.slice(4),atSea[1]];
 const aside=document.createElement('div');aside.className='sailmenu';
 aside.innerHTML='御剑登舰<small>选择舰艇，飞至甲板</small>'+ships.map((s,i)=>'<button data-go="'+s.id+'">'+s.name+'<em>'+['航母','驱逐舰','护卫舰','潜艇','补给舰','扫雷舰'][i]+' ↗</em></button>').join('');body.append(aside);
 const tools=document.createElement('div');tools.className='seaZoom';tools.innerHTML=['全境','村庄','编队','定位','−','＋'].map((a,i)=>'<button data-zoom="'+i+'">'+a+'</button>').join('');body.append(tools);
 let center=[15400,15100],zoom=1,scale,ox,oy,drag;
 const pos=({x,z})=>{const {e,s}=local(x,z);return [ox+scale*e,oy+scale*s]};
 function reset(){center=[15400,15100];zoom=1}
 function magnify(f,x=ox+scale*center[0],y=oy+scale*center[1]){
  const next=Math.max(.72,Math.min(105,zoom*f));
  center=center.map((a,i)=>a+((i?y-oy:x-ox)/scale-a)*(1-zoom/next));zoom=next;redraw()
 }
 tools.onclick=e=>{e.stopPropagation();const k=Number(e.target.dataset.zoom);
 if(k>=4)return magnify(k===4?.6:1.65);
 if(k===0)reset();else {const {e,s}=local(...(k===1?[0,0]:k===2?[ships[0].x,ships[0].z]:[walker.position.x,walker.position.z]));center=[e,s];zoom=k===1?4:k===2?38:6}
 redraw()};
 body.addEventListener('wheel',e=>{if(!map.classList.contains('linked'))return;e.preventDefault();e.stopPropagation();const b=body.getBoundingClientRect();magnify(Math.exp(-Math.sign(e.deltaY)*.27),e.clientX-b.left,e.clientY-b.top)},{passive:false});
 body.addEventListener('pointerdown',e=>{if(!map.classList.contains('linked')||e.target.closest('button'))return;drag=[e.clientX,e.clientY,...center];if(body.hasPointerCapture(e.pointerId)||e.isTrusted)body.setPointerCapture(e.pointerId)});
 body.addEventListener('pointermove',e=>{if(!drag||!e.buttons)return;center=[drag[2]-(e.clientX-drag[0])/scale,drag[3]-(e.clientY-drag[1])/scale];redraw()});
 body.onlostpointercapture=()=>drag=null;
 function draw(){
 const w=body.clientWidth,h=body.clientHeight,mobile=innerWidth<=850||innerHeight<=600,pad=mobile?0:216;
 scale=Math.min((w-pad)/44500,(h-(mobile?110:0))/43300)*zoom;scale=Math.max(.001,scale);
 ox=(w+pad)/2-center[0]*scale;oy=h/2+(mobile?11:0)-center[1]*scale;
 paper.setAttribute('viewBox','0 0 '+w+' '+h);
 const path=(points)=>'M'+points.map(a=>a.join(',')).join('L')+'Z',loop=(n,fn)=>Array.from({length:n},(_,j)=>fn(j*2*Math.PI/n));
 const arc=(r)=>Array.from({length:129},(_,j)=>pos(radial(r,j*Math.PI/256)));
 const sector=path([...arc(shore),...arc(outer).reverse()]);
 let ink=`<defs><pattern id="grid-sea" patternUnits="userSpaceOnUse" width="42" height="42" x="${ox}" y="${oy}"><path d="M42 0H0V42" stroke="#acd2b9" opacity=".11"/></pattern>
 <radialGradient id="blue" cx="0%" cy="0%" r="98%"><stop stop-color="#6bb7a7"/><stop offset=".17" stop-color="#377d78"/><stop offset=".46" stop-color="#1a515a"/><stop offset=".8" stop-color="#123a48"/><stop offset="1" stop-color="#102d3c"/></radialGradient>
 <linearGradient id="gold" x2=".7" y2=".8"><stop stop-color="#ddd49c"/><stop offset=".55" stop-color="#7ea684"/><stop offset="1" stop-color="#346153"/></linearGradient>
 <clipPath id="cutsea"><path d="${sector}"/></clipPath></defs>
 <path d="${sector}" fill="url(#blue)" stroke="#88b4a9" stroke-opacity=".54"/>
 <rect width="100%" height="100%" fill="url(#grid-sea)"/><g clip-path="url(#cutsea)">`;
 for(let j=0;j<43;j++){
 const r=4160+Math.pow(j/43,1.63)*33500;
 ink+='<polyline points="'+arc(r).map(([x,y],k)=>[x+Math.cos(k*.3+j*.2)*1.4,y+Math.sin(k*.4+j*.15)*2].join(',')).join(' ')+'" stroke="#b2ede1" stroke-opacity="'+(j<9?.21:.076)+'"/>';
 }
 for(let i=1;i<315;i++){const [x,y]=pos(radial((i*4577)%32500+4000,1.57*((i*149)%317)/317));ink+='<path d="M'+x+' '+y+'q4 -3 8 0t8 0t8 0" stroke="#b8e7df" opacity=".16"/>'}
 ink+='</g>';
 function hill(x,y,d){return '<g transform="translate('+x+','+y+') scale('+d+')"><path fill="#173f38" stroke="#d6deb0" stroke-width=".6" d="M-14 5L-6 -4L-4 -3L0 -10L9 1L11 -1L16 5"/><path fill="#a5b997" d="M-13 5L-6 -4L-4 -3L0 -10L-2 -2L-1 0L-6 -1ZM1 -7L8 3L3 0Z"/></g>'}
 const land=path(loop(256,a=>pos(radial(a<=Math.PI/2?shore:terrain.radius,a))));
 ink+='<path d="'+land+'" fill="url(#gold)" stroke="#c7d5a1"/>';
 for(let i=0;i<60;i++){const [x,y]=pos(radial(3350*Math.sqrt(i/60),i*2.4));ink+=hill(x,y,Math.min(4,scale*40)*(1+(i%4)*.15))}
 ink+='<polyline points="'+arc(shore).join(' ')+'" stroke="#ffedb1" stroke-width="3"/>';
 for(const o of islands){
 const d=path(loop(112,a=>pos(islandPoint(o,a))));
 ink+='<path d="'+d+'" fill="url(#gold)" stroke="#80d8bc" stroke-width="7" stroke-opacity=".23"/><path d="'+d+'" fill="url(#gold)" stroke="#f7e4ae" stroke-width="1.4"/>';
 ink+=hill(...pos(o),Math.min(3,o.scale*scale*.062))
 }
 if(zoom<1.8){const [a,b]=pos(radial(26900,1.09));ink+='<text x="'+a+'" y="'+b+'" fill="#b5e3db" opacity=".43" font-family="brush" font-size="'+(mobile?20:33)+'" text-anchor="middle" letter-spacing="8">东南远海</text>'}
 const [px,py]=pos(walker.position),[ax,ay]=pos(ships[0]);
 ink+='<path d="M'+px+' '+py+'L'+ax+' '+ay+'" stroke="#fee3a3" stroke-dasharray="3 6" opacity=".68"/>';
 const used=[],html=[];
 for(const s of zoom>=2?[...scenery,...ships,...atSea]:sites){
 const [x,y]=pos(s);if(x<0||y<0||x>w||y>h)continue;
 if(s.ship!=null&&zoom<11&&s.ship!==0)continue;
 let name=s.ship===0&&zoom<11?'福建舰编队':s.name;
 if(s.ship!=null)ink+='<path d="M'+x+' '+y+'l8 -5 -3 9h-12l-3 -8Z" fill="#f2c884"/>';
 if(zoom<1.45&&s.id.startsWith('isle')&&s.scale<210)continue;
 if(zoom<2&&((scenery.includes(s)&&s!==home&&!s.saint)||s.id==='reef'))continue;
 ink+='<circle cx="'+x+'" cy="'+y+'" r="3.1" stroke="#12312c" fill="#ffdd96"/>';
 const width=name.length*(mobile?15:20)+14;
 for(const [dx,dy] of [[0,-23],[0,24],[width/2+14,0],[-width/2-14,0],[0,-52],[0,53],[-width/2-15,36],[width/2+15,-36],[-width/2-50,0],[width/2+46,0],[0,82],[0,-82]]){
 const a=x+dx,b=y+dy;if(a<pad+width/2||a>w-width/2||b<(mobile?85:16)||b>h-21||used.some(([u,v,t])=>Math.abs(a-u)<(t+width)/2+4&&Math.abs(b-v)<29))continue;
 used.push([a,b,width]);ink+='<path d="M'+x+' '+y+'L'+a+' '+b+'" stroke="#d4c798" opacity=".67"/>';
 html.push('<button data-go="'+s.id+'"'+(scenery.includes(s)?' data-landmark':'')+' aria-label="'+name+'" style="left:'+a+'px;top:'+b+'px">'+name+'</button>');break;
 }
 }
 ink+='<g transform="translate('+px+' '+py+')"><circle r="12" stroke="#ffe9ac" fill="#bd573a"/><path d="M0 -8L6 6L0 3L-6 6Z" fill="#fff3cf"/></g>';
 paper.innerHTML=ink;pins.innerHTML=html.join('');
 const bar=body.querySelector('.aw-scale'),m=[10000,5000,2000,1000,500,200,100,50,20].find(n=>n*scale<100)||10;
 bar.style.width=m*scale+'px';bar.textContent=m>=1000?m/1000+' km':m+' m';
 return {w,h,unproject:(x,y)=>globalPoint((x-ox)/scale,(y-oy)/scale)}
 }
 return {sites,reset,draw}
}
