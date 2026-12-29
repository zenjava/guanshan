// The order here is also the order of the five hotkeys on the belt.
export const ITEMS={
 heart:{name:'爱心',label:'+1',icon:'lifeToken',tip:'增加一次发射机会',color:'#ba3655',face:'#fff0ce',thread:'#e49b6b',glow:0xff8a81},
 bolt:{name:'闪电',label:'+30%',icon:'boltToken',tip:'下一发加力 30%',color:'#086a8a',face:'#238caa',thread:'#a4f5fb',glow:0xffeb59},
 bomb:{name:'炸弹',label:'炸弹',icon:'bombToken',tip:'撞击爆开，收集附近玉米',color:'#b34318',face:'#ff9849',thread:'#ffe8a4',glow:0xff8832},
 split:{name:'分裂',label:'分裂',icon:'splitToken',tip:'一发变三只，分路捡玉米',color:'#097557',face:'#29a77b',thread:'#ccffb8',glow:0x5effbc},
 pierce:{name:'穿透',label:'穿透',icon:'pierceToken',tip:'连续穿过两层纸箱',color:'#7940b5',face:'#9963d1',thread:'#ffcfee',glow:0xc17aff}
};
export const IDS=Object.keys(ITEMS), ATTACKS=IDS.slice(1);
export const stock=(source={})=>Object.fromEntries(IDS.map(id=>[id,source[id]??0]));
export function validPair(p){
 return Array.isArray(p)&&p.length===2&&p[0]!==p[1]&&p.every(id=>IDS.includes(id));
}
// Shuffle a five-item cycle. Two steps around the cycle between draws
// keeps adjacent pairs disjoint and guarantees two of each every five draws.
export function drawPair(deck={},random=Math.random){
 if(!Array.isArray(deck.queue)||!deck.queue.length||!deck.queue.every(validPair)){
  const ids=IDS.slice();
  for(let i=ids.length-1;i>0;i--){
   const j=Math.floor(random()*(i+1));
   [ids[i],ids[j]]=[ids[j],ids[i]];
  }
  // Don't lead a brand new campaign with the old fixed pair.
  const avoid=validPair(deck.last)?deck.last:['heart','bolt'];
  const left=ids.filter(id=>!avoid.includes(id));
  const a=deck.last?left.slice(0,2):ids.slice(0,2);
  if(!deck.last&&a.every(id=>avoid.includes(id)))a[1]=left[0];
  const order=[...a,...ids.filter(id=>!a.includes(id))];
  deck.queue=order.map((_,i)=>[order[(i*2)%5],order[(i*2+1)%5]]);
 }
 deck.last=deck.queue.shift();
 return [...deck.last];
}
