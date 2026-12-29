// Orthographic drawing in the same front-left view as the village's opening camera.
// Photo references: photos/3-8.jpg, photos/elevation.jpg, photos/porch.jpg.
// One storey is 120 units. Project the front and side independently, sharing the near post.
const front = 'matrix(1 -.08 0 1 354 433)';
const side = 'matrix(.31 .08 0 1 168 385)';
const repeat = (count, draw) => Array.from({length: count}, (_, i) => draw(i)).join('');
const use = (name, x=0, y=0) => `<use href="#gs-${name}" x="${x}" y="${y}"/>`;
const paints = `
<linearGradient id="gs-clay" x2="30%" y2="100%">
  <stop stop-color="#9f4434"/><stop offset=".21" stop-color="#d36743"/>
  <stop offset="1" stop-color="#ac462e"/>
</linearGradient>
<linearGradient id="gs-porch" x2="0" y2="100%">
  <stop stop-color="#1b2021"/><stop offset=".49" stop-color="#411f19"/>
  <stop offset="1" stop-color="#955238"/>
</linearGradient>
<linearGradient id="gs-pier" x2="13%" y2="100%">
  <stop stop-color="#8e7054"/><stop offset=".36" stop-color="#d7b793"/><stop offset="1" stop-color="#ffedc7"/>
</linearGradient>
<linearGradient id="gs-slate" x2="8%" y2="100%">
  <stop stop-color="#28434a"/><stop offset=".48" stop-color="#496268"/>
  <stop offset=".97" stop-color="#263c43"/><stop offset="1" stop-color="#172d32"/>
</linearGradient>
<linearGradient id="gs-sunlit" x2="100%" y2="20%">
  <stop stop-color="#ec974d" stop-opacity="0"/><stop offset=".85" stop-color="#ffc777" stop-opacity=".12"/>
  <stop offset="1" stop-color="#ffda96" stop-opacity=".34"/>
</linearGradient>
<pattern id="gs-bricks" width="48" height="16" patternUnits="userSpaceOnUse">
  <path fill="#ffcea3" opacity=".23" d="M0 4h9v4H0zM18 0h7v4h-7zM33 8h13v4H33zM10 12h10v4H10z"/>
  <path fill="#5e211a" opacity=".33" d="M30 4h11v4H30zM0 12h6v4H0zM6 8h12v4H6zM38 0h7v4h-7z"/>
  <path fill="none" stroke="#ffe6b4" opacity=".5" stroke-width=".62" d="M0 .3h48M0 4h48M0 8h48M0 12h48M4 0v4m14 0V0m7 0v4m13 0V0m7 0v4M0 4v4m9 0V4m12 0v4m9 0V4m11 0v4M6 8v4m12 0V8m6 0v4m9 0V8m13 0v4M0 12v4m10 0v-4m10 0v4m9 0v-4m12 0v4"/>
</pattern>
<pattern id="gs-granite" width="70" height="20" patternUnits="userSpaceOnUse">
  <path fill="#ffe3ae" opacity=".29" d="M0 0h42v10H0zM26 11h24v8H26z"/>
  <path fill="none" stroke="#423b33" opacity=".72" stroke-width=".9" d="M0 .4h70M0 10h70M42 0v10M26 10v10M50 10v10"/>
</pattern>
<pattern id="gs-lattice" width="6" height="13" patternUnits="userSpaceOnUse">
  <path fill="#291f1b" d="M0 0h6v13H0z"/>
  <path fill="#de9856" d="M1 0h1v13H1zM0 3h6v1H0z"/>
</pattern>
<pattern id="gs-tile" width="18" height="12" patternUnits="userSpaceOnUse">
  <path fill="#b5c4ad" opacity=".31" d="M0 0h9v2H0zM9 6h6v5H9z"/>
  <path fill="#0c222e" opacity=".42" d="M0 6h9v1H0zM9 0h9v1H9zM0 0h2v12H0zM9 0h1v12H9z"/>
  <path fill="#f1e0ba" opacity=".4" d="M3 0h.7v12H3zM11 0h.7v12H11z"/>
</pattern>
<pattern id="gs-fascia" width="8" height="6" patternUnits="userSpaceOnUse">
  <path fill="#4e281f" d="M0 0h8v6H0z"/><path fill="#f0955c" d="M1 0h4v3H1z"/>
</pattern>`;

