// A standalone, interaction-only WebGL viewer using the exact village sculptors.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const read=key=>fs.readFileSync(path.resolve(__dirname,key),'utf8');
const version=crypto.createHash('sha256').update(fs.readFileSync(process.argv[2]||'index.html')).digest('hex').slice(0,12);
const font='node_modules/@fontsource/ma-shan-zheng/';
const js=require('esbuild').buildSync({entryPoints:[path.join(__dirname,'viewer.js')],bundle:true,minify:true,target:'es2020',write:false}).outputFiles[0].text;
const content=read('page.html').replace('__INK__',()=>fs.readFileSync(font+'files/ma-shan-zheng-chinese-simplified-400-normal.woff2').toString('base64'))
  .replace('__STYLE__',()=>read('style.css')).replace('__VIEWER__',()=>js.replaceAll('__WORLD__',version).replaceAll('</script','<\\/script'))+
  '\n<!--\n'+read('../LICENSE')+'\n'+fs.readFileSync(font+'LICENSE','utf8')+'\n'+fs.readFileSync('node_modules/three/LICENSE','utf8')+'\n-->';
fs.writeFileSync(process.argv[3]||'statues.html',content);

