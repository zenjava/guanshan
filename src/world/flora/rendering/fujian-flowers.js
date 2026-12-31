import {offset, point, radial, turn, up} from './fujian-mesh.js';

const stemGreen=0x59723d, pollen=0xe8ad36;
const {sin,cos}=Math;

function axes(axis){
  const right=point().crossVectors(axis,Math.abs(axis.y)>.88?point(0,0,1):up).normalize();
  const side=point().crossVectors(axis,right);
  return a=>right.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a));
}

function corolla(mesh,p,axis,r,{n=5,color,edge=color,length=.86,cup=.22,width=.67,shape='petal',twist=0,center=pollen,stamens=5,style=.26},phase){
  const around=axes(axis);
  mesh.fruit(p,r*.22,r*.15,center);
  for(let j=0;j<n;j++){
    const a=phase+j*turn/n,side=around(a),bend=around(a+twist);
    const base=p.clone().addScaledVector(side,r*.11);
    const tip=p.clone().addScaledVector(bend,r*length).addScaledVector(axis,r*cup);
    mesh.blade(base,tip,axis,r*width,r*.19,color,shape,2,edge);
  }
  for(let j=0;j<stamens;j++){
    const a=phase+j*2.4,side=around(a);
    const tip=p.clone().addScaledVector(side,r*(.16+.26*j/Math.max(1,stamens))).addScaledVector(axis,r*style);
    mesh.stem(p,tip,r*.014,center);
    mesh.fruit(tip,r*.044,r*.029,center);
  }
}

function funnel(mesh,p,axis,r,{color,edge=color,len=.9,flare=.61,face=.22,phase=0,shape='petal'}){
  const around=axes(axis);
  const lip=p.clone().addScaledVector(axis,r*len);
  mesh.tube([p,p.clone().lerp(lip,.36),p.clone().lerp(lip,.74),lip],[r*.10,r*.15,r*.24,r*flare*.67],color,mesh.close?12:7,2);
  for(let j=0;j<5;j++){
    const side=around(phase+j*turn/5);
    const a=lip.clone().addScaledVector(side,r*flare*.50);
    const b=lip.clone().addScaledVector(side,r*flare).addScaledVector(axis,r*face);
    mesh.blade(a,b,axis,r*flare*.72,-r*.06,color,shape,2,edge);
  }
  return lip;
}

const openFlowers={
  schima:{color:0xf1ead9,width:.87,stamens:10,style:.26},
  chinaberry:{color:0xc695cf,edge:0xe8cee6,width:.40,center:0x723b8d,style:.53},
  gardenia:{color:0xfff2d8,edge:0xfffae9,n:8,width:.74,twist:.32,center:0xf0d2a3,stamens:0},
  jasmine:{color:0xf0ead7,edge:0xffffff,n:7,width:.48,twist:.14,center:0xd9ce9d,stamens:0},
  pittosporum:{color:0xd8c889,edge:0xfff1cd,width:.45,cup:.18,stamens:3},
  hibiscus:{color:0xb92e35,edge:0xf24d50,width:1.12,shape:'fringe',center:0x8d1926,style:.86,stamens:0},
  hypericum:{color:0xf2b51b,edge:0xffd143,width:.83,center:0xef8025,style:.54,stamens:19},
  dianthus:{color:0xa33b62,edge:0xec7399,width:.86,shape:'fringe',center:0xffb7cb,stamens:5},
  potentilla:{color:0xe3a928,edge:0xffd747,width:.74,stamens:10},
  star:{color:0xf2ebd0,edge:0xfffcf4,width:.53,twist:.69,cup:.08,stamens:0},
};

export const flowerSize={
  schima:.106,chinaberry:.048,azalea:.094,gardenia:.076,jasmine:.042,pittosporum:.026,
  hibiscus:.116,hypericum:.059,narcissus:.064,lycoris:.087,iris:.108,fringedIris:.085,
  chrysanthemum:.048,dianthus:.041,hosta:.048,potentilla:.031,violet:.035,
  wisteria:.043,honeysuckle:.059,trumpet:.072,star:.039,bougainvillea:.076,
};