const details = `
<g id="gs-window">
  <path fill="#512f23" d="M-17-23h35v47h-35z"/>
  <path fill="#ecd6ac" d="M-16-24h32v46h-32z"/>
  <path fill="#9d795e" d="M-14-22h27v42h-27z"/>
  <path fill="#193131" d="M-11-20h24v40h-24z"/>
  <path fill="#ffb756" opacity=".33" d="M-11 10 12-11v30h-23z"/>
  <path fill="none" stroke="#e9cd9b" stroke-width="1.5" d="M-7-20v40M-2-20v40M3-20v40M8-20v40M-12-3h25"/>
  <path fill="#ffebbf" d="M-17 20h34v3h-34zM-17-25h34v2h-34z"/>
</g>
<g id="gs-room">
  <path fill="url(#gs-porch)" d="M-47-119h94V-1h-94z"/>
  <path fill="#c7a07b" d="M-47-46h94v29h-94z"/>
  <path fill="#75432c" d="M-47-46h94v3h-94zM-47-21h94v4h-94z"/>
  <path fill="#c7a17c" d="M-43-97h43v48h-43z"/>
  <path fill="url(#gs-lattice)" d="M-39-95h35v42h-35z"/>
  <path fill="#6f3928" d="M-43-55h44v4h-44z"/>
  <path fill="#14262a" opacity=".42" d="M-47-117v80L47-79v-38z"/>
</g>
<g id="gs-door">
  <path fill="#7f8877" d="M-30-98h59v81h-59z"/>
  <path fill="#132926" d="M-26-97h51v80h-51z"/>
  <path fill="#80402b" d="M-25-95h14v77h-14zM18-95h6v77h-6z"/>
  <path fill="#3f211b" d="M-23-69h10v25h-10zM-23-41h10v19h-10z"/>
  <path fill="url(#gs-lattice)" d="M-24-97h47v17h-47zM-23-78h10v30h-10z"/>
  <path fill="#d4964e" d="M-26-80h51v1H-26zM-12-79h1v61h-1z"/>
  <path fill="#5b311c" d="M-31-21h57v5h-57z"/>
  <circle fill="#ffe5a3" cx="-14" cy="-43" r="1.7"/>
  <path fill="#b52c21" d="M-36-88h6v60h-6zM29-88h6v60h-6z"/>
  <path fill="none" stroke="#ffb858" stroke-width="3" stroke-dasharray="3 3" d="M-33-85v51M32-85v51"/>
  <path fill="#ffcc80" opacity=".21" d="M-11-27 17-44v22h-28z"/>
</g>
<g id="gs-column">
  <path fill="#806451" d="M-12 0v-65h24V0z"/>
  <path fill="url(#gs-pier)" d="M-6-64h18V0H-6z"/>
  <path fill="#484c42" opacity=".56" d="M-12-61h23l-1 10-2-6-3 16-2-11-4 14-1-11-3 5-2-7-1 22-4-8z"/>
  <path fill="#ffe8b6" d="M10 0v-63h2V0z"/>
  <path fill="#52443b" d="M-13 0h26v-3h-26z"/>
</g>
<g id="gs-upper-column">
  <path fill="url(#gs-clay)" d="M-12 0v-65h24V0z"/>
  <path fill="url(#gs-bricks)" d="M-12 0v-65h24V0z"/>
  <path fill="#ffebbe" d="M-12 0v-22h24V0z"/>
  <path fill="#351f1f" opacity=".45" d="M-12 0v-65h6V0z"/>
  <path fill="#fa9e65" d="M11-22v-42h1v42z"/>
</g>
<g id="gs-cap">
  <path fill="#572f20" d="M-15-68h30l-5 12h-21z"/>
  <path fill="#b59c79" d="M-15-68h30l-4 8h-22z"/>
  <path fill="#ffe5b4" d="M-16-69h32v3h-32zM-9-64h22v2H-9z"/>
  <path fill="#76503c" d="M-16-66h8l3 6h-6z"/>
</g>`;


