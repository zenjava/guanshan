const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild');
const {execFileSync}=require('node:child_process');
process.chdir(__dirname);
const ensure=p=>fs.mkdirSync(p,{recursive:true});
const read=p=>fs.readFileSync(p,'utf8');
const save=(p,h)=>{fs.writeFileSync(p+'.part',h);fs.renameSync(p+'.part',p);console.log(p,Math.round(Buffer.byteLength(h)/1024)+' KiB')};
const bundle=file=>esbuild.buildSync({absWorkingDir:__dirname,entryPoints:[file],bundle:true,format:'iife',minify:true,legalComments:'inline',target:'es2020',write:false,charset:'utf8',define:{'process.env.NODE_ENV':'"production"'}}).outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
if(process.argv.includes('--lab')){
 ensure('../checks/puff');
 save('../checks/puff/lab.html',`<!doctype html><meta charset=utf-8><title>小鸡 · 场地测试</title>
 <style>body{font:16px system-ui;color:#563623;background:#fff6de;margin:2em}button,input{font:inherit;padding:.46em}pre{white-space:pre-wrap;line-break:anywhere}#progress{padding:8px}</style>
 <h1>三维投射检查</h1><p id=hardware></p>
 <button id=demo>代表性投射</button> <button id=matrix>角度分布</button> <button id=checks>连续三发规则</button>
 <input id=values aria-label=投射参数 value="1 1.6,0.9" size=34> <button id=try>试投</button><p>关卡 <input id=from size=4 value=1 aria-label="起始关"> 至 <input id=to size=4 value=108 aria-label="结束关"> <button id=full>验证整册</button> <button id=recheck>回放已存路线</button> <button id=saved>逐发读档验证</button> <button id=plain>无道具三发验证</button> <button id=items>随机道具与组合</button></p><span id=progress></span><pre id=log></pre><details><summary>通关回放输入</summary><pre id=plans></pre></details>
 <script>${bundle('tools/lab.js')}</script>`);
}
if(!process.argv.includes('--only-lab')){
 let page=read('src/index.html');
 ensure('assets');
 page=page.replace('/*theme*/',()=>read('src/theme.css')).replace('/*program*/',()=>bundle('src/game.js'));
 page=page.replace(/@art\/(\w+)/g,(_,name)=>{
  const to='assets/'+name+'.webp';
  if(!fs.existsSync(to))execFileSync('cwebp',['-quiet','-q',name.startsWith('tall')?'85':'93','-m','3','art/'+name+'.png','-o',to]);
  return 'data:image/webp;base64,'+fs.readFileSync(to).toString('base64')
 });
 const license=read('../LICENSE')+'\n'+['three','cannon-es'].map(lib=>lib+'\n'+read(path.join(path.dirname(require.resolve(lib)),'../LICENSE'))).join('\n\n');
 page=page.replace('/*licenses*/',()=>license);
 save('index.html',page);
}
