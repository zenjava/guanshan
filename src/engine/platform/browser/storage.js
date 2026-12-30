// Accessing localStorage itself can throw in restricted contexts. Defer it
// until an operation so a disabled storage service cannot break startup.
export const browserStorage = {
  get: key => localStorage.getItem(key),
  set: (key, value) => localStorage.setItem(key, value),
  subscribe(notify) {
    const onChange = event => notify(event.key);
    globalThis.addEventListener?.('storage', onChange);
    return () => globalThis.removeEventListener?.('storage', onChange);
  },
  exclusive(key, commit) {
    return navigator.locks?.request ? navigator.locks.request(key, commit) : commit();
  },
};
