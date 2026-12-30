import {gates,stations,stationAt,altitudes,sections} from '../application/snow-course.js';
import {chuteProfile} from '../domain/snow-route.js';

// Render the actual surveyed lines. Widen the horizontal scale of the long
// narrow valley, as on a trail sign, to make close parallel routes legible.
export function drawTrailMap(route){
 const scaleX=x=>122+x*.243,scaleY=z=>24-z*.0918;
 const point=p=>scaleX(p.x).toFixed(1)+','+scaleY(p.z).toFixed(1);
 const poly=(a,b,plan={},d=0)=>{
   const n=Math.ceil((b-a)/12),pts=[];
   for(let i=0;i<=n;i++)pts.push(point(route.at(a+(b-a)*i/n,d,plan)));
   return 'M'+pts.join('L');
 };
 const contours=[];
 for(let i=0;i<20;i++){
   let path='';
   for(let j=0;j<=80;j++){
     const a=j*Math.PI/40,b=1.0+i*.125;
     const r=b*(46+4*Math.sin(4*a+i*.12)+3*Math.sin(7*a));
     path+=(j?'L':'M')+(52+Math.cos(a)*r+.18*Math.sin(a)*r).toFixed(1)+','+(133+Math.sin(a)*r*1.56).toFixed(1);
   }
   contours.push(`<path d="${path}Z"/>`);
 }
 const sites=stationAt.map(s=>route.at(s));
 const map=`<svg class="sn-trail" viewBox="0 0 296 405" role="img" aria-label="从峰顶至山谷的六段雪道和两条支线">
    <rect width="296" height="405" rx="16" fill="#e4f0f3"/>
    <g fill="none" stroke="#a2bdc5" stroke-width=".75" opacity=".64">${contours.join('')}</g>
    <g fill="none" stroke="#92b5c0" stroke-width=".75" opacity=".48" transform="translate(306 485) rotate(181) scale(.75 .78)">${contours.join('')}</g>
    <g fill="none" stroke-linejoin="round" stroke-linecap="round">
     <path stroke="#456071" stroke-dasharray="3 4" stroke-width="1.8" d="M${sites.map(p=>(scaleX(p.x)+18)+','+scaleY(p.z)).join('L')}"/>
     ${[['main',0,4650,{},'#df472c'],['black',1530,2130,{black:true},'#112833'],['blue',2895,3870,{blue:true},'#0871be']].map(([lane,a,b,plan,color])=>{
       const path=poly(a,b,plan);
       return `<path d="${path}" stroke="white" stroke-width="6.5"/><path data-line="${lane}" d="${path}" stroke="${color}" stroke-width="3.2"/>`;
     }).join('')}
    </g>
    <g fill="#244554" font-size="12" font-weight="600">
    ${gates.slice(0,-1).map((s,i)=>{
      const p=route.at((s+gates[i+1])*.5);
      const y=scaleY(p.z)+4;
      return `<text x="10" y="${y}">${String.fromCharCode(65+i)}　${sections[i]}</text>`;
    }).join('')}
    <text x="157" y="163">◆ ${chuteProfile.angle}° · ${chuteProfile.target} km/h</text><text x="203" y="261" fill="#136eaa">缓线</text>
    ${sites.map((p,i)=>`<g transform="translate(122 ${scaleY(p.z)})"><path stroke="#435f70" d="M0 0H21"/>
     <circle r="5.2" fill="white" stroke="#1c4055" stroke-width="2"/>
     <text x="28" y="4">${stations[i]}　${altitudes[i]} m</text></g>`).join('')}
    </g>
    <g id="sn-you"><circle r="11" fill="#e34020" opacity=".22"/><circle r="6.4" fill="#ff4b19" stroke="white" stroke-width="2.5"/></g>
  </svg>`;
 return {map,locate(node,run,state,lift){
   let x=state.x,z=state.z;
   if(lift.status.active){
     const p=lift.status;
     x=18/.243;z=sites[p.from].z+(sites[p.to].z-sites[p.from].z)*p.progress;
   }
   node.setAttribute('transform','translate('+scaleX(x)+' '+scaleY(z)+')');
 }};
}
