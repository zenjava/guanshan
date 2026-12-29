// A fixed seed keeps the printed hill contours identical on refresh and across builds.
const repeat=(count,fn)=>Array.from({length:count},(_,i)=>fn(i)).join('');
function noise(seed) {
  return () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function hill(seed, points, color, roughness=1) {
  const rand=noise(seed);
  const ridge=[];
  function draw(x,y,u,v) {
    if(u-x<=9){ridge.push(Math.round(x)+' '+Math.round(y));return}
    const mid=x+(u-x)*(.35+rand()*.31), h=y+(v-y)*(mid-x)/(u-x)+(rand()-.5)*Math.pow(u-x,.72)*roughness;
    draw(x,y,mid,h);draw(mid,h,u,v);
  }
  for(let i=1;i<points.length;i++)draw(...points[i-1],...points[i]);
  return `<path fill="${color}" d="M${ridge.join(' ')} ${points.at(-1).join(' ')}V905H-1Z"/>`;
}
function crown(seed) {
  const rand = noise(seed);
  return 'M'+repeat(58,i=>{
    const a=i*2*Math.PI/58, r=1+rand()*.21+.083*Math.sin(8*a)+.057*Math.cos(15*a);
    return Math.round(63*Math.cos(a)*r)+' '+Math.round(39*Math.sin(a)*r)+' ';
  })+'Z';
}
function cluster(seed,x,y,s) {
  const rand=noise(seed);
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path fill="#234240" d="${crown(seed)}"/>
    <path fill="#48735b" d="${crown(seed+8)}" transform="translate(4 -11) scale(.92 .82)"/>
    <path fill="#809455" d="${crown(seed+12)}" transform="translate(14 -22) scale(.78 .56)"/>
    <path fill="#c9b25d" d="${crown(seed+20)}" transform="translate(28 -33) scale(.49 .26)"/>
    <path fill="#e7bd66" d="${repeat(22,()=>`M${Math.floor(rand()*82)-22} ${Math.floor(rand()*30)-42}l7 -4 -4 5z`)}"/>
    <path stroke="#193737" fill="none" stroke-width="3" d="M-12 48Q10 0 43-22M-8 37 -32-5M0 20 0-25M12 6 49-3"/>
  </g>`;
}
const definitions=`
<linearGradient id="gs-horizon" x2="0" y2="100%">
  <stop stop-color="#9eb0a1"/><stop offset=".4" stop-color="#e7d6ac"/><stop offset="1" stop-color="#f7daa0"/>
</linearGradient>
<linearGradient id="gs-remote" x2="0" y2="100%">
  <stop stop-color="#789c93"/><stop offset=".31" stop-color="#bbc6aa"/><stop offset=".68" stop-color="#ffd597"/>
</linearGradient>
<linearGradient id="gs-near" x2="5%" y2="93%">
  <stop stop-color="#457974"/><stop offset=".53" stop-color="#93ac8e"/><stop offset=".86" stop-color="#ddd19b"/>
</linearGradient>
<linearGradient id="gs-green" x2="0" y2="86%">
  <stop stop-color="#215451"/><stop offset=".77" stop-color="#528370"/><stop offset="1" stop-color="#b4ae72"/>
</linearGradient>
<linearGradient id="gs-valley" x2="0" y2="80%">
  <stop stop-color="#55735a"/><stop offset=".65" stop-color="#264c41"/><stop offset="1" stop-color="#123736"/>
</linearGradient>
<linearGradient id="gs-shore" x2="0" y2="100%">
  <stop stop-color="#234941"/><stop offset=".53" stop-color="#0d3636"/><stop offset="1" stop-color="#082828"/>
</linearGradient>
<g id="gs-tree">
  <path fill="#213931" d="M-25 4C-7-70-6-124-9-187L-54-241-8-200Q-13-246-26-276L-2-227 24-297 5-221 67-276 9-205-1-170Q22-183 65-221L27-178 84-181 13-168C-6-140-8-88-6-50L3-3Z"/>
  <path d="M-2-170Q-7-101-18-28M2-186Q6-226 14-252" stroke="#937342" fill="none" stroke-width="3"/>
  ${cluster(17,-56,-219,.84)}${cluster(33,41,-235,.92)}${cluster(11,53,-180,.64)}
  ${cluster(7,-26,-251,.85)}${cluster(43,28,-281,.71)}
</g>
<g id="gs-tuft">
  <path fill="#244935" d="${crown(21)}"/>
  <path fill="#567446" d="${crown(124)}" transform="translate(3 -9) scale(.94 .77)"/>
  <path fill="#96a552" d="${crown(113)}" transform="translate(14 -21) scale(.79 .5)"/>
  <path fill="#edc060" d="${crown(211)}" transform="translate(23 -33) scale(.5 .28)"/>
</g>
<g id="gs-mist">
  <path d="M0 37Q78 34 119 25Q183 15 217 23Q247 3 300 8Q332 11 350 18Q399 11 447 23L650 32L417 35L459 40L234 38L206 43Z" fill="#ffefcb"/>
  <path d="M148 48 239 46 379 49 219 51ZM351 0 447 3 382 5Z" fill="#ffffe5" opacity=".75"/>
</g>
<path id="gs-bird" d="M0 0Q27 -3 41 13Q59 -12 94 -13Q63 -6 50 18L61 21 48 24 39 39 40 27 30 35 36 21Q23 6 0 0Z" fill="#143a3a"/>`;
const horizon = hill(593,[[0,265],[125,242],[210,302],[326,226],[358,235],[489,355],[638,324],[846,500],[1239,338],[1368,238],[1423,294],[1515,218],[1600,259]],'url(#gs-horizon)',1.6)
  +hill(13,[[0,334],[98,294],[178,371],[362,318],[454,399],[718,509],[937,401],[1056,446],[1255,320],[1325,339],[1444,264],[1502,279],[1600,210]],'url(#gs-remote)',1.6);
const ridges = hill(92,[[0,241],[71,320],[143,293],[345,442],[486,459],[697,600],[899,521],[1120,490],[1215,411],[1360,442],[1486,385],[1551,308],[1600,332]],'url(#gs-near)',1.6)
  +hill(231,[[0,368],[99,433],[142,409],[263,472],[387,538],[600,584],[869,607],[1056,556],[1282,521],[1362,473],[1456,434],[1574,358],[1600,377]],'url(#gs-green)',1.45);
const valley = hill(341,[[0,465],[99,540],[186,504],[296,553],[458,629],[642,589],[833,626],[1014,584],[1200,596],[1323,540],[1491,496],[1600,428]],'url(#gs-valley)',2.1);


const tree=(x,y,s,dir=1)=>`<use href="#gs-tree" transform="translate(${x} ${y}) scale(${dir*s} ${s})"/>`;
const forest = tree(53,566,.76)+tree(171,621,.54)+tree(289,682,.49)
  +tree(1312,684,.51)+tree(1490,610,.54,-1)+tree(1574,610,1.09,-1);
const flank = tree(87,453,.71) + tree(1014,427,.89,-1);
const foot = `<path fill="#344e37" d="M-12 447L196 485 431 478 662 468 905 428 1106 399V558H-13Z"/>
  <path fill="#8b984e" d="M123 479 201 486 501 463 548 468 777 443 847 424 916 415 1088 392 1090 404 765 456 480 482 264 489 139 502Z"/>
  ${[[52,435,1.12],[108,449,.77],[190,487,.84],[267,503,.67],[345,500,.73],[417,500,.5],[500,498,.65],[581,498,.46],
    [940,430,.83],[866,454,.61],[773,470,.54],[1021,415,1.28],[1114,426,1.04]].map(([x,y,s])=>`<use href="#gs-tuft" transform="translate(${x} ${y}) scale(${s})"/>`).join('')}`;
function frond(x,y,size,flip,angle){
  return `<g transform="translate(${x} ${y}) scale(${flip*size} ${size}) rotate(${angle})">
  <path fill="none" stroke="currentColor" stroke-width="2" d="M0 90Q21 4 140-9M33 34 24-32M66 11 109 28"/>
  <path fill="currentColor" d="M32 26Q2 6 6-55Q32-21 32 26M32 33Q37-6 58-39Q56-3 32 33M29 41Q75 27 104 74Q61 43 29 41M49 22Q94 26 139 81Q111 33 49 22M66 11Q77-28 111-62Q85-16 66 11M86 4Q148 14 170 54Q134 24 86 4M104-5Q134-36 196-40Q150-21 104-5M118-6Q157-22 224 3Q171-5 118-6M139-6Q195-2 218 45Q188 15 139-6"/>
  </g>`;
}
const foreground = hill(944,[[0,556],[112,629],[238,669],[335,698],[491,704],[797,733],[985,705],[1124,681],[1296,681],[1450,621],[1600,535]],'url(#gs-shore)',1.25)
  + `<g stroke="#b8b467" stroke-width="1.2" fill="none" opacity=".42">
  ${repeat(7,i=>`<path d="M0 ${665+20*i}Q119 ${622+22*i} 297 ${694+i*10} T${616+i*9} ${730+i*18}M1600 ${610+23*i}Q1460 ${607+i*18} 1345 ${671+12*i}T${1042-19*i} ${728+i*14}"/>`)}
  </g>
  <g color="#174240">${frond(83,624,.99,1,-3)}${frond(1410,679,1.04,1,-44)}${frond(1513,601,.7,-1,-8)}</g>
  <g color="#092d2f">${frond(-32,622,1.65,1,-20)}${frond(172,759,1.24,1,-2)}${frond(1532,726,1.37,-1,-5)}${frond(1635,612,1.23,-1,-32)}</g>
  <g color="#688451">${frond(140,722,.6,1,-24)}${frond(1453,702,.7,-1,-24)}</g>
  <g color="#092929">${frond(5,842,1.8,1,-20)}${frond(1490,871,1.6,-1,-12)}${frond(1620,747,1.3,-1,-52)}</g>`;
module.exports = {definitions,horizon,ridges,forest,flank,valley,foot,foreground};

