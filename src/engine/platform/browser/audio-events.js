// Preserve public DOM events used by the village and external observers.
export function defineCue(type) {
  return {
    emit: detail => globalThis.window?.dispatchEvent(new CustomEvent(type,{detail})),
    listen(handler) {
      const receive = event => handler(event.detail);
      window.addEventListener(type, receive);
      return () => window.removeEventListener(type, receive);
    },
  };
}
