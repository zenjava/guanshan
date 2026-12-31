import { formSkills } from '../../features/equipment/domain/form-skills.js';

const arts = {
  palm:[1.38,512], rulai:[.58,184], xianglong:[.79,264],
  ziya:[.65,204], yang:[1.23,469], nezha:[1.49,713], lei:[1.63,345], yun:[.76,232],
  taiyi:[.88,292], jing:[.56,155], wenzhong:[1.05,219], gongming:[.97,307],
  qiong:[1.51,801], bi:[1.17,567], longji:[.69,270], tuxing:[.61,138],
  huang:[.87,385], deng:[1.66,608],
};
const swords = [[1.29,598],[1.47,763],[.67,246]];

function resonance(ctx, action, hz, duration, gain, bend, wave) {
  const start = ctx.currentTime, end = start + duration;
  const osc = ctx.createOscillator(), envelope = ctx.createGain();
  osc.type = wave;
  osc.frequency.setValueAtTime(hz, start);
  osc.frequency.exponentialRampToValueAtTime(hz * bend, end);
  envelope.gain.setValueAtTime(.001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + .023);
  envelope.gain.exponentialRampToValueAtTime(.001, end);
  osc.connect(envelope).connect(action);
  osc.onended = () => { osc.disconnect(); envelope.disconnect(); };
  osc.start(start);
  osc.stop(end);
}

export function playSkillSound({ctx,action,play,has}, {form,formSound,skill,index,ultimate,impact}) {
  const [rate,hz] = formSound || formSkills[form]?.sound || arts[skill] || swords[(index ?? 1) - 1] || swords[0];
  const heavy = hz < 300;
  if (impact) {
    resonance(ctx,action,ultimate ? 79 : hz * .48,ultimate ? .85 : .21,ultimate ? .24 : .11,.54,'triangle');
    if (has('thunder') && (heavy || ultimate)) play('thunder',action,ultimate ? .83 : .26,0,ultimate ? .86 : 1.62,5100,.09,ultimate ? 1.75 : .45);
    return;
  }
  resonance(ctx,action,hz,ultimate ? 1.09 : .31,ultimate ? .16 : .098,ultimate ? 2.45 : heavy ? .67 : 1.55,heavy ? 'triangle' : 'sine');
  if (has('wind')) play('wind',action,ultimate ? 1.34 : .59,0,1.43+rate,6600+hz*3,1.95,ultimate ? 2.4 : .57);
  if (has('knife')) play('knife',action,form ? .32 : .28,-.06,rate,9000);
}
