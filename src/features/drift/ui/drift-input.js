export function showHeld(root,input){
  root.querySelectorAll('[data-hold]').forEach(b=>b.classList.toggle('hold',!!input[b.dataset.hold]));
}
export function bindDriftInput(scope,root,held,{garage,play,pickCar,pickDirection,act,pan,rotate,updateInput}){
    let drag=null;
    const {listen}=scope;
    listen(root,'click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b.dataset.car!=null&&garage()){pickCar(+b.dataset.car)}
      else if(b.dataset.dir!=null&&garage()){pickDirection(+b.dataset.dir)}
      else if(b.dataset.do)act(b.dataset.do);
    });
    listen(root,'contextmenu',e=>e.preventDefault());
    listen(root,'pointerdown',e=>{
      if(e.button!==0)return;
      const b=e.target.closest('[data-hold]');
      if(b&&play()){
        e.preventDefault();
        held.set(e.pointerId,b.dataset.hold);updateInput();
        if(b.hasPointerCapture(e.pointerId)||e.isTrusted)b.setPointerCapture(e.pointerId);
      }else if(e.target.classList.contains('hq-wheel')&&garage()){
        drag={id:e.pointerId,x:e.clientX,pan:pan()};
        if(e.isTrusted)root.setPointerCapture(e.pointerId);
      }
    });
    listen(root,'pointermove',e=>{
      if(e.pointerId!==drag?.id)return;
      rotate(drag.pan+(e.clientX-drag.x)*.012);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(root,type,e=>{
      if(held.delete(e.pointerId))updateInput();
      if(drag?.id===e.pointerId)drag=null;
    });
    return ()=>{drag=null};
}
