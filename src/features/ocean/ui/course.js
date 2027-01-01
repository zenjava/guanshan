import {local,globalPoint,islands,outer,shore} from '../../../world/ocean/domain/geography.js';
import {clearRoute} from '../domain/navigation.js';

export function readout(n){
  return '福建舰 · '+String(n.heading).padStart(3,'0')+'° · '+n.gear+' 档 · '+n.gear*6+' m/s · '+
    (n.target?'距目标 '+Math.ceil(n.remaining)+' m':n.gear?'手动驾驶':'待命');
}
export function courseChart(fleet,action,button){
  let draft,wide=false;
  function mount(body){
    draft=null;wide=false;
    body.innerHTML='<h3>舰队海图　·　6 艘编队</h3><output></output>'+
      '<svg class="chart" id="course" viewBox="0 0 330 250"></svg><small class="route"></small>'+
      '<div class="cmd">'+button('全海域','scale')+button('全队出发','sail','',true,true)+'</div>'+
      '<small>按方向键可随时接管。抵达后全队停船。</small>';
  }
  function update(body,n){
    const svg=body.querySelector('#course'),centre=local(n.x,n.z),unit=wide?160:10;
    const left=wide?-7400:centre.e-165*unit,top=wide?-1800:centre.s-125*unit;
    const x=e=>(e-left)/unit,y=s=>(s-top)/unit;
    const point=p=>{const q=local(p.x,p.z);return [x(q.e),y(q.s)]};
    const [cx,cy]=point(n),p=draft||n.target,ok=p&&clearRoute(n,p);
    const color=ok?'#ffe09e':'#ff9586';
    let route='';
    if(p){
      const [u,v]=point(p);
      route=`<path d="M${cx} ${cy}L${u} ${v}" stroke="${color}" stroke-width="1.6" stroke-dasharray="5 4"/><circle cx="${u}" cy="${v}" r="6" fill="none" stroke="${color}" stroke-width="2"/>`;
    }
    svg.innerHTML=`<defs><pattern id="course-grid" width="25" height="25" patternUnits="userSpaceOnUse" x="${x(0)%25}" y="${y(0)%25}"><path d="M25 0H0V25" fill="none" stroke="#9cdbda38"/></pattern></defs>
    <path d="M${x(0)} ${y(0)}h${outer/unit}a${outer/unit} ${outer/unit} 0 0 1 ${-outer/unit} ${outer/unit}Z" fill="#105460"/>
    <rect width="330" height="250" fill="url(#course-grid)"/>
    <g fill="#77946d" stroke="#e3d5a7"><circle cx="${x(0)}" cy="${y(0)}" r="${shore/unit}"/>
    ${islands.map(o=>`<circle cx="${x(o.e)}" cy="${y(o.s)}" r="${Math.max(1.5,o.scale/unit)}"/>`).join('')}</g>
    ${route}${fleet.vessels.slice(0,wide?1:6).map((v,i)=>`<path transform="translate(${point(v)}) rotate(${n.heading}) scale(${i ? .48 : 1})" fill="${i?'#81eada':'#fff2cd'}" d="M0 -11L5 7 0 5 -5 7Z"/>`).join('')}
    <g fill="#e4f6ec" font-size="12"><text x="12" y="20">↑ 北</text><text x="261" y="239">${wide?'8 km':'500 m'}</text><path stroke="#fff" d="M260 223h50"/></g>`;
    svg.onclick=e=>{
      const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
      draft=globalPoint(left+q.x*unit,top+q.y*unit);update(body,n);
    };
    body.querySelector('output').textContent=readout(n);
    body.querySelector('.route').textContent=!p?'点击海面预览航线，确认后起航':!ok?'航线经过岛屿、浅滩或边界，请重新选点':
      (draft?'预览航程 '+Math.round(Math.hypot(p.x-n.x,p.z-n.z))+' m':'自动航行中，可重新选点');
    body.querySelector('[data-act=sail]').disabled=!draft||!ok;
    body.querySelector('[data-act=scale]').textContent=wide?'近海图':'全海域';
  }
  return {mount,update,scale(){wide=!wide},send(){if(draft)action('sail',draft)}};
}
