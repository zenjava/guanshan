// Optional preferences report write failure. Durable transactions use the
// strict port directly so a failed read never looks like an empty account.
export function createSaveStore(port) {
  function read(key, fallback = null) {
    try { return port.get(key) ?? fallback }
    catch { return fallback }
  }
  function write(key, value) {
    try { port.set(key, String(value)); return true }
    catch { return false }
  }
  function load(key, fallback = null) {
    const raw = read(key);
    if (raw === null) return fallback;
    try { return JSON.parse(raw) }
    catch { return fallback }
  }
  function save(key, data) {
    try { return write(key, JSON.stringify(data)) }
    catch { return false }
  }
  function watch(key, notify) {
    return port.subscribe(changed => {
      if (changed === null || changed === key) notify();
    });
  }
  return {read, write, load, save, watch};
}
