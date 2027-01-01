// One compact contact per weapon. The ready pose and grip dimensions
// come from the equipped model's normal form. Angles are degrees, grip
// placement is centimetres relative to the shoulder line.
const basicMoves = {
 // name, seconds, contact, damage, yaw at prep, downward pitch at prep, hit pitch, hit roll, recovery yaw, recovery pitch
 dao:['斜切',.41,.45,18,-56,-28,5,-36,35,21],
 qiang:['短扎',.43,.48,23,13,9,-4,-13,4,-6],
 jian:['点剑',.38,.49,19,-28,-34,2,15,-5,14],
 ji:['横拦',.54,.5,25,61,-12,3,77,-38,9],
 fu:['短劈',.49,.52,24,-33,-63,8,-8,5,34],
 yue:['斜斩',.55,.51,28,51,-42,6,44,-26,24],
 gou:['回勾',.38,.43,17,34,3,-6,89,-34,-3],
 cha:['直刺',.42,.49,21,9,-9,1,4,5,8],
 bian:['点打',.36,.43,17,-48,-25,-2,-18,21,11],
 mace:['压打',.42,.45,20,-22,-54,9,7,10,23],
 chui:['侧击',.53,.5,29,-66,-13,8,-84,28,17],
 zhua:['下抓',.38,.47,16,-26,-55,0,-29,11,25],
 tang:['挑刺',.45,.48,22,9,32,-2,-21,-12,-22],
 gun:['直捣',.4,.46,19,14,-4,-2,-87,-4,1],
 shuo:['斜挑',.53,.51,26,-29,21,-2,-14,9,-16],
 bang:['当头棒',.56,.52,28,-21,-67,6,-4,18,27],
 guai:['横击',.37,.41,18,55,-9,2,88,-36,-6],
 liuxing:['摆锤',.61,.54,25,-62,-18,-3,-26,34,14]
};

const thrusts = new Set(['qiang','jian','cha','tang','gun','shuo']);

export function basicForm(base, createForm) {
  const {id,name,reach,tip,grip,color} = base;
  const [action,seconds,impact,damage,yaw,pitch,hitPitch,roll,exitYaw,exitPitch] = basicMoves[id];
  const side = Math.sign(yaw), pull = -pitch/68, start = grip ? -12.5 : -25;
  const move = createForm(id,name,action,seconds,impact,reach,tip,grip,color,[
    base.frames[0].slice(1),
    [impact*.56,yaw,pitch,roll*.62,start+(grip?6.1:11.6)*side,-22+29.4*pull,20.3,side*17],
    [impact,0,hitPitch,roll,grip?-8.7:-8.8,-13.2,48,-side*10],
    [impact+.165,exitYaw,exitPitch,roll*.76,start*.6-side*13.2,-18-exitPitch*.5,34,-side*19],
  ]);
  const zone = thrusts.has(id)
    ? {kind:'line', length:reach, width:.285}
    : {kind:'fan', radius:reach, sweep:(id==='chui'?75:56)*Math.PI/180};
  move.isBasic = true;
  move.skill = {
    description:action+' · '+reach+' 米内近身一击',
    sound:base.skill.sound,
    pulses:[{offset:0,damage,zones:[zone]}],
  };
  return move;
}
