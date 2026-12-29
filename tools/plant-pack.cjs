// Export only the seven plant sets with explicit licence metadata.
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  cp = require('node:child_process');
const { canopy, sapling } = require('../assets/credits.json');
const sources = { canopy, sapling, ...require('../assets/understory-sources.json') };
const names = {
  canopy: '阔叶乔木',
  sapling: '阔叶幼树',
  fern_02: '林下蕨叶',
  shrub_02: '灌丛 · 甲',
  shrub_03: '灌丛 · 乙',
  grass_medium_02: '田埂草叶',
  pine_tree_01: '松树枝梢',
};
const out = 'checks/plant-library';
const files = [],
  items = [],
  meta = {};
fs.mkdirSync(out + '/textures', { recursive: true });
fs.mkdirSync(out + '/models', { recursive: true });
function copy(name, folder = 'textures') {
  const bytes = fs.readFileSync(path.join('assets', name));
  const rel = folder + '/' + name;
  fs.writeFileSync(path.join(out, rel), bytes);
  files.push(rel);
  return { file: rel, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length };
}
for (const [id, ref] of Object.entries(sources)) {
  if (ref.license !== 'CC0 1.0' || !names[id]) throw Error('Missing source for ' + id);
  const data = (meta[id] = { ...ref, files: [] });
  const tree = id === 'canopy' || id === 'sapling';
  for (const part of tree ? ['-leaves', '-trunk', '-branch'] : ['']) {
    const k = id + part;
    const tags = ['', '-n', '-alpha'].filter((x) => fs.existsSync('assets/' + k + x + '.webp'));
    for (const tag of tags) data.files.push(copy(k + tag + '.webp'));
    if (tags.length)
      items.push({
        name: names[id] + ({ '-leaves': ' · 叶', '-trunk': ' · 树皮', '-branch': ' · 枝条' }[part] || ''),
        key: k,
        tags,
        ref,
      });
  }
}
const models = ['canopy', 'sapling', 'understory'].map((id) => copy(id + '.gz', 'models'));
fs.writeFileSync(out + '/sources.json', JSON.stringify({ sources: meta, packedModels: models }, null, 2));
const cards = items
  .map((i, n) => {
    const files = i.tags
      .map(
        (t) =>
          '<a download href="textures/' +
          i.key +
          t +
          '.webp">' +
          (t === '-alpha' ? '透明度' : t === '-n' ? '法线' : '颜色') +
          '</a>',
      )
      .join(' ');
    return (
      '<article><button class="sample" title="点击查看原图" data-file="textures/' +
      i.key +
      '.webp"><img loading="lazy" src="textures/' +
      i.key +
      '.webp" alt="' +
      i.name +
      '" ' +
      (i.tags.includes('-alpha')
        ? 'style="mask-image:url(data:image/webp;base64,' +
          fs.readFileSync('assets/' + i.key + '-alpha.webp').toString('base64') +
          ');mask-mode:luminance"'
        : '') +
      '></button><div><small>' +
      String(n + 1).padStart(2, '0') +
      ' / ' +
      i.key +
      '</small><h2>' +
      i.name +
      '</h2><nav>' +
      files +
      ' <a target="_blank" rel="noopener" href="' +
      i.ref.source +
      '">出处 ↗</a></nav></div></article>'
    );
  })
  .join('');
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>观山村 · 植物纹理</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#1c382d;background:#f6f4ec;font:15px/1.7 system-ui,sans-serif}header,main,footer{width:min(1120px,91vw);margin:auto}header{padding:clamp(26px,6vw,69px) 0 30px;display:grid;grid-template-columns:1fr 1fr;gap:24px;align-items:end}p{margin:0;max-width:55em}h1,h2{font:600 clamp(31px,4vw,60px)/1.4 Songti SC,STSong,serif;margin:8px 0 0;letter-spacing:.045em}small{color:#62756a;font:12px/1.6 ui-monospace,monospace;letter-spacing:.07em}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,316px),1fr));gap:26px}article{border-top:1px solid #a9b8a7;padding-top:12px}article div{padding:14px 0}h2{font-size:22px;margin:0 0 9px}.sample{width:100%;aspect-ratio:1;border:0;cursor:zoom-in;display:block;background:#dfe3d4;padding:0}img{display:block;width:100%;height:100%;object-fit:contain;mask-size:contain;mask-repeat:no-repeat;mask-position:center}nav{display:flex;align-items:center;gap:1em}a{color:#346043;text-decoration:underline;text-decoration-color:#a1b095;text-underline-offset:4px}nav a:last-child{margin-left:auto}a:hover{color:#984b1c}button:focus-visible{outline:3px solid #9c4922}footer{border-top:1px solid #a9b8a7;padding:24px 0 60px;margin-top:18px}dialog{padding:0;border:0;max-width:min(92vw,94vh);background:#151f19;cursor:zoom-out}dialog::backdrop{background:#09160ecf}dialog button{position:absolute;right:10px;top:10px;width:42px;height:42px;font-size:26px;color:white;border:1px solid #fff5;border-radius:50%;background:#102f25;cursor:pointer}@media(max-width:740px){header{grid-template-columns:1fr;gap:14px}}
</style>
<header><div><small>观山村 · 场景素材 / 07 组</small><h1>植物纹理</h1></div><p>点开色彩图查看原图，或单独保存颜色、法线、透明度贴图。枝叶预览按透明度裁切。素材用于表现村庄植被的形态与质感，拍摄地点和树种不能作为观山村物种记录。</p></header>
<main>${cards}</main><footer><p>选自 Poly Haven，场景使用经过转换的 WebP 贴图与精简几何。纹理和模型来源标注为 CC0 1.0。<a href="sources.json">来源与文件校验值</a></p><p>几何数据在 models 目录，以项目内部格式存储。需要通用三维模型时，点击素材的出处可查看原始格式。</p></footer>
<dialog aria-label="原图"><img alt=""><button title="关闭" aria-label="关闭">×</button></dialog><script>
const modal=document.querySelector('dialog');for(const b of document.querySelectorAll('.sample'))b.onclick=()=>{const picture=modal.querySelector('img');picture.src=b.dataset.file;picture.alt=b.firstChild.alt;modal.showModal()};modal.onclick=()=>modal.close();
</script></html>`;
fs.writeFileSync(out + '/index.html', html);
const target = path.resolve('checks/guanshan-plants.zip');
const archive = cp.execFileSync('zip', ['-q', '-X', '-', 'index.html', 'sources.json', ...files], {
  cwd: out,
  maxBuffer: 20 * 1024 * 1024,
});
fs.writeFileSync(target, archive);
console.log(items.length, 'samples', files.length, 'assets', archive.length, 'bytes');
