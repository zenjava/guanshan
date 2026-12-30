export function hostInput(canvas,{ui,close,next,available,open,near,inChat,hit,blur}){
  let press;
  const listeners=new AbortController();
  function listen(el,type,fn){el.addEventListener(type,fn,{capture:true,signal:listeners.signal})}
  listen(document,'focusin',()=>{
    if(!inChat()&&near()&&ui.blocked)blur();
  });
  // This listener precedes the scene's route handler, so a link can never
  // strand an inert main UI or a hidden visitor in another view.
  listen(window,'hashchange',()=>close(false));
  listen(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing)return;
    if(!inChat()){
      if(e.code!=='KeyN'||e.repeat||!near()||!available()||e.target.closest?.('input,select,textarea,[contenteditable]'))return;
      e.preventDefault();e.stopImmediatePropagation();
      open(near());
      return;
    }
    e.preventDefault();e.stopImmediatePropagation();
    if(e.key==='Tab')ui.cycle(e.shiftKey);
    else if(!e.repeat){
      if(e.key==='Escape')close();
      else if(e.code==='KeyN')next();
      // Handle button activation here, before the walking controller can
      // interpret Space as a sprint and without relying on keyup focus.
      else if(['Space','Enter','NumpadEnter'].includes(e.code)&&e.target.matches?.('#host-dialog button'))e.target.click();
    }
  });
  function onBody(e){
    return near()&&available()&&hit(near(),e,innerWidth,innerHeight);
  }
  listen(canvas,'pointerdown',e=>{
    press=e.button===0&&e.isPrimary&&onBody(e)?{x:e.clientX,y:e.clientY,id:e.pointerId,host:near()}:null;
  });
  listen(canvas,'pointermove',e=>{
    if(press&&Math.hypot(press.x-e.clientX,press.y-e.clientY)>=4)press=null;
  });
  listen(canvas,'pointercancel',()=>{press=null});
  listen(canvas,'pointerup',e=>{
    const tap=press;press=null;
    if(tap&&tap.id===e.pointerId&&tap.host===near()&&onBody(e))open(near());
  });
  return {clear(){press=null},dispose(){listeners.abort()}};
}
