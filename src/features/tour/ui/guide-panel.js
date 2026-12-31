import {images,inspectCourt} from './photos.js';
import {statueLinks} from '../../../world/atlas/rendering/statues/photo-links.js';

export function guidePanel({sites,scenery,guideKey = () => 'B',visit,menu,pose,study,walk,activity,leave}){
 const $=s=>document.getElementById(s),root=$('tour-ui'),panel=$('tour-guide'),openBtn=$('tour-open'),here=$('tour-here');
 const opts=$('tour-options'),tabs=[...$('tour-tabs').children],story=$('tour-story'),picture=$('tour-print'),source=$('tour-source');
 const angles=$('figure-angles'),steps=Array.from(angles.children);
 const poses=steps.map(b=>b.dataset.angle),stone=poses.indexOf('stone');
 let group=0,current=null,index=0,prints;
 const meet=document.createElement('button');
 meet.id='tour-host';meet.hidden=true;
 meet.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 1-8 8H9l-5 3 1-6a8.2 8.2 0 1 1 15-5Z"/><path d="M8 10h8m-8 4h5"/></svg>找讲解员<span aria-hidden="true">→</span>';
 meet.onclick=()=>visit('host-'+current.id,true);
 $('tour-actions').after(meet);
 function list(i=group){
  group=i;
  tabs.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===group)));
  opts.replaceChildren();
  const rows=group?scenery:[...sites.filter(v=>v.named),...sites.filter(v=>!v.named)];
  for(const [j,h] of rows.entries()){
    const b=document.createElement('button');
    b.dataset.id=h.id;
    b.dataset.certain=String(h.confidence==='多图比对');
    b.setAttribute('aria-current',String(h.id===current?.id));
    const num=document.createElement('span'),hint=document.createElement('em');
    num.textContent=String(j+1).padStart(2,'0');
    hint.textContent=h.confidence;
    b.append(num,document.createTextNode(h.title),hint);
    b.onclick=()=>visit(h.id,true);
    opts.append(b);
  }
  $('tour-note').textContent=group?'选择一处直接前往。按 '+guideKey()+' 随时打开导览。':'按报道、保护名录和影像整理。'+sites.filter(s=>s.named).length+' 座有厝名或候选名称，另有 '+sites.filter(s=>!s.named).length+' 处按方位标注。屋址为估测。';
  opts.scrollTop=0;
 }
 function toggle(on,site){
   current=site;
   if(on){
    list();
    if(!$('climate').hidden)$('shutWeather').click();
    if(!$('sound-panel').hidden)$('sound-close').click();
   }
   panel.hidden=!on;
   openBtn.setAttribute('aria-expanded',String(on));
   openBtn.hidden=on;here.hidden=on||!current;
   document.body.classList.toggle('exploring',on);
 };
 const sceneryIDs=new Set(['headwater','high-fall','falls','plunge','brook','estuary','inlet','pond']);
 function panelMode(h){
   document.body.classList.toggle('touring-hills',!!h?.geographic||sceneryIDs.has(h?.id));
 }
 function reset(){
   current=null;
   angles.hidden=true;
   panelMode(null);
 }
 function showAngle(h,i){
   current=h;index=0;panelMode(h);here.hidden=false;
   angles.hidden=false;
   const carvings=i>=stone;
   for(const [n,b] of steps.entries()){
     if(n>=stone){
       const item=h.stone?.[poses[n]];
       b.hidden=!carvings||!item;
       if(item)b.textContent=item[0];
     }else b.hidden=carvings||poses[n]==='mani'&&h.id!=='jiuhua';
   }
   $('tour-stone').textContent=carvings?'观金身':'看石雕';
   $('tour-stone').onclick=()=>pose(h,carvings?1:stone);
   steps[poses.indexOf('lotus')].textContent=h.reference&&h.id==='wutai'?'青狮':h.reference&&h.id==='emei'?'象座':'莲座';
   steps[poses.indexOf('gold')].textContent=h.id==='jiuhua'?'半身':'冠面';
   for(const [n,b] of steps.entries())b.setAttribute('aria-pressed',String(n===i));
   $('tour-study').textContent='石庙';
   $('tour-special').textContent='全貌';
 }
 steps.forEach((b,i)=>b.onclick=()=>pose(current,i));
 function showPhoto(){
   if(!current)return;
   const {refs=[],source:link}=current;
   const credits=$('tour-angles'),angles=current.saint&&statueLinks[current.id];
   credits.replaceChildren();credits.hidden=!angles;
   if(angles){
     const a=document.createElement('a');
     a.href='?portraits=1&form='+(current.reference?'reference':'standing')+'#compare';a.textContent='四像对照';
     a.title='平视、仰视，或点一尊单独环看';
     credits.append(a);
   }
   if(angles)for(const {angle,source,author} of angles){
     const a=document.createElement('a');
     a.href=source;a.textContent=angle+' ↗';a.target='_blank';
     a.title=author;a.rel='noreferrer noopener';
     credits.append(a);
   }
   const image=$('tour-zoom').querySelector('img');
   picture.hidden=!refs.length;
   if(refs.length){
     prints??=JSON.parse($('court-photos').textContent);
     const [k,[credit,url]]=refs[index];
     const src=prints[k]||images[k];
     picture.hidden=!src;
     if(src)image.src=src;
     else image.removeAttribute('src');
     image.alt=current.title+'实拍 · '+credit;
     $('tour-count').textContent=(index+1)+' / '+refs.length;
     $('tour-count').parentElement.hidden=refs.length<2;
     source.href=url;source.textContent=credit+' ↗';
   }else if(link){source.href=link;source.textContent=angles?'石殿资料 ↗':link.includes('arcgis')?'查看卫星影像 ↗':'查看资料出处 ↗'}
   source.hidden=!refs.length&&!link;
 }
 function expand(on){
   story.hidden=!on;
   $('tour-name').setAttribute('aria-expanded',String(on));
   $('tour-info').setAttribute('aria-pressed',String(on));
   if(on)showPhoto();
 }
 function show(h,zoom,meetHost,special){
   const id=h.id;
   current=h;index=0;panelMode(h);
   const name=$('tour-name'),confidence=document.createElement('small');
   name.textContent=h.title;confidence.textContent=h.confidence;name.append(confidence);
   const trial=$('tour-special');
   const aux=h.saint?'观金身':id==='snow-ridge'?'去滑雪':id==='cave-gate'?'进岩洞':
     id==='torrent'?'看首瀑':id==='inlet'?'入青潭':id==='pond'||id==='estuary'?'到码头':id==='falls'?'沿溪寻景':null;
   trial.textContent=aux||'';trial.hidden=!aux;
   trial.onclick=special;
   $('tour-stone').hidden=!h.stone;
   $('tour-stone').textContent='看石雕';
   $('tour-stone').onclick=()=>pose(h,stone);
   $('tour-walk').hidden=!h.arrival;
   $('tour-study').hidden=!h.arrival||!!h.geographic&&!h.aerial;
   $('tour-ball').hidden=id!=='court-ground';
   $('tour-raft').hidden=!sceneryIDs.has(id)&&id!=='torrent';
   meet.hidden=!h.arrival||!meetHost||!!h.aerial||!!h.geographic;
   $('tour-study').textContent=zoom?'全貌':h.saint?'石庙':'近看';
   $('tour-walk').textContent=h.geographic?'步行':h.aerial?'漫步':'门前步行';
   $('tour-info').textContent=h.refs?.length?'实拍':'说明';
   story.querySelector('p').textContent=h.description;
   expand(!h.arrival&&(id==='school'||id==='court-ground'));
   here.hidden=false;here.scrollTop=0;
 }
 $('tour-study').onclick=study;
 $('tour-name').onclick=$('tour-info').onclick=()=>expand(story.hidden);
 $('tour-zoom').onclick=()=>{const img=$('tour-zoom').querySelector('img');inspectCourt(img.src,img.alt)};
 $('tour-walk').onclick=()=>walk(current);
 $('tour-ball').onclick=()=>activity('basketball');
 $('tour-raft').onclick=()=>activity('raft');
 $('tour-close').onclick=leave;
 $('tour-prev').onclick=()=>{index=(index+current.refs.length-1)%current.refs.length;showPhoto()};
 $('tour-next').onclick=()=>{index=(index+1)%current.refs.length;showPhoto()};
 $('tour-shut').onclick=()=>menu(false);
 openBtn.onclick=()=>menu(panel.hidden);
 tabs.forEach((b,i)=>b.onclick=()=>list(i));
 document.addEventListener('pointerdown',e=>{if(!panel.hidden&&!root.contains(e.target))menu(false)},true);
 document.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.altKey||e.ctrlKey||e.target.tagName==='INPUT'||document.querySelector('main').inert||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'&&!panel.hidden){e.preventDefault();e.stopImmediatePropagation();menu(false)}
 },true);
 return {
   reset,toggle,show,showAngle,poses,
   get open(){return !panel.hidden},
   setHost(visible){meet.hidden=!visible||!current?.arrival},
   snapshot(){
     const photo=index,expanded=!story.hidden;
     return ()=>{index=photo;expand(expanded)};
   }
 };
}
