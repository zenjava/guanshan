const assert=require('node:assert/strict');
const {buildSync}=require('esbuild');
const moduleCode=buildSync({
  stdin:{contents:`
    export * from './src/app/input/village-shortcuts.js';
    export * from './src/app/routing/scene-destinations.js';
    export * from './src/features/arena/domain/arena-layouts.js';
  `,resolveDir:process.cwd()},bundle:true,platform:'node',write:false,
}).outputFiles[0].text;
const library={exports:{}};
new Function('module','require',moduleCode)(library,require);
const {createVillageShortcuts,shortcutScope,allDestinations,directMatch}=library.exports;
let saved='{"map":"Comma","scene:atlas":"Digit7"}';
global.localStorage={getItem:()=>saved,setItem:(_,value)=>{saved=value}};
const keys=createVillageShortcuts();
const beforePreview=saved;
assert.equal(keys.preview('map','Shift+KeyV',1).error,undefined);
assert.equal(keys.preview('map','KeyW').swap,true);
assert.match(keys.preview('map',null).error,/至少保留/);
assert.equal(saved,beforePreview);
assert.equal(keys.label('map'),',');
assert.equal(keys.label('scene:atlas'),'7');
assert.equal(keys.label('forward'),'W / ↑');
assert.match(keys.set('map','KeyW').error,/已绑定.*前进/);
assert.equal(keys.set('map','KeyW').swap,true);
assert.equal(keys.set('map','KeyW',0,true).saved,true);
assert.equal(keys.label('forward'),', / ↑');
assert.equal(keys.set('map','Shift+KeyV',1).saved,true);
assert.equal(keys.label('map'),'W / ⇧ V');
assert.equal(keys.action({code:'KeyV',shiftKey:true},'walk'),'map');
assert.equal(keys.action({code:'KeyV'},'walk'),'flight');
assert.equal(keys.action({code:'KeyV',ctrlKey:true},'walk'),undefined);
assert.equal(keys.action({code:'KeyV',isComposing:true},'walk'),undefined);
assert.equal(keys.set('map',null,0).saved,true);
assert.equal(keys.label('map'),'⇧ V');
assert.match(keys.set('map',null,1).error,/至少保留/);
assert.ok(keys.set('map','Escape').error);
assert.ok(keys.set('map','Ctrl+KeyG').error);
assert.equal(keys.set('scene:atlas',null).saved,true);
assert.equal(keys.label('scene:atlas'),'');
const reloaded=createVillageShortcuts();
assert.equal(reloaded.label('map'),'⇧ V');
assert.equal(reloaded.label('forward'),', / ↑');
assert.equal(reloaded.reset(),true);
assert.equal(reloaded.label('map'),'J');
assert.equal(reloaded.label('forward'),'W / ↑');
assert.equal(reloaded.action({code:'KeyJ'},'rides'),'mode:rides:J');
assert.equal(reloaded.action({code:'KeyJ'},'basketball'),'mode:basketball:J');
assert.equal(reloaded.action({code:'KeyJ'},'walk'),'map');
assert.equal(reloaded.action({code:'KeyZ'},'walk:thor'),'weather');
assert.equal(reloaded.action({code:'KeyZ'},'walk'),'prone');
assert.equal(shortcutScope({avatar:'thor',world:{current:{id:'sky'},skillContext:'fight'}}),'city:thor');
assert.equal(shortcutScope({activities:{current:{id:'snow'}}}),'snow');
assert.ok(reloaded.set('cast','KeyJ').error);
assert.equal(reloaded.set('mode:rides:J','Digit8').saved,true);
assert.equal(reloaded.action({code:'Digit8'},'rides'),'mode:rides:J');
assert.equal(reloaded.action({code:'Digit8'},'lake'),'mode:lake:8');
assert.equal(reloaded.set('cast','Shift+KeyI').saved,true);

global.KeyboardEvent=class {
  constructor(type,options){this.type=type;Object.assign(this,options)}
};
const forwarded=[];
const event=(type,code,shiftKey=false)=>({
  type,code,shiftKey,preventDefault(){},stopImmediatePropagation(){},
  target:{dispatchEvent(e){forwarded.push(e);assert.equal(reloaded.redirect(e,'rides'),false)}},
});
assert.equal(reloaded.redirect(event('keydown','KeyI',true),'rides'),true);
assert.equal(reloaded.redirect(event('keyup','KeyI'),'walk'),true);
assert.deepEqual(forwarded.map(e=>e.code),['KeyY','KeyY']);
assert.equal(reloaded.redirect(event('keydown','KeyY'),'rides'),true);
assert.equal(reloaded.redirect(event('keyup','KeyY'),'rides'),true);
assert.equal(forwarded.length,2);
assert.equal(reloaded.redirect({...event('keydown','KeyY'),target:{closest:()=>true}},'rides'),false);
assert.equal(new Set(allDestinations.map(s=>s.id)).size,allDestinations.length);
for(const entry of allDestinations.filter(s=>s.parent==='arena')){
  const match=directMatch(entry.id);
  assert.equal(match.dragon,entry.id.startsWith('dragon-'));
  assert.equal(match.n,entry.id.endsWith('-8')?8:+entry.id.split('-').pop()-1);
}
global.localStorage={getItem(){throw Error('storage disabled')},setItem(){throw Error('storage disabled')}};
const blocked=createVillageShortcuts();
assert.equal(blocked.set('map','Comma').saved,false);
assert.equal(blocked.label('map'),',');
console.log('快捷键主副键、旧设置、交换、修饰键、跨场景松键、场景路由与禁用存储通过');
