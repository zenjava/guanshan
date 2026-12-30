import * as T from 'three';

// One tile is a branch with alternating sprays. Each blade has two curved
// edges and a slightly paler fold. Transparent margins keep the mip chain
// from borrowing the neighbouring branch.
export function bambooLeaves() {
  let seed = 973104;
  const rand = () => (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
  const side = 512;
  const canvas = () => {
    const surface = document.createElement('canvas');
    surface.width = surface.height = side*2;
    return surface.getContext('2d');
  };
  const twig = canvas(), tree = canvas();
  function blade(x,y,angle,length,tone) {
    const w = length*(.071+.055*rand());
    const arc = length*(rand()-.5)*.38;
    const gold = rand()*12;
    const col = k => 'rgb('+Math.round(k*tone*(99+gold))+','+
      Math.round(k*tone*(146+gold))+','+Math.round(k*tone*(52-gold))+')';
    twig.save();
    twig.translate(x,y);
    twig.rotate(angle);
    twig.beginPath();
    twig.moveTo(0,0);
    twig.bezierCurveTo(-w,-length*.14,arc-w,-length*.63,arc,-length);
    twig.bezierCurveTo(arc*.86,-length*.66,0,-length*.18,0,0);
    twig.fillStyle = col(.87);
    twig.fill();
    twig.beginPath();
    twig.moveTo(0,0);
    twig.bezierCurveTo(w,-length*.14,arc+w,-length*.53,arc,-length);
    twig.bezierCurveTo(arc*.86,-length*.66,0,-length*.18,0,0);
    twig.fillStyle = col(1.09);
    twig.fill();
    twig.beginPath();
    twig.moveTo(0,0);
    twig.quadraticCurveTo(arc*.24,-length*.38,arc,-length);
    twig.strokeStyle = col(1.21);
    twig.lineWidth = .79;
    twig.stroke();
    // The parallel veins follow the curl on both sides of the midrib.
    twig.strokeStyle=col(1.14);
    twig.lineWidth=.4;
    for(const hand of [-1,1]){
      twig.beginPath();twig.moveTo(0,0);
      twig.bezierCurveTo(hand*w*.43,-length*.19,arc+hand*w*.28,-length*.64,arc,-length);
      twig.stroke();
    }
    twig.restore();
  }
  function spray(x,y,angle,len,depth,sign) {
    const count = depth ? 10 : 6;
    for (let i=0;i<count;i++) {
      const t = i/count, a = angle + sign*(t-.4)*.46;
      const l = len/count, x1 = x+Math.sin(a)*l, y1 = y-Math.cos(a)*l;
      twig.lineWidth = (depth ? 5.7 : 2.4)*(1-.79*t);
      twig.strokeStyle = depth ? '#656f35' : '#768d45';
      twig.beginPath(); twig.moveTo(x,y); twig.lineTo(x1,y1); twig.stroke();
      const hand = i%2 ? 1 : -1;
      if (depth && i>0) {
        const size = (93+rand()*56)*(1-.63*t);
        spray(x1,y1,a+hand*(.92-.51*t+.21*rand()),size,0,hand);
      } else if (!depth && i>0) {
        const shade = .69+.41*rand()+.13*t;
        blade(x1,y1,a+hand*(.87-.36*t+.26*rand()),55+rand()*43,shade);
        if (i===count-1 || rand()<.24)
          blade(x1,y1,a-hand*.12,51+rand()*39,shade*1.14);
      }
      x=x1; y=y1;
    }
  }
  for (let k=0;k<4;k++) {
    twig.save();
    twig.translate((k%2)*side,(k>>1)*side);
    twig.beginPath(); twig.rect(3,3,506,506); twig.clip();
    spray(256,511,.12*(rand()-.5),327+rand()*36,1,k%2 ? 1 : -1);
    for (const s of [-1,1]) {
      spray(256,467,s*(.36+rand()*.3),123+rand()*60,0,s);
      spray(250,320,s*(.7+rand()*.3),93+rand()*68,0,s);
    }
    twig.restore();
  }
  // The distant level uses compact crowns assembled from the very same
  // branches. Shaded lower sprays are behind the sunlit emerging tips.
  // Store the lower, arching fans and the upright leaders in different
  // tiles. They sit at separate heights on the animated culm in 3D.
  tree.canvas.width=4*side;
  for (let k=0;k<8;k++) {
    const top=k>=4;
    tree.save();
    tree.translate((k%2+2*(+top))*side,((k%4)>>1)*side);
    tree.beginPath(); tree.rect(3,3,506,506); tree.clip();
    const count=top?31:37;
    for (let j=0;j<count;j++) {
      const v = j/(count-1), handed = j%2 ? 1 : -1;
      const a = handed*(top?.54+1.48*rand():1.03+1.29*rand())*(1-(top?.78:.47)*v*v);
      const w = (136+rand()*94)*(1-(top?.43:.27)*v*v);
      const tile = Math.floor(rand()*4);
      tree.save();
      tree.translate(256+24*Math.sin(v*5+k)+rand()*22-11,(top?382:329)-(top?241:176)*v+rand()*35);
      tree.rotate(a);
      tree.drawImage(twig.canvas,(tile%2)*side,(tile>>1)*side,side,side,-w*.5,-w,w,w);
      tree.restore();
    }
    tree.restore();
  }
  const texture = (source,name) => {
    const map = new T.CanvasTexture(source.canvas);
    map.name = name;
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 2;
    return map;
  };
  return { twig:texture(twig,'竹枝 · 披针叶'), tree:texture(tree,'竹梢 · 远景') };
}
