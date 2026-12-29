// All times are relative to the actual strike, including pause and seeks.
// Reflex closure is fast, followed by a short seal and a slower release.
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)};
const windowAt=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
export function expression(state,pose){
  const a=pose.time-pose.first,b=a-pose.interval,c=b-pose.interval;
  const blink=Math.max(windowAt(a,-.091,-.026,.006,.107),
    .32*windowAt(b,-.055,-.008,.013,.096),windowAt(c,-.064,-.015,.018,.133));
  // An accommodation change before a strike, with delayed redilation.
  const focus=Math.max(windowAt(a,-.225,-.112,.018,.182),
    windowAt(b,-.194,-.036,.016,.153),windowAt(c,-.211,-.066,.018,.238));
  const pupil=1.21-.69*focus+.047*Math.sin(16*a);
  const inhale=Math.max(windowAt(a,-.47,-.195,-.12,.158),
    windowAt(c,-.54,-.201,-.089,.205));
  const exhale=Math.max(windowAt(a,-.162,-.062,.037,.246),
    windowAt(c,-.157,-.038,.049,.307));
  state.set(blink,pupil,inhale,exhale);
}
