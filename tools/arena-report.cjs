// Report from recorded playthroughs only. No fixed combat outcomes.
const fs = require('node:fs');
const read = (tag) => {
  const key = 'checks/arena/' + tag;
  const raw = JSON.parse(fs.readFileSync(key + '.json')),
    life = JSON.parse(fs.readFileSync(key + '-health.json'));
  const filter = (s) => raw.filter((r) => r.label === s),
    last = (s) => filter(s).at(-1);
  const left = last('left'),
    stop = last('stop');
  const reduce = (list) =>
    list.reduce(
      (out, v) => {
        if (v.age > 0 && v.age <= 9.651 && v.hp !== out.at(-1)[1]) out.push([+v.age.toFixed(3), v.hp]);
        return out;
      },
      [[0, 100]],
    );
  return {
    data: [
      last('right').v.toFixed(2),
      last('ads').v.toFixed(2),
      Math.round(filter('left').find((r) => r.lat < -0.025).t * 1000),
      Math.round(filter('stop').find((r) => r.v < 0.01).t * 1000),
      Math.round(Math.hypot(left.x - stop.x, left.z - stop.z) * 1000) / 10,
    ],
    curves: [reduce(life.roam), reduce(life.wait)],
  };
};
const a = read('before'),
  b = read('after');
const keys = [
  ['侧向移动', '米/秒'],
  ['步枪瞄准横移', '米/秒'],
  ['反向后开始回移', '毫秒'],
  ['松键到停住', '毫秒'],
  ['刹停距离', '厘米'],
];
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>观山村 · 演武场移动实测</title>
<style>
*{box-sizing:border-box}body{background:#f8f7f2;color:#133c34;margin:0;font:16px/1.65 system-ui,sans-serif}main{max-width:940px;width:92vw;margin:36px auto 64px}h1,h2{font-family:Songti SC,serif;letter-spacing:.035em}h1{font-size:clamp(28px,5vw,44px);line-height:1.3;margin:8px 0 15px}h2{font-size:24px;margin:30px 0 10px}p,small{color:#4e625c}p{margin:5px 0 15px}small{font-size:13px}header{border-top:3px solid #133c34;padding:14px 0}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}tr{border-bottom:1px solid #ccd6cc}th,td{font-weight:400;text-align:right;padding:10px 0}th:first-child{text-align:left}th small{margin-left:.7em}td:last-child{color:#006d4c;font-weight:650}thead{color:#607168;font-size:14px}fieldset{margin:0;border:0;padding:0;display:flex;gap:8px;flex-wrap:wrap}button{font:inherit;cursor:pointer;color:inherit;border:1px solid #79948a;padding:5px 14px;background:none;border-radius:32px}button[aria-pressed=true]{background:#123d34;color:white}#clock{margin-left:auto}figure{margin:16px 0;padding:12px clamp(6px,2.5vw,24px) 14px;background:#fff;border:1px solid #d2dbd4;border-radius:12px}svg{width:100%;height:auto;display:block}path{fill:none;stroke-width:3;vector-effect:non-scaling-stroke}#track{display:block;width:90%;margin:0 4% 0 6%;accent-color:#12634f}output{display:flex;font-size:16px;gap:24px;font-variant-numeric:tabular-nums;align-items:center;margin:0 2%}strong{font-size:24px;font-weight:600}footer{margin-top:30px;font-size:14px;color:#49615b}a{color:inherit}img{margin-top:12px;width:100%;display:block;border-radius:8px}
@media(max-width:600px){body{font-size:14px}main{margin-top:16px}th small{display:block;margin:0}output{font-size:14px;gap:12px}strong{font-size:20px}svg{height:188px}td{min-width:65px}}
</style>
<main><header><small>观山村 / 演武场 · Chrome 实测</small><h1>横移更快，举枪时也能走位</h1><p>同一出生点、同一组按键，分别测试旧版 171befe5c4a2 和新版 60b8bb6a94ed。数据来自游戏内时间和角色实际速度。</p></header>
<table><thead><tr><th>移动表现</th><th>旧版</th><th>新版</th></tr></thead><tbody>${keys.map(([name, unit], i) => '<tr><th>' + name + '<small>' + unit + '</small></th><td>' + a.data[i] + '</td><td>' + b.data[i] + '</td></tr>').join('')}</tbody></table>
<h2>16 名对手，剩余多少血量</h2>
<p>切换两种走位，拖动时间轴查看各时刻的血量。计时从开局保护结束算起。</p>
<fieldset aria-label="走位方式"><button aria-pressed="true">左右横移</button><button aria-pressed="false">原地站立</button></fieldset>
<figure>
<output><span style="color:#a65130">旧版 <strong id="old"></strong></span><span style="color:#006d4c">新版 <strong id="new"></strong></span><span id="clock"></span></output>
<svg viewBox="0 0 800 228" preserveAspectRatio="none" role="img" aria-label="旧版与新版生命值随时间变化的阶梯图">
${[0, 25, 50, 75, 100].map((v) => '<line x1="48" x2="768" y1="' + (204 - 1.82 * v) + '" y2="' + (204 - 1.82 * v) + '" stroke="#dfe5dd"/><text x="39" y="' + (209 - 1.82 * v) + '" font-size="16" text-anchor="end" fill="#526d63">' + v + '</text>').join('')}
<path stroke="#a65130"/><path stroke="#006d4c"/><line id="time" y1="9" y2="211" stroke="#264f46" stroke-width="2" stroke-dasharray="4 4"/></svg>
<input type="range" id="track" min="0" max="9.65" step=".01" value="9.65" aria-label="游戏时间（秒）">
</figure><p><small>测试期间不还击。横移组每隔约 0.76 秒换一次方向，原地组不输入移动键。两版的移动响应、对手射击间隔及伤害均有变化。图中各是一轮实测，无法单独归因于某一项参数。不同局的走位和受击结果会变化。</small></p>
<img src="../live-60b8bb6a94ed-direct.jpg" alt="16 人对战，举枪前的肩侧视角">
<footer>测试脚本见 <a href="../../tools/mobility.cjs">mobility.cjs</a> · <a href="../../docs/arena.md">操作说明</a> · <a href="../../index.html#arena-16">在本地进入 16 人场</a></footer></main>
<script>
const runs=${JSON.stringify([a.curves, b.curves])};const buttons=[...document.querySelectorAll('button')];let mode=0;const track=document.querySelector('#track');
function draw(){
 const x=t=>48+720*t/9.65;
 const t=+track.value;document.getElementById('clock').textContent=t.toFixed(2)+' 秒';const time=document.querySelector('#time');
 time.setAttribute('x1',x(t));time.setAttribute('x2',x(t));
 runs.forEach((a,i)=>{
 const line=a[mode];let d='M48 22',hp=100;
 for(const [s,v] of line){if(s<=t)hp=v;d+=' H'+x(s)+' V'+(204-v*1.82)}
 document.querySelectorAll('path')[i].setAttribute('d',d+' H768');
 document.querySelectorAll('strong')[i].textContent=hp;
 });
}
buttons.forEach((b,i)=>b.onclick=()=>{mode=i;buttons.forEach((btn,j)=>btn.setAttribute('aria-pressed',String(j===mode)));draw()});track.oninput=draw;draw();
</script></html>`;
fs.writeFileSync('checks/arena/movement.html', html);
console.log(a.data, b.data);
