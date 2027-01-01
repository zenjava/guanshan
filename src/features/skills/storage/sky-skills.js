import {saves} from '../../../engine/resources/saves.js';
// The challenger, the book it drops, and the spell it teaches share an id.
// Only ids are persisted. Balancing a spell never invalidates an old book.
export const SKY_SKILLS = Object.freeze([
  {
    id: 'ziya', master: '姜子牙', name: '打神金印', book: '《打神金印》',
    description: '在目标脚下降下金印，震伤周围的对手。', color: '#ffcb64', cooldown: 5,
    damage: 40, radius: 3.2, delay: 0.46,
  },
  {
    id: 'yang', master: '杨戬', name: '天眼神光', book: '《天眼神光》',
    description: '天眼射出一道神光，贯穿直线上的对手。', color: '#75e8ff', cooldown: 4,
    damage: 36, radius: 1.15, delay: 0.18,
  },
  {
    id: 'nezha', master: '哪吒', name: '风火双轮', book: '《风火双轮》',
    description: '双轮夹击，前后两次灼伤目标及近旁的对手。', color: '#ff916c', cooldown: 5,
    damage: 24, radius: 2.55, delay: 0.36,
  },
  {
    id: 'lei', master: '雷震子', name: '风雷连击', book: '《风雷连击》',
    description: '落雷击中目标，电弧至多再传向两名对手。', color: '#c0abff', cooldown: 6,
    damage: 49, radius: 2.4, delay: 0.29,
  },
  {
    id: 'yun', master: '云霄娘娘', name: '混元金斗', book: '《混元金斗》',
    description: '金斗护身 4 秒，最多抵消 50 点伤害。', color: '#8ef0c7', cooldown: 10,
    shield: 50, duration: 4, delay: 0,
  },
  {
    id:'taiyi', master:'太乙真人', name:'九龙神火罩', book:'《九龙神火罩》',
    description:'九道火龙盘成罩，连续三次灼烧留在阵中的对手。',color:'#ff9752',
    cooldown:7,damage:21,radius:3.55,delay:.39,pulses:3,interval:.39,
  },
  {
    id:'jing', master:'李靖', name:'玲珑镇塔', book:'《玲珑镇塔》',
    description:'七重金塔从天而降，塔心震击，外圈随后再震一次。',color:'#ffd889',
    cooldown:6,damage:35,radius:2.3,delay:.48,pulses:2,interval:.37,ripple:4.15,
  },
  {
    id:'wenzhong', master:'闻仲', name:'雌雄雷鞭', book:'《雌雄雷鞭》',
    description:'两道雷鞭先后横扫、纵劈，交点中的对手会连中两鞭。',color:'#bdadff',
    cooldown:5.8,damage:26,radius:1.33,delay:.25,pulses:2,interval:.29,cross:true,
  },
  {
    id:'gongming', master:'赵公明', name:'定海珠阵', book:'《定海珠阵》',
    description:'二十四颗定海珠从四面压下，阵中对手受到两轮冲击。',color:'#64dfef',
    cooldown:6.5,damage:28,radius:3.18,delay:.32,pulses:2,interval:.46,
  },
  {
    id:'qiong', master:'琼霄娘娘', name:'流霞双剑', book:'《流霞双剑》',
    description:'双剑并行化作霞光，贯穿一条直线上的对手。',color:'#ffadd9',
    cooldown:4.5,damage:42,radius:1.44,delay:.22,linear:true,
  },
  {
    id:'bi', master:'碧霄娘娘', name:'金蛟剪', book:'《金蛟剪》',
    description:'两条金蛟在落点合剪，位于剪口中心的对手受到额外伤害。',color:'#bcefa8',
    cooldown:5,damage:33,radius:2.85,delay:.33,core:1.48,
  },
  {
    id:'longji', master:'龙吉公主', name:'四海潮生', book:'《四海潮生》',
    description:'四海瓶倾下水幕，三重浪依次向外扩散，换位也可能被追上。',color:'#83cbff',
    cooldown:6,damage:23,radius:1.92,delay:.27,pulses:3,interval:.32,ripple:4.88,
  },
  {
    id:'tuxing', master:'土行孙', name:'地脉突起', book:'《地脉突起》',
    description:'地脉从脚下隆起，近处的对手和前方一线上的对手都会受击。',color:'#e7bb83',
    cooldown:4.6,damage:38,radius:1.82,delay:.21,linear:true,
  },
  {
    id:'huang', master:'黄飞虎', name:'金枪破阵', book:'《金枪破阵》',
    description:'金枪穿阵，枪锋直击后再爆发一圈冲击。',color:'#ffd581',
    cooldown:5.4,damage:27,radius:1.21,delay:.18,pulses:2,interval:.31,linear:true,splash:3.38,
  },
  {
    id:'deng', master:'邓婵玉', name:'五色飞石', book:'《五色飞石》',
    description:'五枚飞石沿不同弧线接连落下，直击同一个落点。',color:'#ffb6a3',
    cooldown:5,damage:12,radius:2.15,delay:.24,pulses:5,interval:.115,
  },
].map(Object.freeze));

// The duel fallback is never a learned book or a saved equipment slot.
export const BREEZE_PALM = Object.freeze({
  id: 'palm', name: '破风掌', color: '#80f9df', book: '', cooldown: 3,
  damage: 26, radius: 1.7, delay: 0.22, description: '掌风远击，命中可打断近身攻击。',
});

