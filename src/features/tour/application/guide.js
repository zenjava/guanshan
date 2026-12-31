import {sites,scenery,findSite,framing} from './tour-places.js';
import {guidePanel} from '../ui/guide-panel.js';

export function tourGuide({focus,walk,close,activity,listedScenes,guideKey,blocked,rememberAim}){
 let current=null,figure=-1,detail=false,meetHost,beforeMenu;
 const view=guidePanel({
   sites,scenery:scenery.filter(site=>!listedScenes?.has(site.id)),guideKey,visit,menu,pose:sculpture,walk,activity,
   study(){
     if(figure>=0)history.replaceState(null,'','#'+current.id);
     visit(current.id,false,!detail);
   },
   leave(){
     reset();try{history.replaceState(null,'',location.pathname+location.search)}catch{}close();
   }
 });
 function menu(on){
   if(on&&blocked?.())return;
   beforeMenu=on?rememberAim?.():null;
   view.toggle(on,current);
 }
 function reset(){
   current=null;figure=-1;
   view.reset();menu(false);
 }
 function sculpture(h,i){
   const angle=h?.stone?.[view.poses[i]]?.[1]??h?.figure?.[i];
   if(!angle)return;
   // focusSite enters the free orbit and clears the previous guide.
   focus(...angle);current=h;figure=i;detail=false;
   view.showAngle(h,i);
   history.replaceState(null,'','#'+h.id+'-'+view.poses[i]);
 }
 function visit(id,share=false,zoom=!!findSite(id)?.aerial&&!findSite(id)?.full){
   if(blocked?.())return false;
   if(meetHost&&id?.startsWith('host-')){
     const site=sites.find(s=>s.id===id.slice(5));
     return site?meetHost(site):false;
   }
   const h=findSite(id);if(!h)return false;
   // Let the arena save the selected house and URL before enterWalk closes us.
   if(['arena','basketball','cave','snow','stars','moon','galaxy','drones','rides','lake','raft'].includes(id)){activity(id,beforeMenu);return true}
   reset();
   if(share&&location.hash!=='#'+id){
     try{history.replaceState(null,'','#'+id)}catch{}
   }
   if(!h.at&&!h.eye&&!h.arrival){
     activity(id);
     return true;
   }
   const [eye,target,fov]=framing(h,zoom);
   focus(eye,target,fov);
   current=h;detail=zoom;
   view.show(h,zoom,!!meetHost,()=>{
     if(h.saint){
       if(figure>=0)visit(id,true,false);
       else sculpture(h,1);
     }else if(id==='torrent')visit('high-fall',true);
     else activity(id==='snow-ridge'?'snow':id==='cave-gate'?'cave':id==='falls'?'river-map':'lake');
   });
   return true;
 }
 function rememberView(){
   if(!current)return null;
   const id=current.id,near=detail,angle=figure,restore=view.snapshot();
   return ()=>{
     visit(id,false,near);
     if(angle>=0)sculpture(current,angle);
     restore();
   };
 }
 return {
   reset,visit,menu,rememberView,
   bindHost(fn){meetHost=fn;view.setHost(!!fn)},
   get open(){return view.open},
   get id(){return current?.id},
   get angle(){return view.poses[figure]}
 };
}
