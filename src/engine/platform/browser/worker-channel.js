// Only the browser adapter knows how transferable ArrayBuffers are sent.
export function workerChannel(worker) {
  let message, failure;
  return {
    listen(receive, fail) {
      message = event => { if (event.data) receive(event.data) };
      failure = fail;
      worker.addEventListener('message', message);
      worker.addEventListener('error', failure);
    },
    send(kind, payload) {
      worker.postMessage({kind, payload}, payload ? [payload] : []);
    },
    close() {
      worker.removeEventListener('message', message);
      worker.removeEventListener('error', failure);
      worker.terminate();
    },
  };
}