// A traveller starts with both techniques. These have no NPC, no drop,
// no book slot and no effect on the completion count for the fifteen teachers.
export const PALM_ARTS = Object.freeze([
  {
    id:'rulai', name:'如来神掌', master:'天生掌法', innate:true, color:'#ffce73',
    description:'金掌凌空翻覆，压下莲纹重击。掌心伤害更高，随后震出一圈掌风。',
    cooldown:5.6, damage:30, radius:3.24, delay:.86, pulses:2, interval:.31, ripple:5.16, core:1.46,
  },
  {
    id:'xianglong', name:'降龙十八掌', master:'天生掌法', innate:true, color:'#ffbb48',
    description:'三叠掌劲，每叠六掌。金龙沿掌路穿行，追身贯击，最后一掌在落点爆开。',
    cooldown:6.4, damage:17, radius:1.38, delay:.51, pulses:3, interval:.425, linear:true, splash:3.58,
  },
].map(Object.freeze));
export const ALL_SKILLS=Object.freeze([...PALM_ARTS,...SKY_SKILLS]);

// Timings and footprints are shared by the duel and CS. The first five
// books keep their existing ids, effects, and save format.
export function spellPulses(skill) {
  const count=skill.pulses||(skill.id==='nezha'?2:1);
  return Array.from({length:count},(_,i)=>{
    const radius=skill.ripple?skill.radius+(skill.ripple-skill.radius)*i/(count-1):skill.radius;
    const splash=i===count-1&&skill.splash;
    return {
      index:i, delay:skill.delay+i*(skill.interval??skill.delay*.4),
      radius:splash||radius,
      // Keep the outer palm wind beyond the stamped disc. The strongest
      // strike must stay at its centre, not in a double-counted rim.
      inner:i&&skill.ripple?(skill.id==='rulai'?skill.radius+.0001:
        radius-(skill.id==='longji'?2.1:2.45)):0,
      linear:skill.id==='yang'||skill.linear&&!splash,
      cross:skill.cross, core:skill.core,
    };
  });
}

export function spellFactor(pulse, distance) {
  return pulse.core && distance < pulse.core ? 1.65 : 1;
}

export const getSkySkill = (id) => ALL_SKILLS.find((s) => s.id === id) || null;
export const ownsSkill = (data,id) => !!getSkySkill(id)?.innate || data.learned.includes(id);

const base = 'guanshan-sky-skills-v1';
const params = new URLSearchParams(globalThis.location?.search);
const qa = (params.get('qa') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'default';
const key = params.has('inspect') ? base + ':inspect:' + qa : base;

// Keep the game playable on file: URLs or in a private window where writing
// storage fails. A blocked write must not lose the book on the next read.
let session = null, equippedSkill, learnedSkills;
const cooling = new Map();
// Keep the active book and its recovery clock with the travelling player.
// Scene objects can be destroyed mid-cast. Swapping slots does not make a
// spell ready again, and time spent in a paused menu never advances a timer.
export function currentSkySkill(){
  if(equippedSkill===undefined)equippedSkill=getSkySkill(readSkySkills().equipped);
  return equippedSkill;
}
// The hand is a view of the player's learned books. A direct cast must
// never temporarily equip a different book or write a new save.
export function availableSkySkills() {
  if (!learnedSkills) {
    const data=readSkySkills();
    learnedSkills=Object.freeze(ALL_SKILLS.filter(skill=>ownsSkill(data,skill.id)));
  }
  return learnedSkills;
}
export function learnedSkySkill(id) {
  return availableSkySkills().find(skill=>skill.id===id);
}
export function skyRemaining(id){return cooling.get(id)||0}
export function useSkySkill(skill){
  const own=learnedSkySkill(skill?.id);
  if(!own || own!==skill || skyRemaining(own.id)>0)return false;
  cooling.set(own.id,own.cooldown);
  return true;
}
export function tickSkySkills(dt){
  if(!cooling.size||!(dt>0))return;
  for(const [id,t] of cooling){
    if(t<=dt+1e-8)cooling.delete(id);
    else cooling.set(id,t-dt);
  }
}
saves.watch(key,()=>{if(!session)equippedSkill=learnedSkills=undefined});
function known(list) {
  return Array.isArray(list) ? [...new Set(list.filter(id=>SKY_SKILLS.some(s=>s.id===id)))] : [];
}
export function readSkySkills() {
  const data = session ?? saves.load(key);
  const learned = known(data?.learned);
  const books = known(data?.books).filter((id) => !learned.includes(id));
  const equipped = ownsSkill({learned},data?.equipped) ? data.equipped : PALM_ARTS[0].id;
  return { books, learned, equipped };
}
function save(data) {
  learnedSkills=undefined;
  equippedSkill=getSkySkill(data.equipped);
  session = saves.save(key,data) ? null : data;
}

export function awardSkyBook(id) {
  const book = getSkySkill(id);
  if (!book || book.innate) return { book: null, duplicate: false };
  const data = readSkySkills();
  const duplicate = data.books.includes(id) || data.learned.includes(id);
  if (!duplicate) {
    data.books.push(id);
    save(data);
  }
  return { book, duplicate };
}

export function learnSkySkill(id) {
  const data = readSkySkills();
  const index = data.books.indexOf(id);
  if (index < 0) return false;
  data.books.splice(index, 1);
  data.learned.push(id);
  data.equipped = id;
  save(data);
  return true;
}

export function equipSkySkill(id) {
  const data = readSkySkills();
  if (!ownsSkill(data,id)) return false;
  if (data.equipped !== id) {
    data.equipped = id;
    save(data);
  }
  return true;
}
