import {tint} from '../statues/mesh.js';

const {PI,cos,sin,hypot}=Math;
const tau=2*PI;
export const stoneTone={
  root:0x77796a,cut:0x897f70,deep:0x544e43,shade:0xa09989,
  face:0xbeb8a9,edge:0xd1cabc
};

// Carved contours share vertices between successive rows.
// Starting the seam at the back keeps the visible grain continuous.
// Each section is [elevation, half width, half depth, centre x, centre z, tone].
export function contour(a,rows,sides=10,shape){
  let width=0;
  for(const row of rows)width=Math.max(width,row[1],row[2]);
  const scale=tau*width*.32;
  const profile=rows.map(r=>r[5]??stoneTone.face);
  a.sheet(sides,rows.length-1,(u,v,j,i)=>{
    const [y,w,d,x,z]=rows[i],angle=tau*(u-.5);
    const p=[x+w*sin(angle),y,z+d*cos(angle)];
    return shape?shape(p,angle,i):p;
  },(u,v)=>profile[Math.round(v*(rows.length-1))],false,
    [scale,(rows.at(-1)[0]-rows[0][0])*.32]);
}

// Shallow triangular ridges for tool-cut lines. Endpoints taper into
// the stone and the rim catches light independently of the recessed face.
export function ridge(a,points,w,c=stoneTone.edge,depth=w){
  const n=points.length-1;
  const offsets=points.map((p,i)=>{
    const left=points[Math.max(0,i-1)],right=points[Math.min(n,i+1)];
    const dx=right[0]-left[0],dy=right[1]-left[1];
    const r=w*(i===0||i===n?.22:1)/(hypot(dx,dy)||1);
    return [dy*r,-dx*r];
  });
  a.sheet(2,n,(u,v,j,i)=>{
    const [x,y,z]=points[i],[dx,dy]=offsets[i];
    return [x+dx*(u*2-1),y+dy*(u*2-1),z+(j===1?depth*(i===0||i===n?.12:1):-.002)];
  },c,false,[.027,.19]);
}

// A roundel cut into the front plane (local +Z). Each petal has its own
// bevel and recessed V-channel. A small stone boss joins them at centre.
export function rosette(a,x,y,z,r,n=8){
  const {cut,shade,face,edge}=stoneTone;
  const tones=[face,edge,cut,shade,face,cut];
  const radius=[.012,.17,.27,.48,.83,1];
  const height=[.28,.26,.09,.24,.17,-.01];
  a.sheet(n*2,5,(u,v,j,i)=>{
    const t=u*tau,split=j%2===0&&i>2;
    const d=r*radius[i]*(split?.78:1);
    return [x+sin(t)*d,y+cos(t)*d,z+r*(split?.01:height[i])];
  },(u,v)=>v>.4&&Math.round(u*2*n)%2===0?cut:tones[Math.round(v*5)],false,[2*r,.5*r]);
}

// Open petals at the foot, then a short fluted lotus bud. Also used on
// the smaller posts of the treasure tower.
export function lotusBud(a,x,y,z,r){
  const {cut,face,edge}=stoneTone;
  contour(a,[
    [y,.63*r,.63*r,x,z,cut],[y+.41*r,r,r,x,z,face],
    [y+.99*r,.68*r,.68*r,x,z,edge],[y+1.54*r,.012*r,.012*r,x,z,face]
  ],8,([X,Y,Z],t,i)=>{
    const flute=i===1||i===2?1-.13*cos(4*t):1;
    return [x+(X-x)*flute,Y,z+(Z-z)*flute];
  });
}

// Stone volute with a helical furrow. A single indexed patch describes
// the boss, the winding lip and its shadow, with no extra decal or draw.
export function volute(a,x,y,z,r,hand=1){
  const {face,shade,cut,edge}=stoneTone;
  const hue=[cut,edge,face,shade,face,shade,face,shade,cut];
  a.sheet(8,4,(u,v,j,i)=>{
    const q=tau*u+v*3.52*hand,d=r*(.015+.985*v);
    const h=[.72,.87,.76,.52,-.14][i]-(j===0||j===8?.31:0);
    return [x+cos(q)*d,y+sin(q)*d,z+r*h];
  },(u,v)=>v===1?cut:hue[Math.round(8*u)],true,[1.4*r,.45*r]);
}

