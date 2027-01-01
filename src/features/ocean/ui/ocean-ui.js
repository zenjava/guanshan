import {courseChart,readout} from './course.js';
import css from './ocean.css';
import {local,outer,islands,landArea,globalPoint,radial,abyss} from '../../../world/ocean/domain/geography.js';
import {heights,spectra} from '../../../world/ocean/domain/waves.js';
import {ships} from '../domain/fleet.js';
import {species} from '../../../world/ocean/domain/ecosystem.js';
const button=(text,key,n='',on=false,disabled=false)=>`<button type="button" data-act="${key}" data-n="${n}" class="${on?'sel':''}" ${disabled?'disabled':''}>${text}</button>`;
const row=(items,pair=false)=>'<div class="rows '+(pair?'pairs':'')+'">'+items.join('')+'</div>';
function radar(f){
  const dots=f.contacts.map((e,i)=>{
    if(!e.life)return '';
    const x=102+(e.x-f.centre.x)*.093,y=94-(e.z-f.centre.z)*.093;
    const picked=i===f.target,c=picked?'#ffe19a':f.allowed(i)?'#ff9579':'#668c94';
    return `<g transform="translate(${x} ${y})" data-go="${i}"><circle r="15" fill="transparent" stroke="${picked?c:'none'}"/><circle r="5" fill="${c}"/><text y="-10" fill="${c}">${e.kind}0${i+1}</text></g>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 360 192" text-anchor="middle" font-size="11"><g stroke="#407a79" fill="none"><path d="M12 94H192 M102 4V184"/>${[30,60,89].map(r=>'<circle cx="102" cy="94" r="'+r+'"/>').join('')}</g>
  <path fill="#58efba40" d="M102 94L102 5A89 89 0 0 1 146 17Z"><animateTransform attributeName="transform" type="rotate" from="0 102 94" to="360 102 94" dur="5s" repeatCount="indefinite"/></path>
  <circle cx="102" cy="94" r="4" fill="#88edc8"/>${dots}
  <text x="275" y="42" font-size="16" fill="#f1d299">${f.active?'交战中':'停火'}</text><text x="275" y="68" fill="#fff">我方完整度 ${f.hp}%</text>
  <rect x="217" y="81" width="118" height="4" fill="#1f4847"/><rect x="217" y="81" width="${1.18*f.hp}" height="4" fill="#8bdfcc"/>
  <text x="275" y="112" fill="#b1d6d5">水雷威胁 ${f.hazard} · 已布 ${f.mine}</text><text x="275" y="134" fill="#b1d6d5">护航剩余 ${f.shield} 轮</text>
  <text x="275" y="164" fill="#f2d493">${f.contacts[f.target]?.name||'点选高亮目标'}</text></svg>`;
}
function commands(f,driving){
  const d=f.selected(),support=d&&!d.kinds,busy=!!f.mission;
  return radar(f)+row([button(f.active?'退出战斗':'进入战斗',f.active?'stop':'start','',!f.active),button('观察编队','flotilla','',false,driving),button('重置遭遇','reset','',false,busy)])+
  '<h3>01　舰艇</h3>'+row(ships.map((v,i)=>button(v,'ship',i,i===f.ship,busy)))+
  '<h3>02　设备 · '+ships[f.ship]+'</h3>'+row(f.systems[f.ship].map((v,i)=>button(v.name+'<small>'+v.action+' · 余 '+v.left+' 次</small>','device',i,i===f.device,busy||!v.left)),true)+
  (support?'<h3>03　支援己方编队</h3>':'<h3>03　攻击目标</h3>'+row(f.contacts.map((v,i)=>button(v.name+'<small>'+(v.life?v.life+'%':'已清除')+'</small>','target',i,i===f.target,busy||!f.allowed(i)))))+
  '<b>'+(d?.name||'待选设备')+'　→　'+(support?d.action:f.contacts[f.target]?.name||'待选目标')+'</b>'+
  '<div class="cmd">'+button('取消选择','cancel')+button(support?'确认支援':'确认攻击','send','',true,busy||!f.active||!(support||f.allowed(f.target)))+'</div><div class="receipt" role="status">'+f.message+'</div>';
}
function chart(st){
  const r=outer/100,lead=local(st.navigation.x,st.navigation.z);
  return `<svg class="chart" id="ocean-chart" viewBox="-44 -44 420 420" font-size="12" fill="#eef6ee">
  <defs><radialGradient id="bathymetry" cx="0" cy="0" r="1"><stop offset=".10" stop-color="#e6eab7"/><stop offset=".17" stop-color="#36c8b4"/><stop offset=".34" stop-color="#146786"/><stop offset=".8" stop-color="#0d365b"/><stop offset=".84" stop-color="#061831"/><stop offset="1" stop-color="#104265"/></radialGradient></defs>
  <path d="M0 0H${r} A${r} ${r} 0 0 1 0 ${r}Z" fill="url(#bathymetry)" stroke="#73a89b"/>
  ${Array.from({length:7},(_,i)=>'<circle r="'+(50+i*50)+'" fill="none" stroke="#9bdee621"/>').join('')}
  <circle r="40" fill="#45754d" stroke="#ffdf9e" stroke-width="3"/><text x="-19" y="4">观山村</text><text x="37" y="38">白沙湾</text>
  ${islands.map(o=>'<circle cx="'+o.e/100+'" cy="'+o.s/100+'" r="'+Math.max(2,o.scale/100)+'" fill="#65aa64" stroke="#f7dda1"/>').join('')}
  <text x="125" y="88">青屿</text><text x="${lead.e/100}" y="${lead.s/100}" text-anchor="middle">⚓ 福建舰</text><text x="201" y="218">海沟</text><text x="6" y="352">南 ↓</text><text x="316" y="-12">东 →</text>
  ${st.near?'<circle cx="'+st.e/100+'" cy="'+st.s/100+'" r="5" fill="#ff8658" stroke="#fff"/>':''}</svg>`;
}
export function oceanUI({s,waves,eco,fleet,climate,go,action,status}){
  const cssNode=document.createElement('style');cssNode.textContent=css;document.head.append(cssNode);
  const hud=document.createElement('div'),panel=document.createElement('div');
  hud.id='blue-hud';panel.id='blue-panel';panel.hidden=hud.hidden=true;
  const main=document.querySelector('main'),toolsRow=main.querySelector('.tour-row')||main;
  const monitor=document.createElement('div');
  monitor.id='attack-monitor';monitor.hidden=true;
  monitor.innerHTML='<output></output>'+button('退出跟拍　Esc','unfollow');
  main.append(monitor);
  function leave(){
    fleet.command('unfollow');monitor.hidden=true;
    window.removeEventListener('keydown',escape,true);
  }
  function escape(e){
    if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();leave()}
  }
  monitor.querySelector('button').onclick=leave;
  main.append(panel);toolsRow.append(hud);
  const course=courseChart(fleet,action,button);
  let tab='',last='',old='',visible=false;
  function close(){
    if(!monitor.hidden)leave();
    if(tab==='helm')action('rudder',0);
    tab='';panel.hidden=true;hud.hidden=!visible;
  }
  function open(key){
    if(fleet.mission?.follow)leave();
    if(tab==='helm')action('rudder',0);
    const driving=s.mode==='helm';
    if(driving&&key==='map')key='course';
    tab=key;panel.hidden=false;hud.hidden=!visible||!driving;last='';
    const tabs=driving?[['course','海图定点'],['helm','驾驶'],['fleet','战斗'],['close','收起']]:
      [['ocean','海洋'],['map','海图'],['sea','海况'],['life','生态'],['fleet','舰队'],['close','关闭']];
    panel.innerHTML='<div class="head">'+tabs.map(([k,n])=>button(n,k,'',k===key)).join('')+'</div><div class="data"></div>';
    const body=panel.lastChild,st=status();
    if(tab==='course')course.mount(body);
    if(tab==='helm')body.innerHTML='<h3>手动驾驶　·　护航舰跟随</h3><output></output><div class="rudder">'+
      button('W 加速','gear',1)+button('A 左转','rudder',-1)+button('停船','halt')+button('D 右转','rudder',1)+button('S 减速','gear',-1)+
      '</div><small>点按加减档，按住左右转舵。收起后可用方向键或摇杆驾驶。</small>';
    if(tab==='map')body.innerHTML='<h3>东南海域 · 净水面 1,000 km²</h3>'+chart(st)+'<small>点击海图可直接抵达。16 座岛屿共 '+(landArea/1e6).toFixed(2)+' km²。</small>'+row([['ocean','白沙湾'],['reef','珊瑚礁'],['trench','海沟'],['flotilla','舰队'],['boat','游艇'],['village','回村']].map(([k,n])=>button(n,'go-'+k)))+row(islands.map((o,i)=>button(o.name,'island',i)))+'<h3>东南向海床剖面</h3><svg viewBox="0 0 340 110"><path d="M0 0 '+Array.from({length:321},(_,i)=>'L'+i+' '+abyss(4000+i*100,Math.PI/4)/90).join(' ')+' L320 100H0Z" fill="#487064"/><text y="44" x="9" fill="#fff">陆架　大陆坡　海盆</text><text y="102" x="210" fill="#fff">海沟 8000 m</text></svg>';
    if(tab==='sea'){
      const closest=heights.findIndex(h=>h>=waves.state.hs);
      const slider=(n,k,v,a,b,step)=>'<label>'+n+' <b>'+v+'</b><input data-range="'+k+'" type="range" min="'+a+'" max="'+b+'" step="'+step+'" value="'+v+'"></label>';
      body.innerHTML='<h3>太阳与潮汐</h3>'+slider('地方时','hour',climate.state.hour.toFixed(1),0,23.9,.1)+slider('潮时偏移 / h','tide',waves.state.offset,0,25,.1)+slider('海浪档位','grade',waves.state.grade??closest,0,20,1)+row(spectra.map((label,i)=>button(label,'spectrum',i,i===waves.state.preset)))+row([button('恢复实测','observed'),button('开启浪声','surf-sound')])+'<div class="values"></div><h3>下潜目标 · 米</h3>'+slider('深度','depth',s.goal,0,8000,1)+row([0,5,30,200,1000,8000].map(v=>button(v+' m','depth',v)))+'<small>在海域下潜后生效，接近海床自动停止。</small>'+row([button('开始潜水','dive'),button('返回水面','depth',0),button('回村','village')]);
    }
    tick();panel.scrollTop=0;
  }
  function tick(){
    const st=status(),q=waves.state,m=fleet.mission;
    if(m?.follow){
      const stage=m.hit?'命中 · 剩余 '+m.enemy.life+'%':m.unit===0?(m.time/m.duration<.38?'跟随舰载机':'跟随投弹'):m.unit===3?'跟随鱼雷':'跟随导弹';
      monitor.firstChild.textContent=stage+'　/　'+m.enemy.name;
      if(monitor.hidden){monitor.hidden=false;window.addEventListener('keydown',escape,true)}
    }else if(!monitor.hidden)leave();
    if(visible){
      const driving=s.mode==='helm',n=st.navigation;
      const sig=[s.mode,st.canTake,!!s.cast,!!n.target].join();
      if(old!==sig){
        old=sig;
        const parent=driving?main:toolsRow;
        if(hud.parentNode!==parent)parent.append(hud);
        hud.classList.toggle('driving',driving);
        const tools=driving?[button('手动驾驶','manual','',!n.target),button('海图定点','course','',!!n.target),button('停船','halt'),button('交还指挥','release')]:
          [button('海洋','ocean'),st.canTake?button('接管舰队','take','',true):'',
           s.cast?button('收线','fish','',true):'',!['walk','swim'].includes(s.mode)?button('离开载具','exit'):''];
        hud.innerHTML='<output></output>'+tools.join('');
      }
      const label={boat:'游艇',swim:'游泳',surf:'冲浪',dive:'潜水'}[s.mode];
      hud.firstChild.textContent=driving?readout(n):s.cast?(st.bite?'已咬钩！快收线':'等待咬钩'):
        st.canTake?'福建舰 · 甲板':label?label+' · '+(s.mode==='dive'?st.submerged.toFixed(1)+' m · ':'')+s.speed.toFixed(1)+' m/s':'';
    }
    if(!tab)return;
    const body=panel.lastChild;
    if(tab==='course')course.update(body,st.navigation);
    if(tab==='helm')body.querySelector('output').textContent=readout(st.navigation);
    if(tab==='ocean'){
      const sig=[s.mode,!!s.cast,st.island,st.canTake].join();
      if(sig!==last){
        last=sig;
        body.innerHTML='<h3>东南海域</h3><output></output>'+row([
          st.canTake?button('接管舰队','take','',true):button('登上福建舰','go-carrier'),
          button('观察编队','go-flotilla'),button('回村','village')])+
          '<h3>海上活动</h3>'+row([['shell','拾贝'],['surf','冲浪'],['boat','游艇'],['dive','潜水'],['fish',s.cast?'收线':'海钓']]
            .filter(([k])=>k!==s.mode&&(k!=='shell'||s.mode==='walk'&&!st.island&&!st.deck)).map(([k,n])=>button(n,k)))+
          '<small>登上福建舰后可接管编队，手动驾驶或在海图指定目的地。</small>';
      }
      body.querySelector('output').textContent=(st.island||st.deck||'东南海域')+' · 水深 '+st.depth.toFixed(1)+' m · WMO '+q.wmo+' 级'+(s.mode==='surf'?' · 乘浪 '+s.ride.toFixed(1)+' s':'');
    }
    if(tab==='fleet'){
      const sig=[st.canTake,s.mode,fleet.active,fleet.message,fleet.ship,fleet.device,fleet.target,!!fleet.mission].join('|');
      if(sig!==last){body.innerHTML=(s.mode==='helm'?'':row([st.canTake?button('接管舰队','take','',true):button('登上福建舰','go-carrier','',true)])+'<small>在福建舰甲板接管航行。下方为战斗指挥。</small>')+commands(fleet,s.mode==='helm');last=sig}
    }
    if(tab==='sea'){
      const gradeInput=body.querySelector('[data-range="grade"]');
      gradeInput.value=q.grade??heights.findIndex(h=>h>=q.hs);
      gradeInput.previousElementSibling.textContent=q.grade??'实测';
      gradeInput.setAttribute('aria-valuetext',(q.grade===null?'浮标实测':q.grade+' 档')+'，WMO '+q.wmo+' 级');
      body.querySelectorAll('[data-act="spectrum"]').forEach((b,i)=>b.classList.toggle('sel',i===q.preset));
      body.querySelector('[data-act="observed"]').disabled=q.grade===null;
      const sound=body.querySelector('[data-act="surf-sound"]');
      sound.textContent=st.surfSound?'关闭浪声':'开启浪声';
      sound.setAttribute('aria-pressed',String(st.surfSound));
      body.querySelector('.values').textContent='有效波高 '+q.hs.toFixed(2)+' m · WMO '+q.wmo+' 级 · 潮位 '+q.tide.toFixed(2)+' m · 水压 '+(st.pressure/1e6).toFixed(2)+' MPa';
    }
    if(tab==='life'){
      const a=st.eco,f=st.forest,sig=[f?.name,a.alive,a.births,a.deaths,a.arrivals,Math.floor(climate.state.time/5),s.shells.length,s.catch.length,Math.round(a.reef*100)].join();
      if(last!==sig){
        last=sig;
        const canopy=f?'<h3>'+f.name+' · 岛上植被</h3>'+f.species+' 种 · '+f.stems.toLocaleString('zh-CN')+' 株或丛'
          +(f.trees?' · 林区树冠 '+(100*f.forestCover).toFixed(1)+'% · 全岛 '+(100*f.landCover).toFixed(1)+'%<br>林区乔木 '+Math.round(f.density)+' 株/公顷':' · 迎风岩岸灌草'):'';
        body.innerHTML=canopy+'<h3>珊瑚礁 · 健康度 '+Math.round(a.reef*100)+'%</h3>共生藻活性 '+Math.round(a.symbionts*100)+'%，海葵保护小丑鱼。高温会导致白化。<h3>生命与食物网</h3>存活 '+a.alive+' · 新生 '+a.births+' · 迁入 '+a.arrivals+' · 死亡 '+a.deaths+' · 捕食 '+a.consumed+'<h3>收藏</h3>彩贝 '+(s.shells.join('、')||'暂无')+'<br>渔获 '+(s.catch.join('、')||'暂无')+'<h3>种群 / 食物</h3>'+species.map(v=>v.name+' × '+eco.web.live(v.name).length+'　←　'+(v.prey.join('、')||'藻类与有机物')).join('<br>')+'<h3>岛屿水量、植被与鸟群</h3>'+eco.habitats.map(v=>v.name+'　'+Math.round(v.water*100)+'% / '+Math.round(v.plants*100)+'% / '+v.animals+' 只').join('<br>');
      }
    }
  }
  function click(e){
    e.stopPropagation();
    const hit=e.target.closest('[data-go]');
    if(hit){fleet.command('target',+hit.dataset.go);tick();return}
    const map=e.target.closest('#ocean-chart');
    if(map){
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());
      if(Math.hypot(p.x,p.y)<37)go('village');else go('point',globalPoint(p.x*100,p.y*100));return;
    }
    const b=e.target.closest('button');if(!b)return;
    const k=b.dataset.act,n=+b.dataset.n;
    if(k==='close')close();
    else if(['ocean','fleet','map','life','sea','course'].includes(k))open(k);
    else if(k==='scale')course.scale();
    else if(k==='sail')course.send();
    else if(k==='helm')action('manual');
    else if(k==='rudder')return;
    else if(['take','manual','gear','release','halt'].includes(k))action(k,n);
    else if(['shell','surf','boat','fish','dive','exit'].includes(k)){close();action(k,n)}
    else if(k==='island')go(k,n);
    else if(k.startsWith('go-'))go(k.slice(3));
    else if(k==='flotilla'){go(k);open('fleet')}
    else if(k==='village')go(k);
    else if(tab==='fleet'&&k==='send'){
      fleet.command('send',undefined,{follow:true});
    }
    else if(tab==='fleet')fleet.command(k,n);
    else {action(k,n);if(k==='depth'){const input=panel.querySelector('[data-range="depth"]');input.value=n;input.previousElementSibling.textContent=n}}
    tick();
  }
  panel.addEventListener('pointerdown',e=>{
    const b=e.target.closest('[data-act=rudder]');if(!b)return;
    b.setPointerCapture(e.pointerId);action('rudder',+b.dataset.n);
  });
  panel.addEventListener('lostpointercapture',e=>{
    if(e.target.closest('[data-act=rudder]'))action('rudder',0);
  });
  for(const el of [hud,panel]){
    el.addEventListener('click',click);
    for(const name of ['pointerdown','wheel','keydown'])el.addEventListener(name,e=>e.stopPropagation());
  }
  panel.addEventListener('input',e=>{
    const k=e.target.dataset.range;if(!k)return;
    e.target.previousElementSibling.textContent=e.target.value;action(k,+e.target.value);
  });
  return {open,close,tick,visibility(v){if(visible!==v){visible=v;hud.hidden=!v||!!tab;tick()}}};
}