// Arch intrados, radial brick joints, central pale keystone. The two small ends
// have a higher spring line. The left one upstairs is walled in around a window.
function arch(name, r, spring, closed=false) {
  const top = spring-r;
  const opening = `M-${r} 0V${spring}a${r} ${r} 0 1 1 ${2*r} 0V0Z`;
  const ring = (s) => `M-${s} ${spring}a${s} ${s} 0 1 1 ${2*s} 0`;
  const seams = repeat(r===35 ? 21:13,i=>{
    const rad = Math.PI*(1+i/(r===35 ? 20:12));
    const at = dist => Math.round(Math.cos(rad)*dist)+' '+Math.round(spring+Math.sin(rad)*dist);
    return 'M'+at(r)+'L'+at(r+7);
  });
  return `<g id="gs-${name}">
    <path d="${opening}" fill="${closed?'#c65e40':'none'}"/>
    ${closed?`<path fill="url(#gs-bricks)" d="${opening}"/>${use('window',0,-61)}<path fill="none" stroke="#f8deab" stroke-width="2" d="M-16 0v-26h32V0"/>`:
      `<path fill="#643728" d="M-${r} 0V${spring}a${r} ${r} 0 0 1 ${r} -${r}q-${r-6} 10 -${r-6} ${r}V0Z"/>`}
    <path d="${ring(r+3.7)}" fill="none" stroke="#a2412a" stroke-width="7.4"/>
    <path d="${ring(r+7.7)}" fill="none" stroke="#f9b580" stroke-width="1.1"/>
    <path d="${ring(r)}" fill="none" stroke="#f8bc8e" stroke-width="1.25"/>
    <path d="${seams}" fill="none" stroke="#ffd3a0" stroke-width="1" opacity=".76"/>
    <path d="M-4 ${top-9}h8l-1 9h-6z" fill="#ffebbe"/>
  </g>`;
}
const posts = [12,70,162,254,346,438,530,588];
const bays = [41,116,208,300,392,484,559];
const outline = bays.map((x,i)=>{
  const small = i===0||i===6;
  const r = small?17:35, h=small?76:67;
  return `M${x-r} 0V-${h}a${r} ${r} 0 1 1 ${2*r} 0V0`;
});
function storey(upper) {
  const interior = bays.map((x,i)=>{
    if(i===3)return use('room',x)+use('door',x);
    if(i===5||i===6)return `<g transform="translate(${x} 0) scale(-1 1)">${use('room')}</g>`;
    return use('room',x);
  }).join('');
  const arcade = `M0-120h600V0H0Z${outline.join('Z')}Z`;
  const caps=posts.map(x=>use('cap',x)).join('');
  const rails=upper?`<path fill="#765b42" d="M6-26h580v8H6z"/><path fill="#fce2af" d="M6-26h580v5H6z"/>`:'';
  return `<g id="gs-${upper?'second':'first'}">
    <path fill="#302421" d="M0-120h600V0H0z"/>
    ${interior}
    <path fill="#371e1a" opacity=".46" d="M0-119h600v47L0-41Z"/>
    <path fill="#a68463" d="M0-17h600V0H0z"/>
    <path fill="#f7d9a0" d="${bays.map((x,i)=>`M${x+(i===0||i===6?15:26)}-13l-${i===0||i===6?28:48} 13h${i===0||i===6?28:48}z`).join('')}"/>
    <path fill="url(#gs-clay)" fill-rule="evenodd" d="${arcade}"/>
    <path fill="url(#gs-bricks)" fill-rule="evenodd" d="${arcade}"/>
    ${bays.map((x,i)=>use(i===0&&upper?'blind':i===6||i===0?'end':'span',x)).join('')}
    ${rails}
    ${posts.map(x=>use(upper?'upper-column':'column',x)).join('')}
    ${caps}
    <path fill="#642c21" d="M0-120h600v7H0z"/>
    <path fill="#e58852" d="M0-117h600v1H0z"/>
    <path fill="#7a634e" d="M-4-119h608v-7H-4z"/>
    <path fill="#ffe1a9" d="M-4-126h608v4H-4z"/>
    <path fill="url(#gs-sunlit)" d="M0-118h600V0H0z"/>
  </g>`;
}
// Paint the porch interior through the open arches rather than cutting out the façade with filters.
function levels(upper) {
  const name=upper?'second':'first';
  const y=upper?-120:0;
  return `<g transform="${side}"><g transform="translate(0 ${y})">
    ${use(name)}<path fill="#162f34" opacity=".53" d="M0-126h600V0H0z"/>
  </g></g>
  <g transform="${front}">${use(name,0,y)}</g>`;
}
const plinth = `
<path fill="#cfad74" d="M-5 427 933 350 1072 401 143 496-5 461Z"/>
<path fill="#ffe2a1" d="M298 443 965 389 1047 409 368 468Z"/>
<path fill="#917451" d="M143 496 1072 401v47L143 544Z"/>
<path fill="url(#gs-granite)" transform="matrix(1 -.102 0 1 143 496)" d="M0 0h929v47H0z"/>
<path fill="#ffd995" d="M143 492 1060 399v4L143 497Z"/>
<g transform="${front}">
  <path fill="#897454" d="M-6-2h613v26H-6z"/>
  <path fill="url(#gs-granite)" d="M-6-2h613v26H-6z"/>
  <path fill="#dadaae" d="M-6-2h613v4H-6z"/>
  <path fill="#443126" d="M202 38l32-18h147l15 18z"/>
  ${repeat(4,i=>`<g transform="translate(${i*4} ${i*8})">
    <path fill="#866848" d="M235 0h130v8H235z"/>
    <path fill="#f1d5a1" d="M235 0l-5-3h130l5 3z"/>
    <path fill="#ffebbf" d="M235 0h130v1.5H235z"/>
    <path fill="#615742" d="M235 0l-5-3v8l5 3z"/>
  </g>`)}
</g>`;


