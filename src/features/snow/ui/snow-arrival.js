export function showSnowArrival(){
   const entry=document.createElement('div');
   entry.id='ridge-loading';
   entry.setAttribute('role','status');
   entry.innerHTML='<svg viewBox="0 0 86 35" aria-hidden="true"><path d="M2 32 21 10 29 17 41 2 56 21 65 11 84 32 M31 15 38 12 43 16 47 10 M17 15 22 18 26 14"/></svg>'+
     '<strong>霁雪岭</strong><span>正在准备雪道与索道</span><i></i>';
   document.body.appendChild(entry);
   return entry;
}
