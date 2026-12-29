import {fabric,crop,randStream} from './art';
// The four quadrants share one decoded atlas. Border pixels are inset to
// keep adjacent landscapes out of the filter footprint at high DPI.
export function paintChapter(canvas,images,chapter,tall=false) {
 const i=chapter-1;
 const src=i<0?images.meadow:(i>=4?
  (tall?images.tallSeasons:images.seasons):
  (tall?images.tallOrchards:images.orchards));
 const w=src.naturalWidth/(i<0?1:2),h=src.naturalHeight/(i<0?1:2);
 const border=i<0?0:3;
 const x=i<0?0:(i%2)*w,y=i<0||i%4<2?0:h;
 const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height;
 ctx.drawImage(src,x+border,y+border,w-border*2,h-border*2,0,0,W,H);
 if(tall&&chapter===7){
  // Compose the night sky below the portrait toolbar. Cache on chapter load.
  const sky=ctx.createLinearGradient(0,0,0,H*.244);
  sky.addColorStop(0,'#091638');sky.addColorStop(.64,'#0b1942');sky.addColorStop(1,'#1f3e8d00');
  ctx.fillStyle=sky;ctx.fillRect(0,0,W,H*.244);
  const spark=randStream(347);
  ctx.save();
  for(let j=0;j<68;j++){
   const r=spark()**3*1.61+.42;
   ctx.fillStyle=r>1.5?'#ffedbc':'#e7f8ffaf';ctx.shadowBlur=r*2.8;ctx.shadowColor='#ffca68';
   ctx.beginPath();ctx.arc(spark()*W,spark()*H*.25,r,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
  // The glowing fabric moon is a separate sprite taken from the sky atlas.
  const a=document.createElement('canvas');a.width=a.height=102;
  const moon=a.getContext('2d');
  moon.drawImage(src,x+301,y+27,102,102,0,0,102,102);
  moon.globalCompositeOperation='destination-in';
  const fade=moon.createRadialGradient(51,51,25,51,51,50);
  fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
  moon.fillStyle=fade;moon.fillRect(0,0,102,102);
  ctx.save();ctx.globalCompositeOperation='lighten';
  ctx.drawImage(a,W*.794-49,H*.307-49,98,98);ctx.restore();
 }
}
export class Backdrop{
 constructor(images,scene,terrain,lights){
  this.images=images;this.lights=lights;this.terrain=terrain;
  this.groundMap=fabric.green.map;this.groundColor=fabric.green.color.clone();
  this.snow=crop(images.seasons,1021,352,412,105,8,5);
  this.night=crop(images.seasons,191,826,292,99,11,5);
  this.panel=document.getElementById('scenery');this.plain=document.getElementById('meadow');
  this.stand=document.getElementById('morning');
  this.chapter=-1;this.kind=null;
 }
 load(chapter){
  if(this.chapter===chapter)return;
  this.chapter=chapter;
  const snow=chapter===6,dark=chapter===7,festival=chapter===8;
  const {sky,sun,rim,fill}=this.lights;
  sky.color.set(dark?'#b6c8ff':snow?'#d7f7ff':festival?'#ffe6cb':'#fffcf7');
  sky.groundColor.set(dark?'#cfdaff':snow?'#dae8ff':festival?'#ffd4b4':'#ffdfcb');
  sky.intensity=dark?1.38:1.54;
  sun.color.set(dark?'#ffedda':snow?'#fffafa':festival?'#ffcc9d':'#fff1d9');
  sun.intensity=dark?1.76:2.48;
  rim.color.set(dark?'#88a9fa':festival?'#ff8755':'#fff5d6');
  rim.intensity=dark?2.52:festival?1.92:1.27;
  fill.color.set(dark?'#fff5f1':'#e4f6ff');
  fill.intensity=dark?.96:.44;
  fabric.green.map=fabric.green.bumpMap=snow?this.snow:dark?this.night:this.groundMap;
  if(snow||dark)fabric.green.color.set(snow?'#e7f8ff':'#91c3d7');
  else fabric.green.color.copy(this.groundColor);
  this.terrain.traverse(o=>{
   if(o.isMesh&&o.material===fabric.green)return;
   if(o.isMesh&&o.material.isMeshLambertMaterial)o.visible=!snow;
   if(o.material?.vertexColors&&o.material.isMeshStandardMaterial){
    // The stitch and foliage material is local to this meadow.
    if(!o.userData.meadowTint){o.material=o.material.clone();o.userData.meadowTint=true}
    o.material.color.set(dark?'#86a5d4':snow?'#e1f9ff':'#ffffff');
   }
  });
  this.kind=null;
 }
 place(w,h,tilt,lens){
  if(this.chapter<0)return;
  const tall=w/h<=.95;
  if(this.kind!==tall){
   this.kind=tall;this.panel.hidden=this.chapter===0;
   this.plain.hidden=this.stand.hidden=this.chapter!==0;
   if(this.chapter){
    this.panel.width=tall?448:832;this.panel.height=tall?896:466;
    paintChapter(this.panel,this.images,this.chapter,tall);
   }
  }
  if(!this.chapter)return;
  const width=tall?Math.max(w*1.06,h*.515):Math.max(w*1.06,h*1.25);
  const height=tall?Math.max(h*1.04,width*1.86):Math.max(h*.895,w*.407);
  const dx=(w-width)/2+w*(.015*tilt-.005*lens);
  const dy=tall?(h-height)*.49-h*tilt*.016:-h*(.008+tilt*.072)-Math.max(0,height-h*.91)*.49;
  const el=this.panel.style;
  el.width=width+'px';el.height=height+'px';
  el.transform='translate3d('+dx+'px,'+dy+'px,0)';
 }
}

