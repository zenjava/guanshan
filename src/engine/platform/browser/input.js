// One scope per active visit. Disposing it also releases capture listeners.
export function inputScope() {
  const abort = new AbortController();
  const listen = (target,type,fn,options) =>
    target.addEventListener(type,fn,{...options,signal:abort.signal});
  function focus(blur,visibility) {
    if (blur) listen(window,'blur',blur);
    if (visibility) listen(document,'visibilitychange',()=>visibility(document.hidden));
  }
  return {listen,focus,close:()=>abort.abort()};
}
export function watchFocus(blur, visibility) {
  const scope = inputScope();
  scope.focus(blur,visibility);
  return scope.close;
}
export function bindKeyboard({capture,down,release,up,blur}) {
  const scope = inputScope();
  const first = {capture:true};
  if (capture) scope.listen(window,'keydown',capture,first);
  if (down) scope.listen(window,'keydown',down);
  if (release) scope.listen(window,'keyup',release,first);
  if (up) scope.listen(window,'keyup',up);
  if (blur) scope.listen(window,'blur',blur);
  return scope.close;
}
export const hasPointerLock = canvas => document.pointerLockElement === canvas;
export function pointerDevice(canvas) {
  return {
    get supported() { return !!canvas.requestPointerLock },
    locked:()=>hasPointerLock(canvas),
    coarse:()=>matchMedia('(pointer:coarse)').matches,
    available:()=>!document.hidden && navigator.userActivation?.isActive !== false,
    request() {
      canvas.focus({preventScroll:true});
      return canvas.requestPointerLock();
    },
    release:()=>document.exitPointerLock(),
  };
}
export const isHidden = () => document.hidden;
export const isEmbedded = () => window.parent !== window;
export const focusCanvas = canvas => canvas.focus({preventScroll:true});
export function bindPointers(target, callback, extra = []) {
  const {listen,close} = inputScope();
  for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture',...extra])
    listen(target,name,callback,{capture:true,passive:false});
  return close;
}
export function watchPageExit(blur) {
  const {focus,listen,close} = inputScope();
  listen(window,'pagehide',blur);
  focus(blur,blur);
  return close;
}
export function watchVisibility(listener,options){
  document.addEventListener('visibilitychange',listener,options);
}