export function flower(mesh,key,p,axis,r,phase){
  const around=axes(axis);
  const petal=(a,length,lift,w,bend,tone,shape='petal',endTone=tone)=>{
    const tip=p.clone().addScaledVector(around(a),r*length).addScaledVector(axis,r*lift);
    mesh.blade(p,tip,axis,r*w,r*bend,tone,shape,2,endTone);
  };
  if(openFlowers[key]){
    corolla(mesh,p,axis,r,openFlowers[key],phase);
    if(key==='hibiscus'){
      const tip=p.clone().addScaledVector(axis,r*.96);
      mesh.stem(p,tip,r*.041,0xd63a46);
      for(let j=0;j<12;j++){
        const a=j*2.4,t=.44+.039*j;
        const bead=p.clone().addScaledVector(axis,r*t).addScaledVector(around(a),r*.105);
        mesh.fruit(bead,r*.046,r*.034,pollen);
      }
      for(let j=0;j<5;j++)mesh.fruit(tip.clone().addScaledVector(around(j*turn/5),r*.08),r*.041,r*.04,0xc12d4e);
    }
  }else if(key==='narcissus'){
    corolla(mesh,p,axis,r,{n:6,color:0xe8ebd8,edge:0xfff9e9,width:.62,stamens:0},phase);
    const mid=p.clone().addScaledVector(axis,r*.30),tip=p.clone().addScaledVector(axis,r*.47);
    mesh.tube([p,mid,tip],[r*.21,r*.33,r*.37],0xf9bd23,mesh.close?18:8,2);
    mesh.fruit(mid,r*.16,r*.08,0xb4771e);
  }else if(key==='iris'||key==='fringedIris'){
    const fringe=key==='fringedIris',color=fringe?0x9e8ccd:0x4f55ac,edge=fringe?0xe3d8ef:0x7474cd;
    for(let j=0;j<3;j++){
      const a=phase+j*turn/3;
      petal(a,.99,-.24,.63,.28,color,fringe?'fringe':'petal',edge);
      petal(a,.60,-.036,.14,.12,0xffdd8b,'lance',0xfff5d2);
      petal(a+turn/6,fringe?.62:.40,fringe?.30:.94,.49,.16,color,'petal',edge);
    }
    mesh.fruit(p,r*.15,r*.12,edge);
  }else if(key==='lycoris'){
    for(let j=0;j<6;j++){
      const a=phase+j*turn/6;
      petal(a,.82,-.38,.16,.55,0xc4263b,'fringe',0xee4a58);
      const middle=p.clone().addScaledVector(around(a),r*.58).addScaledVector(axis,r*.44);
      const tip=p.clone().addScaledVector(around(a),r*1.23).addScaledVector(axis,r*.64);
      mesh.tube([p,middle,tip],[r*.020,r*.013,r*.010],0xe95563,4);
      mesh.fruit(tip,r*.037,r*.023,0xffa465);
    }
  }else if(key==='azalea'||key==='trumpet'||key==='hosta'){
    const color={azalea:0xcf4177,trumpet:0xe36239,hosta:0xeae7dc}[key];
    const edge={azalea:0xef6993,trumpet:0xf49446,hosta:0xfff9eb}[key];
    const lip=funnel(mesh,p,axis,r,{color,edge,len:key==='azalea'?.47:1.26,flare:key==='hosta'?.48:.88,phase});
    if(key==='azalea'){
      for(let j=0;j<7;j++){
        const side=around(phase+j*.56);
        const end=lip.clone().addScaledVector(side,r*(.24+.044*j)).addScaledVector(axis,r*.50);
        mesh.stem(p,end,r*.017,0xef9ca8);
        mesh.fruit(end,r*.036,r*.027,0x7b294c);
        if(j<4){
          const spot=lip.clone().addScaledVector(around(phase),r*(.47+.078*j)).addScaledVector(axis,r*(.03+.023*j));
          mesh.fruit(spot,r*.038,r*.01,0xa12957);
        }
      }
    }
  }else if(key==='chrysanthemum'){
    mesh.fruit(p,r*.38,r*.19,0xe1a21d);
    for(let j=0;j<15;j++)petal(phase+j*turn/15,1,-.11,.23,.14,0xf5c232,'spoon',0xffd553);
    for(let j=0;j<(mesh.close?17:7);j++){
      const bead=p.clone().addScaledVector(around(j*2.4),r*.34*Math.sqrt(j/17)).addScaledVector(axis,r*.155);
      mesh.fruit(bead,r*.050,r*.045,0xf3bd38);
    }
  }else if(key==='violet'){
    for(let j=0;j<5;j++)petal(phase+j*turn/5,j===0?1.04:.78,j===0?.09:.17,j===0?.82:.56,.14,0x6945a4,'petal',j===0?0xa788d4:0x8759bc);
    mesh.tube([p,p.clone().addScaledVector(axis,-r*.38),p.clone().addScaledVector(axis,-r*.65).addScaledVector(around(phase),r*.21)],
      [r*.17,r*.088,r*.023],0x7d5ca3,6,2);
    petal(phase,.57,.17,.22,.07,0xe6d5f3,'lance');
  }else if(key==='wisteria'){
    petal(phase,.88,.21,.89,.22,0x9e73bf,'petal',0xc6a7e0);
    petal(phase+2.63,.57,.52,.49,.13,0x8262ad);
    petal(phase+3.65,.64,.53,.49,.13,0x8262ad);
    mesh.fruit(p.clone().addScaledVector(axis,r*.22),r*.23,r*.17,0xece3a0);
  }else if(key==='honeysuckle'){
    const color=sin(phase)>.13?0xf1c74f:0xf8edd2;
    const lip=funnel(mesh,p,axis,r,{color,len:.85,flare:.33,phase});
    for(let j=0;j<5;j++){
      const tip=lip.clone().addScaledVector(axis,r*.52).addScaledVector(around(phase+j*.66),r*.33);
      mesh.stem(lip,tip,r*.015,color);
      mesh.fruit(tip,r*.043,r*.037,pollen);
    }
  }else if(key==='bougainvillea'){
    for(let j=0;j<3;j++){
      const a=phase+j*turn/3;
      petal(a,.98,.23,.84,.11,0xa82a74,'heart',0xd64d9a);
      const base=p.clone().addScaledVector(around(a),r*.17);
      funnel(mesh,base,axis,r*.30,{color:0xf2e5ca,edge:0xfaf3df,len:.61,flare:.58,phase});
    }
  }
  mesh.detail(p.clone().addScaledVector(axis,r*.24),r);
}

