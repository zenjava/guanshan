export const arenaSurface = {
  blocked:()=>!!document.querySelector('main[inert],dialog[open]'),
  overlay:()=>document.hidden || document.body.classList.contains('clean') ||
    !!document.querySelector('main[inert],dialog[open],#sound-panel:not([hidden]),#climate:not([hidden])'),
  show:()=>document.body.classList.remove('clean'),
  leave:()=>document.body.classList.remove('in-arena'),
  enter:()=>document.body.classList.add('in-arena'),
};
