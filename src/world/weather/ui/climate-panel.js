import { windAngle } from '../../village/domain/site.js';
// Attach controls only inside the existing viewer popover.
const $ = (id) => document.getElementById(id);
const two = (n) => String(n).padStart(2, '0');
const format = (hour) => two(Math.floor(hour)) + ':' + two(Math.floor(60 * hour) % 60);
const winds = ['北风', '东北风', '东风', '东南风', '南风', '西南风', '西风', '西北风'];
export function controls(climate, lightning) {
  const { state, target } = climate;
  const panel = $('climate'),
    trigger = $('weather'),
    breeze = $('breeze'),
    time = $('timeOfDay'),
    buttons = [...panel.querySelectorAll('.presets button')];
  const style = document.createElement('style');
  style.textContent = `
  #climate {padding:15px 17px 14px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#fffbdf61 transparent;}
  #climate .presets {margin:8px 0 11px;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px}
  #climate .presets button{padding:0 4px}
  #climate #stormControls{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:7px 10px;margin:0 0 11px;}
  #climate #stormControls[hidden]{display:none}
  #climate #beckon{background:#f0c68a29;color:#ffe1ad;justify-content:center;gap:5px;padding:0 10px}
  #climate #beckon:hover{background:#f0c68a50}
  #climate #triggerLightning{gap:5px;padding:0 11px;color:#142925;background:#e5efff;font-weight:550}
  #climate #triggerLightning svg{width:14px;height:16px;}
  #climate #triggerLightning:disabled{color:#dceaffab;background:#dceaff1a;cursor:default}
  #climate #stormControls label{gap:6px;justify-content:flex-end;cursor:pointer;font-size:12px}
  #climate #softFlash{margin:0;width:15px;height:15px;flex:none}
  #climate #strikeReading{grid-column:1/-1;font-size:11.5px;color:#d7e4ef}
  #climate input[type=range] {height:18px;margin:3px 0 9px; touch-action:pan-y;}
  #climate .skyRow {display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:22px;}
  #climate .skyRow output {margin-left:auto;font-size:12px;}
  #climate #windFrom {color:#fff8ec;appearance:none;-webkit-appearance:none;background:#ffffff12;border:1px solid #fff2;border-radius:15px;height:28px;padding:0 22px 0 11px;
    text-align:center;cursor:pointer;font:500 12px system-ui,sans-serif;}
  #climate .windSelect{position:relative}
  #climate .windSelect:after{content:"";position:absolute;right:10px;top:10px;width:5px;height:5px;border:solid #fff9;border-width:0 1px 1px 0;transform:rotate(45deg);pointer-events:none}
  #climate .skyRow select option {color:#201e1a;background:#fffdf2;}
  #climate #windFrom:focus-visible{outline:2px solid #ffd291;}
  #climate #dayMotion,#climate .skyViews button{gap:5px;height:28px;line-height:1;padding:0 9px;background-color:#ffffff14;font-size:12px;}
  #climate .skyViews{display:grid;grid-template-columns:1fr 1.65fr;gap:6px;margin:0 0 11px;}
  #climate .skyViews button{padding:0 3px;min-width:0;white-space:nowrap;}
  #climate #watchStars{background:#5265935e;color:#f1f4ff;}
  #climate #watchStars small{font-size:11px;color:#dce5ff;font-variant-numeric:tabular-nums;}
  #climate #watchStars:hover,#climate #watchClouds:hover,#climate #dayMotion:hover{background-color:#ffffff30;}
  #weather .nightIcon,#weather.isNight svg:first-child{display:none}
  #weather.isNight .nightIcon{display:block}
  #climate #dayMotion[aria-pressed=true]{color:#57301e;background:#fff5e0;}
  #climate #dayMotion svg,#climate .skyViews svg{height:14px;width:14px;}
  #climate #climateValues{display:grid;grid-template-columns:1fr 1.18fr 1fr;align-items:stretch;
   border-top:1px solid #ffffff2a;border-bottom:1px solid #ffffff2a;text-align:center;margin:5px 0 11px;padding:10px 0;gap:0;}
  #climate #climateValues span{color:#e0e5ddc9;font-size:11.5px;line-height:1.2;white-space:nowrap}
  #climate #climateValues span+span{border-left:1px solid #ffffff29;}
  #climate #climateValues output {display:block;margin-top:5px;color:#fff;font-size:13px;line-height:1.18;}
  #climate #rateBox[hidden] {display:none;}
  #climate .paneltop small {font-size:11px;letter-spacing:.025em;}
  #climate #physicsToggle{display:inline-flex;gap:5px;color:#f6e5bf;padding:0 4px;font-size:12px}
  #climate #physicsToggle span{font-size:11px;color:#e2ebe1b8}
  #climate #physicsToggle svg{height:13px;width:13px}
  #climate #physicsToggle[aria-expanded=true] svg{transform:rotate(180deg)}
  #climate #physicsReadout {margin-top:10px;padding-top:10px;border-top:1px solid #ffffff2a}
  #climate #physicsReadout .meteo {display:grid;grid-template-columns:1fr 1fr;gap:6px 13px}
  #climate #physicsReadout .meteo span {display:flex;align-items:center;justify-content:space-between;color:#d1dbd6;font-size:11.5px}
  #climate #physicsReadout output{font-size:12px;color:#fff}
  #climate #physicsReadout p{color:#c4d3c8;font-size:11px;margin:9px 0 0;line-height:1.65}
  @media(max-width:760px) {
    #climate {top:calc(max(23px,env(safe-area-inset-top)) + 85px);max-height:calc(100dvh - max(23px,env(safe-area-inset-top)) - 173px)}
  }
  @media(max-height:515px) {#climate{top:54px;max-height:calc(100dvh - 64px);padding:10px 14px;}}
 `;
  panel.append(style);
  function row(inputID, extra) {
    const label = panel.querySelector('label[for="' + inputID + '"]'),
      shell = document.createElement('div');
    shell.className = 'skyRow';
    label.replaceWith(shell);
    shell.append(label, label.querySelector('output'));
    shell.insertAdjacentHTML('beforeend', extra);
  }
  const moonIcon = '<svg class="nightIcon" viewBox="0 0 24 24" aria-hidden="true"><path d="M18.8 16.8A9 9 0 0 1 7.2 5.2a8.7 8.7 0 1 0 11.6 11.6ZM16.6 3v6M13.6 6h6M20 10v3M18.5 11.5h3" stroke-width="1.65"/></svg>';
  trigger.querySelector('svg').insertAdjacentHTML('afterend', moonIcon);
  panel.querySelector('.presets').insertAdjacentHTML('afterend',
    '<div class="skyViews"><button id="watchClouds" type="button" title="切换至可看见云层和远山的视角"><svg viewBox="0 0 20 18" aria-hidden="true"><path d="M5 15a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.8 1 3.5 3.5 0 1 1 .2 7Z" stroke-width="1.6"/></svg>观云</button>' +
    '<button id="watchStars" type="button" title="切换到晴夜 21:00，抬头看星空">' + moonIcon + '晴夜观星 <small>21:00</small></button></div>');
  row('timeOfDay',
    '<button id="dayMotion" aria-pressed="false" title="连续推移昼夜"><svg viewBox="0 0 18 18"><path d="M5 3L15 9 5 15Z" stroke-width="1.5"/></svg><span>推移</span></button>');
  row(
    'breeze',
    '<span class="windSelect"><select id="windFrom" title="选择风的来向" aria-label="风向">' +
      winds.map((s, i) => '<option value="' + windAngle(45 * i) + '">' + s + '</option>').join('') +
      '</select></span>',
  );
  breeze.insertAdjacentHTML(
    'afterend',
    `<div id="rateBox" hidden>
    <label for="rainfall">降雨强度 <output for="rainfall" id="rainDial"></output></label>
    <input type="range" min=".5" max="20" step=".5" value="2" id="rainfall">
   </div>
   <div id="stormControls" hidden>
    <button id="triggerLightning" type="button"><svg viewBox="0 0 20 22" aria-hidden="true"><path d="M11.7 1.8 3 12h6.8l-1.4 8.2L17 9.8h-6.7Z"/></svg><span>触发闪电</span></button>
    <label for="softFlash"><input id="softFlash" type="checkbox">柔和雷光</label>
    <button id="beckon" type="button" title="引雷击中当前人物，落地后可复活">引雷试炼</button>
    <label for="stormDamage"><input id="stormDamage" type="checkbox" checked>雷击伤害</label>
    <output id="strikeReading" aria-live="polite">等待云层放电</output>
   </div>
   <div id="climateValues" aria-label="物理模拟值">
    <span>太阳高度<output id="sunAngle"></output></span>
    <span>地面辐照度<output id="solarFlux"></output></span>
    <span>石面湿润度<output id="stoneWet"></output></span>
   </div>`,
  );
  const angle = $('windFrom'),
    run = $('dayMotion'),
    rate = $('rainfall');
  const stormControls = $('stormControls'),
    manual = $('triggerLightning'),
    soft = $('softFlash'),
    status = $('strikeReading');
  let rainSetting = 2,
    stormSetting = 15,
    regularWind = target.wind,
    stormWind = 5.8;
  let previousStrike, previousWait;
  function strikeStatus() {
    if (stormControls.hidden) return;
    const wait = Math.ceil(lightning.remaining);
    if (wait !== previousWait) {
      previousWait = wait;
      manual.disabled = wait > 0;
      manual.querySelector('span').textContent = wait > 0 ? '间隔 ' + wait + ' 秒' : '触发闪电';
      manual.title = wait > 0 ? '等雷光消退后再触发，避免连续闪烁' : '在远处山坡上触发一次闪电';
    }
    if (previousStrike !== lightning.last) {
      const hit = (previousStrike = lightning.last);
      status.textContent = hit
        ? (hit.person?'击中人物':'上次雷击距此约 ' + Math.round(hit.distance) + ' 米') + ' · 声音延迟 ' + hit.delay.toFixed(1) + ' 秒'
        : '等待云层放电';
    }
    soft.checked = lightning.soft;
  }
  manual.onclick = () => {
    const started = lightning.trigger();
    strikeStatus();
    if (started && innerWidth < 760) {
      show(false);
      trigger.focus({ preventScroll: true });
    }
  };
  soft.onchange = () => {
    lightning.soft = soft.checked;
  };
  $('beckon').onclick=()=>{
    show(false);
    window.dispatchEvent(new Event('guanshan-beckon'));
  };
  const caption = panel.querySelector('.paneltop small');
  caption.innerHTML =
    '<button id="physicsToggle" aria-expanded="false" aria-controls="physicsReadout" title="查看模拟气温、相对湿度、局部风速和重力">物理模拟 <span>水分 ×120</span><svg viewBox="0 0 16 16"><path d="M3 6L8 11L13 6"/></svg></button>';
  panel.insertAdjacentHTML(
    'beforeend',
    `<div id="physicsReadout" hidden>
   <div class="meteo">
    <span>气温<output id="airTemperature"></output></span>
    <span>相对湿度<output id="relativeHumidity"></output></span>
    <span>庭前风速<output id="courtWind"></output></span>
    <span>侧巷风速<output id="alleyWind"></output></span>
    <span>月亮高度<output id="moonAngle"></output></span>
    <span>月面受光<output id="moonPhase"></output></span>
   </div>
   <p>场景按北京时间模拟。月相为估算，星点为模拟分布。风速在离地 1.7 米处模拟。重力 9.81 m/s²，每秒 60 步。蓄水和蒸发加快 120 倍。</p>
 </div>`,
  );
  const details = $('physicsReadout'),
    toggle = $('physicsToggle');
  toggle.onclick = () => {
    details.hidden = !details.hidden;
    toggle.setAttribute('aria-expanded', String(!details.hidden));
    readings();
    if (!details.hidden) panel.scrollTop = panel.scrollHeight;
  };
  const local = {};
  const speedAt = (x, z) => {
    climate.windAt(x, 1.7, z, local);
    return Math.hypot(local.x, local.z).toFixed(1) + ' m/s';
  };
  let preset = 0,
    playing = false,
    last = -1;
  function show(open) {
    panel.hidden = !open;
    trigger.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('adjusting', open);
    if (open) readings();
  }
  function motion(active) {
    playing = active;
    run.setAttribute('aria-pressed', String(active));
    run.querySelector('span').textContent = active ? '暂停' : '推移';
    run.querySelector('path').setAttribute('d', active ? 'M6 3V15M12 3V15' : 'M5 3L15 9 5 15Z');
    run.title = active ? '暂停昼夜推移' : '连续推移昼夜';
  }
  let nightLabel = false, stormLabel = false, windLabel;
  function weatherLabel() {
    nightLabel = state.sun.alt < -4;
    trigger.classList.toggle('isNight', nightLabel);
    buttons[0].textContent = nightLabel ? '晴夜' : '晴天';
    stormLabel = climate.stormOverride;
    trigger.querySelector('span').textContent = stormLabel ? '雷暴天气 · 暴雨' : buttons[preset].textContent + ' · ' + windLabel;
  }
  function clockLabel() {
    const value = format(target.hour);
    $('dialTime').textContent = value;
    time.setAttribute('aria-valuetext', '北京时间 ' + value);
  }
  function refresh() {
    const speed = +breeze.value;
    target.wind = speed;
    target.angle = +angle.value;
    target.cloud = preset === 0 ? 0 : preset === 1 ? 0.823 : 1;
    const before = target.storm;
    target.storm = preset === 3 ? 1 : 0;
    if (target.storm !== before) lightning.update();
    target.rate = preset >= 2 ? +rate.value : 0;
    const word =
      speed === 0 ? '无风' : speed < 1.6 ? '轻风' : speed <= 3.4 ? '微风' : speed <= 5.5 ? '和风' : '劲风';
    if (preset === 2) rainSetting = +rate.value;
    if (preset === 3) stormSetting = +rate.value;
    buttons[2].textContent = rainSetting > 8 ? '强雨' : rainSetting > 2 ? '阵雨' : '小雨';
    windLabel = word;
    weatherLabel();
    clockLabel();
    $('dialWind').textContent = word + ' ' + speed.toFixed(1) + ' m/s';
    $('rainDial').textContent = Number(rate.value).toFixed(1) + ' mm/h';
    $('rateBox').hidden = preset < 2;
    stormControls.hidden = preset !== 3;
    strikeStatus();
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(preset === i)));
  }
  function readings() {
    strikeStatus();
    $('sunAngle').textContent = state.sun.alt.toFixed(1) + '°';
    $('solarFlux').textContent = Math.round(state.illumination) + ' W/m²';
    $('stoneWet').textContent = Math.round(state.wet * 100) + '%';
    if (!details.hidden) {
      $('airTemperature').textContent = state.temperature.toFixed(1) + ' °C';
      $('relativeHumidity').textContent = Math.round(state.humidity * 100) + '%';
      $('courtWind').textContent = speedAt(1, 11.4);
      $('alleyWind').textContent = speedAt(10.11, 1.2);
      $('moonAngle').textContent = state.moon.alt.toFixed(1) + '°';
      $('moonPhase').textContent = Math.round(state.moon.fraction * 100) + '%';
    }
    last = state.time;
  }
  trigger.onclick = () => show(panel.hidden);
  $('watchClouds').onclick = () => {
    show(false);
    window.dispatchEvent(new CustomEvent('guanshan-storm-view'));
  };
  $('watchStars').onclick = () => {
    if (document.body.classList.contains('in-arena')) return;
    motion(false);
    climate.setHour(21, true);
    time.value = target.hour;
    // Use the same preset handling as a manual switch out of a thunderstorm,
    // including restored wind, residual water and pending thunder.
    buttons[0].click();
    readings();
    show(false);
    window.dispatchEvent(new CustomEvent('guanshan-star-view'));
  };
  $('shutWeather').onclick = () => {
    show(false);
    trigger.focus();
  };
  buttons.forEach(
    (b, k) =>
      (b.onclick = () => {
        if (k !== preset) {
          if (preset === 3) {
            stormWind = +breeze.value;
            breeze.value = regularWind;
          }
          if (k === 3) {
            regularWind = +breeze.value;
            breeze.value = stormWind;
          }
          rate.value = k === 3 ? stormSetting : rainSetting;
        }
        preset = k;
        refresh();
      }),
  );
  time.oninput = () => {
    motion(false);
    // Only a direct slider gesture should snap the continuous solar clock
    // to the slider's 15-minute intervals.
    climate.setHour(+time.value);
    refresh();
  };
  run.onclick = () => motion(!playing);
  for (const elm of [breeze, rate, angle]) elm.oninput = refresh;
  angle.onchange = angle.oninput;
  $('normalDay').onclick = () => {
    motion(false);
    climate.reset();
    regularWind = target.wind;
    stormWind = 5.8;
    rainSetting = 2;
    stormSetting = 15;
    preset = 0;
    time.value = target.hour;
    breeze.value = target.wind;
    angle.value = target.angle;
    rate.value = 2;
    refresh();
    readings();
  };
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !panel.contains(e.target) && !trigger.contains(e.target)) show(false);
  });
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && !panel.hidden) {
        show(false);
        trigger.focus();
        e.stopImmediatePropagation();
      } else if (panel.contains(e.target)) e.stopImmediatePropagation();
    },
    true,
  );
  // The simulation is authoritative for the initial values and for reset.
  time.value = target.hour;
  breeze.value = target.wind;
  angle.value = String(target.angle);
  refresh();
  readings();
  return (dt) => {
    if (playing) {
      climate.setHour(target.hour + dt * 0.168);
      time.value = target.hour;
      clockLabel();
    }
    if (nightLabel !== (state.sun.alt < -4) || stormLabel !== climate.stormOverride) weatherLabel();
    if (!panel.hidden && state.time - last > 0.164) readings();
  };
}