export function flowerSpray(mesh,key,p,a,r,rand){
  const parts={chinaberry:7,pittosporum:7,jasmine:3,gardenia:2,azalea:3,lycoris:5,honeysuckle:2,trumpet:4,wisteria:13}[key]||1;
  if(key==='wisteria'){
    const end=offset(p,a,.06,-r*7.2);
    mesh.tube([p,p.clone().lerp(end,.44),end],[r*.045,r*.033,r*.015],stemGreen,5);
    for(let j=0;j<parts;j++){
      const t=(j+.65)/parts,angle=a+j*2.399;
      const base=p.clone().lerp(end,t);
      const bud=offset(base,angle,r*.94*(1-.65*t),-.14*r);
      mesh.stem(base,bud,r*.024,stemGreen);
      flower(mesh,key,bud,radial(angle,1,-.9).normalize(),r*(1-.36*t),angle);
    }
    return;
  }
  for(let j=0;j<parts;j++){
    const angle=a+j*2.399;
    const q=parts===1?p:offset(p,angle,r*rand(.39,1.64),r*rand(.13,.61));
    if(parts>1)mesh.stem(p,q,r*.045,stemGreen);
    const y={lycoris:.52,trumpet:-.27,azalea:.33,hosta:-.29,honeysuckle:.08}[key]??1.18;
    flower(mesh,key,q,radial(angle,rand(.26,.95),y).normalize(),r*rand(.78,1.13),angle);
  }
}