// The tall hip and the modestly upturned ridge are deliberately different from
// the much steeper swallow-tail gables of the older courtyard behind this house.
const roof = `
<g transform="${front}">
  <path fill="url(#gs-fascia)" d="M-3-248h606v17H-3z"/>
  <path fill="#ec9556" d="M-1-231h604v2H-1z"/>
  <path fill="#351f1b" d="M-9-249h618v8H-9z"/>
  <path fill="#131f24" d="M-11-251h622v5H-11z"/>
</g>
<path fill="#14282b" d="M156 128 346 182v10l-190-53Z"/>
  <path fill="#99472e" d="M419 84 443 61 463 89Z"/>
  <path fill="#f1ad6a" d="M443 64l-16 16 19-3z"/>
<path fill="url(#gs-slate)" d="M154 132 443 61 465 68 348 186Z"/>
  <path fill="url(#gs-tile)" transform="matrix(.78 .21 -1.62 .65 157 129)" d="M3.4 3.5 89.7-133 119-132 250 7Z"/>
<path fill="#0a222d" opacity=".33" d="M154 132 443 61 465 68 348 186Z"/>
<path fill="#f8da9d" d="M154 132 438 60 443 62 162 133Z"/>
<path fill="#112e35" d="M152 131 348 182 348 188 154 136Z"/>
<g transform="${front}">
  <path fill="url(#gs-slate)" d="M-13-249Q87-316 96-347L294-347Q386-306 613-249Z"/>
  <path fill="url(#gs-tile)" transform="skewX(38)" d="M182-249Q334-316 367-347L565-347Q625-306 808-249Z"/>
  <path d="${repeat(46,i=>`M${96+Math.floor(i*4.4)}-344Q${100+Math.floor(i*6.2)}-320 ${-9+Math.floor(i*13.7)}-248`)}" stroke="#0f2832" stroke-width="1.7" fill="none" opacity=".54"/>
  <path fill="url(#gs-sunlit)" d="M-13-249Q87-316 96-347L294-347Q386-306 613-249Z"/>
  <path d="M-13-248Q84-311 94-350M294-350Q400-304 613-250" fill="none" stroke="#122e34" stroke-width="8"/>
  <path d="M-13-250Q82-313 94-353M294-353Q401-307 614-251" fill="none" stroke="#e4c893" stroke-width="2.4"/>
  <path fill="#192e33" d="M-16-251h631v6H-16z"/>
  <path fill="none" stroke="#b69c75" stroke-width="2.5" stroke-dasharray="5 4" d="M-12-248h624"/>
  <path fill="#263f44" d="M86-366Q97-356 113-358H280Q297-358 308-366L296-339 100-339Z"/>
  <path fill="url(#gs-tile)" d="M90-359Q100-352 115-354H279Q296-354 304-359L296-341 99-341Z"/>
  <path d="M86-366Q97-356 113-358H280Q297-358 308-366" fill="none" stroke="#10262d" stroke-width="4"/>
  <path d="M86-368Q97-358 113-360H280Q297-360 308-368" fill="none" stroke="#ffda8f" stroke-width="2"/>
  <path d="M98-341H296" stroke="#bd9972" stroke-width="2"/>
</g>`;

