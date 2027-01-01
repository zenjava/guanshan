const fs = require('fs'),
  read = (p) => fs.readFileSync(p, 'utf8');
if(!['checks/world-preview.html','checks/atlas-preview.html','checks/ocean-preview.html'].includes(process.argv[2])||!process.argv.includes('--reuse-models')){
  require('node:child_process').execFileSync(process.execPath,['tools/fit-fanzai.cjs','--write'],{stdio:'inherit'});
  require('node:child_process').execFileSync(process.execPath,['tools/build-fanzai.mjs'],{stdio:'inherit'});
  require('node:child_process').execFileSync(process.execPath,['tools/plant-levels.cjs'],{stdio:'inherit'});
}
// Reference photographs are optional. Public checkouts retain the camera
// registration and the original credits without redistributing photographs.
function photos(dir) {
  if (process.argv.includes('--no-photos') || !fs.existsSync(dir)) return '{}';
  return JSON.stringify(Object.fromEntries(fs.readdirSync(dir)
    .filter(name=>name.endsWith('.jpg'))
    .map(name=>[name.slice(0,-4),'data:image/jpeg;base64,'+fs.readFileSync(dir+'/'+name).toString('base64')])));
}
if (!fs.existsSync('chick/index.html')) {
  require('node:child_process').execFileSync(process.execPath,['chick/build.cjs'],{stdio:'inherit'});
}
const font = 'node_modules/@fontsource/ma-shan-zheng';
// The viewer serves each immutable document under its SHA-256 prefix.
const chickVersion = require('node:crypto').createHash('sha256')
  .update(fs.readFileSync('chick/index.html')).digest('hex').slice(0,12);
const web = process.argv.includes('--web');
const config = {
  entryPoints: ['src/village-entry.js'],
  loader: {'.html':'text','.css':'text'},
  bundle: true,
  minify: true,
  write: false,
  target: 'es2020',
};
const {buildChecked,checkController}=require('./tools/technical-layers.cjs');
for(const file of fs.readdirSync('src/features',{recursive:true})){
  if(file.endsWith('.js') && /[\\/]application[\\/]/.test(file)){
    const path='src/features/'+file;
    checkController(path,read(path));
  }
}
const code = buildChecked(require('esbuild'), config).text;
const intro = require('./intro/build.cjs')();
const template = read('page.html')
  .replace('<!-- VILLAGE_INTRO -->',()=>intro)
  .replace('__CHICK_VERSION__',chickVersion);
const notices=
  '\n<!--\n' +
  'Moon albedo — NASA Goddard Scientific Visualization Studio / Ernie Wright · NASA/GSFC/Arizona State University · https://science.nasa.gov/svs/cgi-moon-kit/\n'+
  'Poly Haven — CC0 1.0 · https://polyhaven.com/license\n'+fs.readdirSync('assets').filter(n=>n.endsWith('.json')).map(n=>read('assets/'+n)).join('\n')+'\n'+read('LICENSE')+'\n'+read('node_modules/cannon-es/LICENSE')+'\n'+read('node_modules/three/LICENSE') +
  read(font + '/LICENSE') +
  '\n-->';
fs.writeFileSync(
  process.argv.slice(2).find(s=>!s.startsWith('--'))||'index.html',
  template.replace(
      'FONTDATA',
      fs.readFileSync(font + '/files/ma-shan-zheng-chinese-simplified-400-normal.woff2').toString('base64'),
    )
    .replace('__MARINE__',()=>JSON.stringify(fs.readFileSync('assets/marine.pack').toString('base64')))
    .replace('__HUMANS__',()=>JSON.stringify(require('./tools/human-pack.cjs')()))
    .replace('__MATERIALS__',()=>JSON.stringify(Object.fromEntries(fs.readdirSync('assets').filter(n=>/\.(webp|hdr|gz)$/.test(n)).map(n=>[n.split('.')[0],fs.readFileSync('assets/'+n).toString('base64')]))))
    .replace('__AUDIO__',()=>JSON.stringify(Object.fromEntries(
      fs.readdirSync('assets/sound').filter(n=>n.endsWith('.mp3')).map(n=>[
        n.slice(0,-4),fs.readFileSync('assets/sound/'+n).toString('base64')
      ]))))
    .replace('__COURT_PHOTOS__',()=>photos('photos/courts'))
    .replace('__REFS__',()=>photos('photos'))
    .replace('/*SCRIPT*/', () => code.replace('__LUNAR_MAP__',()=>fs.readFileSync('assets/lroc_color_2k.jpg').toString('base64')).replaceAll('</script', '<\\/script')) +
    notices,
);
if(web)require('./tools/web-pack.cjs')({config,font,template,notices,noPhotos:process.argv.includes('--no-photos')});
