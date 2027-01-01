// The stage and the live character load exactly the same surface maps and mesh.
// Keep the studio thumbnails out of the gameplay transfer.
const { readFileSync } = require('node:fs');
const read = name => readFileSync('assets/human/' + name);
module.exports = (
  asset = (type, bytes) => (type === 'jpg' ? 'data:image/jpeg;base64,' : '') + bytes.toString('base64')
) => {
  const parts = ['face.webp', 'hand.webp', 'palm.gz', 'ear.gz'].map(name => [name, read(name)]);
  const layout = parts.map(([name, bytes]) => [name, bytes.length]);
  const body = [asset('bin', Buffer.concat(parts.map(([, bytes]) => bytes))), layout];
  const portraits = Object.fromEntries(
    [0, 3, 4, 5, 6, 9, 10, 11].map(id => {
      const key = 'person' + id;
      return [key, asset('jpg', read(key + '.jpg'))];
    })
  );
  return { body, portraits };
};
