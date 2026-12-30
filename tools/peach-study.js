import * as T from 'three';
import {createPeachSpecimen} from '../src/world/flora/rendering/spring-peach-flower.js';

// Render the same single-flower mesh and material used in the grove. Scale the
// lens, not the blossom. No interpolation between poses for the photographs.
document.title='观山 · 桃花近摄';
document.documentElement.lang='zh-CN';
document.body.innerHTML=`<style>
*{box-sizing:border-box}body{margin:0;color:#f9f3e6;background:radial-gradient(ellipse at 26% 16%,#536954,#233e36 58%,#122825);font:14px system-ui}canvas{display:block;touch-action:none;cursor:grab}canvas:active{cursor:grabbing}
header,nav{position:fixed;z-index:2}header{top:5vh;left:4vw;pointer-events:none}h1{font:38px/1.2 Georgia,"Songti SC",serif;margin:8px 0;letter-spacing:.18em}small{letter-spacing:.14em;color:#f6e2c6}output{display:block;color:#d3e0d4}
nav{display:flex;bottom:max(20px,4vh);left:50%;transform:translateX(-50%);color:#e5dfd3;border:1px solid #e2ead942;padding:5px;border-radius:40px;background:#0c221ed9;white-space:nowrap}
button{border:0;border-radius:28px;color:inherit;background:transparent;padding:12px 18px;font:inherit;cursor:pointer}button[aria-pressed=true]{background:#f6e6cc;color:#3a291b}button:hover{box-shadow:inset 0 0 0 1px #e3e5bb77}
@media(max-width:600px){h1{font-size:28px}button{padding:10px 13px}}
</style>
<header><small>观山村　／　春日植物志</small><h1>桃花</h1><output>花瓣生成中</output></header>
<nav aria-label="近摄角度"></nav>`;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(19,1,.002,1);
const render=new T.WebGLRenderer({alpha:true,antialias:true});
render.setPixelRatio(Math.min(2,devicePixelRatio));
render.shadowMap.enabled=true;
render.shadowMap.type=T.PCFSoftShadowMap;
render.toneMapping=T.ACESFilmicToneMapping;
render.toneMappingExposure=1.1;
const canvas=render.domElement;document.body.append(canvas);
const sun=new T.DirectionalLight(0xfff2db,2.35);
sun.position.set(-.097,.132,.089);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-.023,right:.023,bottom:-.023,top:.023,near:.02,far:.35});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.mapSize.setScalar(2048);sun.shadow.normalBias=.000012;sun.shadow.bias=-.00005;
const rim=new T.DirectionalLight(0xffdbcf,1.33);rim.position.set(.12,.08,-.1);
const flower=createPeachSpecimen(),bud=createPeachSpecimen({bud:true}),half=createPeachSpecimen({opening:.5});
scene.add(new T.HemisphereLight(0xfffcf9,0xf3cacc,1.45),sun,rim,flower,half,bud);
let yaw=.35,pitch=.14,zoom=1,tgt=.005,d=.148;
function draw(){
  const range=d*zoom/Math.min(camera.aspect,1);
  camera.position.set(range*Math.sin(yaw)*Math.cos(pitch),range*Math.sin(pitch),tgt+range*Math.cos(yaw)*Math.cos(pitch));
  camera.lookAt(0,0,tgt);
  render.render(scene,camera);
}
const menu=document.querySelector('nav');
for(const [label,obj,angle,h,dist,focus] of [
  ['正面',flower,.29,.14,.155,.005],['侧面',flower,1.17,.22,.139,.005],['花萼',flower,2.95,.33,.153,.003],
  ['半开',half,-.84,.19,.15,.005],['花苞',bud,-1.2,.06,.063,.005]
]){
  const b=document.createElement('button');
  b.textContent=label;
  b.onclick=()=>{
    for(const child of menu.children)child.setAttribute('aria-pressed',child===b?'true':'false');
    for(const f of [flower,half,bud])f.visible=f===obj;
    yaw=angle;pitch=h;d=dist;zoom=1;tgt=focus;draw();
    document.querySelector('output').textContent=label+'　·　拖动旋转，滚轮放大';
  };
  menu.append(b);
}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();render.setSize(innerWidth,innerHeight);draw()}
window.addEventListener('resize',resize);
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){yaw-=.006*e.movementX;pitch=T.MathUtils.clamp(pitch+.005*e.movementY,-1.53,1.53);draw()}};
canvas.onwheel=e=>{zoom=T.MathUtils.clamp(zoom*Math.exp(.001*e.deltaY),.21,1.8);draw()};
resize();menu.firstElementChild.click();
