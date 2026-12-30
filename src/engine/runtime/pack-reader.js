// Transport owns each request. Retry policy and pack layout are independent
// of HTTP, WebP, the scene and the URL format.
export function createPackReader({remote, request, unpack, delay, retry}) {
  async function binary(source, size = 0) {
    if (!remote(source)) return unpack(source);
    for (let attempt = 0; ; attempt++) {
      try { return await request(source, size, attempt) }
      catch (error) {
        if (attempt === 2) throw error;
        retry?.(attempt + 1);
        await delay(attempt ? 1100 : 280);
      }
    }
  }
  async function readPack([source, layout]) {
    const size = layout.reduce((n, [, length]) => n + length, 0);
    const bytes = await binary(source, size);
    if (bytes.length !== size) throw Error('资源长度不符');
    // Retain views into a shared backing store for both online and embedded packs.
    let at = 0;
    return layout.map(([id, length]) => [id, bytes.subarray(at, at += length)]);
  }
  return {binary, readPack};
}