const wing = `
<path fill="#293335" d="M294 234 345 224v211l-51 10z"/>
<g transform="matrix(.8 .22 0 1 18 421)">
  <path fill="url(#gs-clay)" d="M0 0v-213h159V0z"/>
  <path fill="url(#gs-bricks)" d="M0 0v-213h159V0z"/>
  <path fill="#bda887" d="M0 0v-25h159V0z"/>
  ${[24,83,140].map(x=>use('window',x,-156)+use('window',x,-66)).join('')}
  <path fill="#10262a" opacity=".48" d="M0 0v-213h159V0z"/>
</g>
<g transform="matrix(1 -.08 0 1 145 456)">
  <path fill="url(#gs-clay)" d="M0 0v-211l87-28 89 28V0z"/>
  <path fill="url(#gs-bricks)" d="M0 0v-211l87-28 89 28V0z"/>
  <path fill="#f9dbad" d="M0 0v-25h176V0z"/>
  <path fill="#75301d" d="M0-118h176v6H0z"/>
  <path fill="#f79757" d="M0-112h176v2H0z"/>
  ${use('window',77,-162)}${use('window',147,-162)}${use('window',77,-71)}
  <path fill="url(#gs-sunlit)" d="M0-210h176V0H0z"/>
  <path fill="none" stroke="#54271f" stroke-width="7" d="M-3-207 Q52-213 80-230 Q88-234 97-229 Q122-213 179-207"/>
  <path fill="none" stroke="#ffe3ab" stroke-width="6" d="M-3-211 Q52-217 80-234 Q88-238 97-233 Q122-217 179-211"/>
  <path fill="#31484c" d="M-135-263 -42-285 41-262 183-217Q125-223 95-239 Q88-244 79-239 Q49-223-5-216Z"/>
  <path fill="url(#gs-tile)" transform="skewX(67)" d="M484-263 629-285 658-262 694-217Q650-223 658-239 Q662-244 642-239 Q575-223 504-216Z"/>
  <path fill="#1b373e" d="M-135-263 -43-284 90-240Q51-227-5-216Z" opacity=".5"/>
  <path fill="none" stroke="#10272e" stroke-width="6" d="M-7-217Q49-223 79-239Q88-244 95-239Q125-223 183-217M-43-284L87-242M-132-262L-5-216"/>
  <path fill="none" stroke="#ffdda1" stroke-width="1.8" d="M-45-287L89-244M-133-266 -46-287M-132-264L-5-219"/>
</g>`;

const sketch = `
<path fill="#fff2cd" opacity=".63" d="M12 205 101 176 157 195 157 132 439 60 643 51 662 43 651 60 967 135 955 141V395L342 448H320L145 456 18 420Z"/>
<g stroke="#70442b" fill="none" stroke-width="1.65" opacity=".94">
  <path d="M153 132 439 60 440 58Q455 66 474 65L643 51Q655 50 662 43L651 60Q779 104 967 135L955 141V395L342 448H320M153 132l193 51 621-48M345 183q90-62 101-108l207-16M346 183V448M153 132l1 90"/>
  <path d="M12 205 101 176l208 53 12 210-176 17L18 420Z M12 205l132 39 88-36 82 21M144 244v210M144 244l88-36-131-32"/>
  <path d="M145 340l176-14M206 265l32-3v46l-32 3zM276 259l32-3v46l-32 3zM206 354l32-3v46l-32 3z"/>
  <g transform="${front}">
    <path d="M0-243H600M0-236H600M0-144H600M0-121H600M0-118H600M0 0H600M0 20H600"/>
    <path d="M235 0l13 30h130L365 0M240 10h130M244 20h130"/>
    <g id="gs-archlines"><path d="${outline.join('')}"/></g>
    ${use('archlines',0,-120)}
  </g>
</g>`;

// A single reusable mask, so sunlight can travel across the actual masonry
// while the browser is busy decoding the terrain. No live filters or scene loop.
const light = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 556">
  <g stroke="white" stroke-width="2.6" fill="none" stroke-linejoin="round">
    <path d="M157 132 438 61 M13 205 101 177 233 207 M142 243 Q193 236 225 218 Q233 212 242 216 Q267 230 324 231"/>
    <g transform="${front}">
      <path d="M-13-250Q82-313 94-353M294-353Q401-307 614-251M86-368Q97-358 113-360H280Q297-360 308-368M-15-251h629M-2-124h605M5-146h579M-2-1h604M236 0h130m-126 8h130m-126 8h130m-126 8h130"/>
      <path d="${outline.join('')}"/>
      <path transform="translate(0 -120)" d="${outline.join('')}"/>
      <path stroke="none" fill="white" opacity=".13" d="M-13-249Q87-316 96-347L294-347Q386-306 613-249Z M1-237H599V0H1Z"/>
    </g>
  </g>
</svg>`;

module.exports = {
  definitions: paints + details + arch('span',35,-67) + arch('end',17,-76)
    + arch('blind',17,-76,true) + storey(false) + storey(true),
  sketch, plinth, lower:levels(false), upper:levels(true), wing, roof, light,
};