// Weathering on the undercuts and the joints is baked in vertex colours.
// No additional texture lookup, shadow caster or animation is needed.
export function pedestal(a){
  const {root,cut,shade,face,edge}=stoneTone;
  const rings=[
    [0,.93,1.045,root],[.097,.93,1.045,shade],[.154,.888,.997,edge],
    [.206,.842,.954,shade],[.254,.779,.901,cut],[.584,.779,.901,shade],
    [.621,.842,.963,cut],[.719,.943,1.062,face],[.758,.936,1.056,cut],
    [.788,.944,1.063,edge],[.87,.944,1.063,face],[.903,.91,1.03,edge]
  ];
  const outline=[[-.89,-1],[.89,-1],[1,-.89],[1,.89],[.89,1],[-.89,1],[-1,.89],[-1,-.89]];
  a.sheet(8,rings.length-1,(u,v,j,i)=>{
    const [y,w,d]=rings[i],[X,Z]=outline[j%8];
    return [X*w,y,Z*d];
  },(u,v)=>tint(rings[Math.round(v*(rings.length-1))][3],
    .95+.055*cos(3*tau*u+v*9)),true,[2.29,.31]);
  a.indexed((vertex,triangle)=>{
    const centre=vertex([0,.903,0],shade,.4,.4);
    const rim=outline.map(([x,z])=>vertex([x*.91,.903,z*1.03],edge,.4+x*.31,.4+z*.35));
    for(let i=0;i<8;i++)triangle(centre,rim[(i+1)%8],rim[i]);
  });
  for(let k=0;k<4;k++){
    const side=k%2,w=side?.811:.69;
    a.place([0,.416,0],1,()=>{
      const z=side?.78:.902;
      for(const s of [-1,1]){
        a.block(0,s*.123,z,w*2,.028,.033,face);
        a.block(s*w,0,z,.034,.275,.033,face);
        ridge(a,[[s*.087,.004,z],[s*w*.41,.068,z],[s*w*.66,-.054,z],
          [s*w*.82,-.028,z],[s*w*.84,.046,z],[s*w*.77,.052,z]],.023,face);
      }
      rosette(a,0,0,z,.122,6);
    },k*PI*.5);
  }
}

// A tapered stone stroke with variable radius and an elliptical section.
// Interpolate the centreline once per station. For an attached relief the
// hidden back can be omitted; a freestanding ribbon uses a full section.
// Knots are [x,y,z,radius,depth?].
export function stroke(a,knots,tone,steps=10,sides=6,full=false){
  const last=knots.length-1;
  const path=[];
  for(let i=0;i<=steps;i++){
    const u=i/steps*last,k=Math.min(last-1,Math.floor(u)),t=u-k;
    const A=knots[Math.max(0,k-1)],B=knots[k],C=knots[k+1],D=knots[Math.min(k+2,last)];
    const row=[];
    for(let j=0;j<5;j++){
      const p=A[j]??A[3],q=B[j]??B[3],r=C[j]??C[3],s=D[j]??D[3];
      row.push(q+.5*t*((r-p)+t*((2*p-5*q+4*r-s)+t*(3*q-3*r+s-p))));
    }
    path.push(row);
  }
  const frames=path.map((p,i)=>{
    const left=path[Math.max(0,i-1)],right=path[Math.min(steps,i+1)];
    const x=right[0]-left[0],y=right[1]-left[1],z=right[2]-left[2];
    const d=hypot(x,y)||1,l=hypot(x,y,z)||1;
    return [y/d,-x/d,-x*z/(d*l),-y*z/(d*l),d/l];
  });
  a.sheet(sides,steps,(u,v,j,i)=>{
    const [x,y,z,r,d]=path[i],[nx,ny,bx,by,bz]=frames[i];
    const q=(u-.5)*(full?tau:PI);
    const across=sin(q)*r,rise=cos(q)*d;
    return [x+across*nx+rise*bx,y+across*ny+rise*by,z+rise*bz];
  },tone,false,[.063,.207]);
}

// Small embedded bead with an uninterrupted highlight. Its back is buried.
export function bead(a,x,y,z,r,tone=stoneTone.edge){
  a.sheet(6,2,(u,v,j,i)=>{
    const q=u*tau,w=i===0?.03:i===1?.765:1;
    return [x+sin(q)*w*r,y+cos(q)*w*r,z+r*(i===0?1:i===1?.654:-.16)];
  },tone,false,[r*2,r*.5]);
}
