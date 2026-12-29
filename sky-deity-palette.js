// The same wardrobe controls the distant silhouette and the close-up rig.
// hands is the number of weapon grips, as opposed to free wrists for mudras.
const wardrobe = {
  ziya: {
    name:'姜子牙', phase:.68, size:[1.018,1.054,1.026], robe:true, elder:true, hands:1,
    cloth:0xf1ebdb, dark:0x103d45, lining:0x377d72, trim:0xffe4a1,
    gem:0x56c3a2, metal:0xca9341, hair:0xe6e5e0, skin:0xc89777,
  },
  yang: {
    name:'杨戬', phase:1.76, size:[1.065,1.128,1.048], hands:1,
    cloth:0x446789, dark:0x11253d, lining:0x274674, trim:0xd5e9ea,
    gem:0x52d1e6, metal:0xd7b06e, hair:0x171921, skin:0xd39e7e,
  },
  nezha: {
    name:'哪吒', phase:3.49, size:[.928,1.009,.958], hands:2, float:.119,
    cloth:0x972136, dark:0x4c1a27, lining:0xdf3421, trim:0xffda83,
    gem:0xe93b22, metal:0xeaad54, hair:0x23191d, skin:0xdca483,
  },
  lei: {
    name:'雷震子', phase:5.43, size:[1.153,1.157,1.152], hands:1,
    cloth:0x296665, dark:0x162e40, lining:0x914c28, trim:0xc2deb9,
    gem:0x5cf5ce, metal:0xd59039, hair:0x433025, skin:0xa66d51,
  },
  yun: {
    name:'云霄娘娘', phase:8.7, size:[.946,1.065,.96], robe:true, face:0, seed:4, float:.066,
    cloth:0xf1eaf0, dark:0x3f305c, lining:0x9064ab, trim:0xffebbc,
    gem:0x71c9b9, metal:0xd6a465, hair:0x231a25, skin:0xe3b08f,
  },
  taiyi: {
    name:'太乙真人', phase:1.16, size:[1.121,1.031,1.106], robe:true, elder:true,
    cloth:0xf4c170, dark:0x683329, lining:0xbc5927, trim:0xffdf9e,
    gem:0xe54317, metal:0xc08847, hair:0xd7d0c0, skin:0xddaa86,
  },
  jing: {
    name:'李靖', phase:5.011, size:[1.097,1.129,1.062], hands:1, beard:.116,
    cloth:0x784329, dark:0x271d25, lining:0x8f2822, trim:0xffe0a1,
    gem:0xdb3420, metal:0xd29849, hair:0x312522, skin:0xc38d70,
  },
  wenzhong: {
    name:'闻仲', phase:2.344, size:[1.119,1.14,1.091], hands:2, beard:.235,
    cloth:0x343241, dark:0x1b1a23, lining:0x60313b, trim:0xebe7d0,
    gem:0xa33922, metal:0xcba767, hair:0xa5a398, skin:0xaa795e,
  },
  gongming: {
    name:'赵公明', phase:.302, size:[1.141,1.115,1.12], hands:1, beard:.185,
    cloth:0x273947, dark:0x0f1e23, lining:0x225955, trim:0xffdf94,
    gem:0x32c9d4, metal:0xd49a46, hair:0x191719, skin:0x925e49,
  },
  qiong: {
    name:'琼霄娘娘', phase:1.411, size:[.959,1.086,.963], robe:true, face:2, seed:9, hands:2, float:.063,
    cloth:0xbadbe0, dark:0x203f63, lining:0x428799, trim:0xe4f4ef,
    gem:0x4edce5, metal:0xadcadb, hair:0x191d2e, skin:0xe4af8f,
  },
  bi: {
    name:'碧霄娘娘', phase:3.147, size:[.926,1.022,.945], robe:true, face:1, seed:6, float:.071,
    cloth:0xb3e4c4, dark:0x113e3f, lining:0x459a7c, trim:0xffe6a8,
    gem:0x8dea97, metal:0xd9ac55, hair:0x142726, skin:0xe7b593,
  },
  longji: {
    name:'龙吉公主', phase:5.967, size:[.933,1.059,.951], robe:true, face:3, seed:12, float:.045,
    cloth:0xe8f5f8, dark:0x364983, lining:0x5d9ed9, trim:0xffffff,
    gem:0x5cbaef, metal:0xb4c9e5, hair:0x161b29, skin:0xeab894,
  },
  tuxing: {
    name:'土行孙', phase:4.231, size:[.946,.77,.945], hands:2, beard:.053,
    cloth:0x996537, dark:0x472f25, lining:0x8c4124, trim:0xefce89,
    gem:0x8ab089, metal:0xae7f43, hair:0x3d2920, skin:0xb87d57,
  },
  huang: {
    name:'黄飞虎', phase:2.78, size:[1.128,1.153,1.106], hands:1, beard:.067,
    cloth:0xad6526, dark:0x35262a, lining:0xac331e, trim:0xffde91,
    gem:0xc52820, metal:0xe6a347, hair:0x281d1d, skin:0xc48c66,
  },
  deng: {
    name:'邓婵玉', phase:4.662, size:[.959,1.039,.967], face:0, seed:15, hands:1,
    cloth:0x8f2740, dark:0x32243d, lining:0xc85549, trim:0xffe5b5,
    gem:0x83cfba, metal:0xd5a765, hair:0x241b21, skin:0xdba27f,
  },
};

export function regent(id) {
  if (!Object.hasOwn(wardrobe,id)) throw new Error('Unknown deity '+id);
  const data=wardrobe[id];
  return {id, lady:data.face!==undefined, hands:0, float:0, ...data};
}
