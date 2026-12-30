// A given key has one producer per startup. A consumer can take it only
// once. Missing the deadline permanently hands it back to the local builder.
export function createBackgroundJobs(channel, mark) {
  const submitted = new Set(), pending = new Set(), ready = new Map();
  let available = true, closed = false;
  channel.listen(({kind, payload}) => {
    if (!pending.delete(kind)) return;
    if (payload != null) ready.set(kind, payload);
    mark(kind, payload != null ? 'prepared' : 'error');
  }, () => { available = false });

  function submit(kind, payload) {
    if (!available || submitted.has(kind)) return false;
    submitted.add(kind);
    pending.add(kind);
    try {
      channel.send(kind, payload);
      return true;
    } catch {
      submitted.delete(kind);
      pending.delete(kind);
      return false;
    }
  }
  function take(kind) {
    pending.delete(kind);
    const value = ready.get(kind);
    ready.delete(kind);
    mark(kind, value != null ? 'adopted' : 'fallback');
    return value;
  }
  function close() {
    if (closed) return;
    closed = true;
    available = false;
    submitted.clear();
    pending.clear();
    ready.clear();
    channel.close();
  }
  return {submit, take, close};
}
