// Both standalone pages share the same origin on the scene viewer.
// Only a version ID travels in the URL. The level and backpack stay local.
const version=/^[a-f0-9]{12}$/;
const viewer=/^\/v\/([a-f0-9]{12})\/?$/;
const campaignKey='guguchick.campaign';
const homeKey='guguchick.village';

export function savedIndex(data,max){
 const index=data?.last;
 return Number.isInteger(index)&&index>=0&&index<max?index:null;
}

export function bindChickEntrance(link){
 const village=viewer.exec(location.pathname)?.[1];
 const game=link.dataset.version;
 if(village&&version.test(game)&&game!==village){
  // No level parameter. The game resolves the latest save on arrival.
  link.href='/v/'+game+'/?village='+village;
  try{localStorage.setItem(homeKey,village)}catch{}
 }
 const badge=link.querySelector('span');
 function update(){
  let level;
  try{
   const index=savedIndex(JSON.parse(localStorage.getItem(campaignKey)),108);
   if(index!==null)level=index+1;
  }catch{}
  const text=level?'继续第 '+level+' 关':'开始游戏';
  link.title='气鼓鼓小鸡 · '+text;
  link.setAttribute('aria-label','气鼓鼓小鸡，'+text);
  badge.textContent=level?'第 '+level+' 关':'';
  badge.hidden=!level;
 }
 update();
 window.addEventListener('pageshow',event=>{if(event.persisted)update()});
 window.addEventListener('storage',event=>{
  if(event.key===campaignKey||event.key===null)update();
 });
}

export function villageDestination(fallback){
 if(location.protocol==='file:'||/\/chick\/(?:index\.html)?$/.test(location.pathname))return '../index.html#orbit';
 const game=viewer.exec(location.pathname)?.[1];
 if(!game)return fallback;
 // A single-version deployment retires previous scene IDs. Bookmarks and
 // saved return tags may outlive them. Its root always points to the village.
 const home=new URL(fallback,location.href);
 if(home.origin===location.origin&&home.pathname==='/')return '/#orbit';
 const from=new URLSearchParams(location.search).get('village');
 let last;
 try{last=localStorage.getItem(homeKey)}catch{}
 const id=[from,last].find(value=>version.test(value)&&value!==game);
 return (id?'/v/'+id+'/':home.pathname)+'#orbit';
}
