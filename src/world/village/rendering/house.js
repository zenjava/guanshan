// The main storeys, wing and their openings are imported from the verified
// Sculta assembly. The hand-built detail pass uses the same dimensions.
import {origin,sides,box,cut,rod,quad,patch,tri,tint,pick,range,pi,flush,brickFace,rnd,markDeck,appendCad} from '../../graphics/model.js';
import {joinery, galleryLife} from './joinery.js';
import {grid,half,floor,storey,roof as dims,wing as annex} from '../../../../sculta/architecture.mjs';
const granite=0xe0e1df;
function smallWindow(x,y,z,width=.78,height=1.1,closed=false){
 // The glazing and bars sit behind the exterior face, in the pierced wall.
 const inner=z-.103;
 box(x,y,z-.244,width+.03,height+.03,.027,0x1c170e,'timber');
 for(const s of sides){
   cut(x+s*(width*.5+.046),y,z-.016,.091,height+.197,.147,granite,'grain',.004);
   cut(x,y+s*(height*.5+.048),z-.015,width+.016,.097,.155,granite,'grain',.004);
 }
 if(closed){
   for(let i=0;i<6;i++){
     const u=x+(i-2.5)*width/6;
     cut(u,y,inner+.018,width/6-.003,height,.038,tint(0xc1c3b9,range(.84,1.08)),'plaster',.002);
   }
   for(let k=-2;k<=2;k++)box(x+k*width*.226,y,inner+.049,.031,height,.031,0xe5e2d7,'grain');
 }else for(let i=0;i<5;i++){
   const u=x+width*(i-2)/6;
   rod([u,y-height/2,inner],[u,y+height/2,inner],.014,0x574034,.014,8);
 }
 box(x,y-.012,inner+.059,width,.035,.031,closed?0xcdd0ca:0x675a4d);
 cut(x,y-height*.5-.096,z+.014,width+.222,.033,.19,0xcac8b9,'grain',.004);
}
function ledgeGrowth(y){
 for(let s=0;s<4;s++){
   origin(0,0,0,s*pi/2);
     // Isolated clumps of grass lodged under the granite drip edge.
     for(let j=0;j<30;j++){
       let x=range(-8.5,8.5),H=y-.209,z=8.76;
       for(let i=0;i<range(6,17);i++){
         const X=x+range(-.09,.09),c=pick([0x597420,0x838334,0x3e5616]);
         tri([X,H,z],[X+.017,H,z],[X+range(-.085,.085),H+range(-.127,.021),z+range(.01,.11)],0x352d1e,'',c);
       }
     }
 }
 origin();
}
function floorSlabs(y,upper){

 // Film shows joints across the walk, with shorter pieces around corners.
 for(let side=0;side<4;side++){
   origin(0,0,0,side*pi/2);
   const z0=side%2===0?6.22:6.2;
   const left=side%2===0?-8.83:-6.22, right=-left;
   const n=Math.round((right-left)/.776);
   let x=left;
   for(let i=0;i<n;i++){
     const end=i===n-1?right:left+(right-left)*(i+1)/n+range(-.078,.075);
     let z=z0;
     let count=upper?1:(rnd()<.6?2:3);
     for(let j=1;j<=count;j++){
       const zn=j===count?8.83:z0+(8.83-z0)*j/count+range(-.27,.26);
       cut((end+x)*.5,y-.036,(z+zn)*.5,end-x-.003,.07,zn-z-.003,
        tint(upper?0xcbc8bd:0xdfd6bf,range(.84,1.1)),'grain',.004);
       z=zn;
     }
     x=end;
   }
 }
 origin();
}
function ceiling(y,upper,side){
 let extent=side%2===0?8.335:6.2;
 box(0,y+3.59,7.287,2*extent,.128,2.17,0x67503a);
 let n=Math.round(extent*2/(upper?.18:.63));
 for(let i=0;i<n;i++){
   const x=extent*((i+.5)*2/n-1);
   box(x,y+3.52,7.279,extent*2/n-(upper?.006:.002),.046,2.16,
     tint(upper?0xe2c7ac:0xebe1cc,range(.88,1.13)),upper?'timber':'grain');
 }
}
function services(y,side,level){
 // Supply lines fixed on the wall turn at the end of the corridor.
 const Y=y+3.472;
 const color=level?0x883b2b:0x89887d;
 rod([-7.185,Y,6.487],[7.185,Y,6.487],.011,color,.011,6);
 if(side<3){
   const u=side===0?(level?1.56:-1.56):-.6;
   rod([u,Y,6.487],[u,Y,7.29],.011,color,.011,6);
   rod([u,Y,7.29],[u,Y-.204,7.29],.009,0x454139,.009,6);
   const base=[0,.039,.066,.091,.126,.147,.165],r=[.032,.032,.037,.052,.051,.034,.002];
   for(let j=1;j<r.length;j++)rod([u,Y-.204-base[j-1],7.29],[u,Y-.204-base[j],7.29],r[j-1],j<2?0x51432c:0xe8e4d9,r[j],12,false);
 }
 if(side===1||side===2){
   if(level)for(const x of [grid[1],grid[2],grid[4],grid[5],grid[6]]){
     cut(x,y+1.85,8.905,.133,.103,.46,0xbabcb0,'grain',.007);
     box(x,y+1.85,9.137,.091,.054,.011,0x454337);
   }
   const H=y+(level?3.332:.134);
   rod([-8.78,H,8.783],[8.78,H,8.783],.016,0x807d71,.016,8);
   if(level){
     rod([-8.78,H+.064,8.783],[8.78,H+.064,8.783],.01,0x989a94,.01,6);
     for(const x of grid)box(x,H+.032,8.762,.034,.128,.085,0x63564d);
   }
 }
}


// Each family of clay pans drains along the actual fall of the slope. A
// rounded cover bridges two rows, with a separate lip over the next pan.
// Unlike a slate texture the channels stay continuous at grazing angles.
function roof(){
 const {extent:W,eave:y,rise:h,capX,capZ}=dims;
 const count=45,rows=43,arrises=37;
 const edges=[[-.5,.043],[-.456,.038],[-.391,.007],[0,0],[.391,.007],[.456,.038],[.5,.043]];
 const palette=[0x8f908a,0x818580,0x98938a,0x97978e,0x8f908c,0x808281,0x938d85,0x868687];
 const height=t=>y+h*t*(.81+.19*t);
 for(let j=0;j<4;j++){
   origin(0,0,0,j*pi/2);
   const m=W-(j%2?capX:capZ),cross=W-(j%2?capZ:capX);
   for(let i=0;i<count;i++){
     const x=s=>((i+.5+s)/count*2-1)*W,drift=range(-.018,.018);
     const shade=range(.9,1.085);
     for(let k=0;k<rows;k++){
       const end=(W-Math.min(Math.abs(x(-.5)),Math.abs(x(.5))))/cross;
       if(k/rows>=end&&i!==(count-1)/2)break;
       const lip=range(.006,.011),mark=range(-.0025,.0025);
       const brick=j%2===1&&(k===9||k===22||k===34)&&rnd()<.73;
       const col=tint(brick?pick([0xbc8269,0xc08a70,0x986858]):pick(palette),shade);
       const points=edges.map(([s,e])=>{
         const X=x(s),limit=(W-Math.abs(X))/cross;
         return [0,1].map(v=>{
           const t=Math.min(1,(k+v)/rows,limit);
           return [X,height(t)+e+mark+lip*(1-v),W-m*t+(k===0?(1-v)*drift:0)];
         });
       });
       for(let u=0;u<edges.length-1;u++){
         const [a,b]=points[u],[d,c]=points[u+1];
         if(a[2]===b[2]&&d[2]===c[2])continue;
         const p=[a,d,c,b],coords=p.map(([X,_,Z])=>[(X+.02*j)/2.43,(W-Z)/2.47]);
         const edge=u===0||u===edges.length-2;
         patch(p,coords,edge?tint(col,1.08):col,'fanTile');
         // A dark lapped joint. Edge tiles expose their full thickness at the eaves.
         const drop=k===0?.053:lip+.008;
         quad(a,d,[d[0],d[1]-drop,d[2]],[a[0],a[1]-drop,a[2]],0x49483f,'fanTile',.068,.015,k*.19,i*.148);
       }
     }
   }
   markDeck('roof 0.00 0.00');
   const edge=(t,r,H)=>[W-cross*t+r*.707,height(t)+H,W-m*t-r*.707];
   for(let k=0;k<arrises;k++){
     const a=k/arrises,b=(k+1)/arrises,pts=[[-.159,.014],[-.119,.136],[.119,.136],[.159,.014]];
     for(let u=0;u<3;u++){
       quad(edge(a,...pts[u]),edge(a,...pts[u+1]),edge(b,...pts[u+1]),edge(b,...pts[u]),
         tint(u===1?0xe3dfd0:0xc1c1ba,range(.79,1.09)),'step',.156,.21,.14,k*.215);
     }
     rod(edge(a,0,.132),edge(b,0,.132),.073,pick([0x625e53,0x757369,0x69635a,0x535047]),.064,8,false);
   }
   markDeck();
   box(0,y-.055,W-.127,2*W,.119,.277,0x774832,'timber');
   for(let i=-47;i<=47;i++)box(i*.1887,y-.126,W-.248,.129,.108,.327,0x995331,'timber');
   if(j%2===0)for(let k=0;k<11;k++){
     const p=(i,s)=>[s*(capX+.062),y+h+.55*(1-i/11)**1.37,1.255*i/11];
     for(const s of sides)rod(p(k,s),p(k+1,s),.071,0x655e56,.071,8,false);
     quad(p(k,-1),p(k,1),p(k+1,1),p(k+1,-1),0x797568,'fanTile',1.74,.059,0,.059*k);
     for(let j=-14;j<=14;j++){
       const a=p(k,1),b=p(k+1,1);a[0]=b[0]=.189*j;
       rod(a,b,.028,0x655f56,.028,6,false);
     }
   }
   flush();
 }
 origin();
 const ridge=t=>[(t-.5)*(2*capX+.15),y+h+.588+.073*(t*2-1)**4,0];
 markDeck('roof 0.00 0.00');
 for(let k=0;k<21;k++)rod(ridge(k/21),ridge((k+1)/21),.084,0x635e54,.08,9,false);
 markDeck();
 flush();
}
function wing(windows){
 const {x:X,z:Z}=annex;
 for(const [s,x,y,z,w,h,closed] of windows){
   origin(X,0,Z,s*pi/2);smallWindow(x,y,z,w,h,closed);
 }
 origin(X,0,Z,pi/2);
 for(const h of [.68,4.46]){
   for(const s of sides)cut(s*.728,h+1.172,2.386,.11,2.356,.16,granite);
   cut(0,h+2.345,2.394,1.567,.114,.18,granite);
   box(0,h+1.147,2.297,1.351,2.267,.05,0x603521,'timber');
 }

 for(let j=0;j<2;j++){
   origin(X,0,Z,j*pi);
   // Sculpted front parapet with a shallow central crown.
   const g=(n,h,d)=>[(n/20-1)*2.637,7.068+h+.58*(1-Math.abs(n/20-1))**1.63,7.514+d];
   for(let k=0;k<40;k++){
     let a=g(k,0,0),b=g(k+1,0,0);
     brickFace([[a[0],6.962,a[2]],[b[0],6.962,b[2]],b,a]);
     for(const [h,w,c] of [[.019,.068,0xc7b597],[.11,.047,0xeae5d7],[.179,.041,0x61564d]])
       rod(g(k,h,.019),g(k+1,h,.019),w,c,w,8,false);
   }
 }
 origin(X,0,Z);
 for(let z of [-3.76,3.76])for(let s of sides){
   for(let i=0;i<20;i++){
     let a=i/20,b=(i+1)/20;
     const p=(t,f)=>[f*2.594,7.089+.988*(1-t)**1.41,z+s*3.79*t];
     quad(p(a,1),p(a,-1),p(b,-1),p(b,1),0x898a83,'fanTile',2.61,.093,0,i*.093);
     for(let k=-7;k<=7;k++)rod(p(a,.131*k),p(b,.131*k),.037,0x706e67,.033,6,false);
     for(let d of sides){
       let A=p(a,d),B=p(b,d);
       quad(A,B,[B[0],6.962,B[2]],[A[0],6.962,A[2]],0xc17358,'arch',.121,.358,a,.49);
       rod(A,B,.073,0xccc1ae,.073,6,false);
     }
   }
   rod([-2.611,8.084,z],[2.611,8.084,z],.087,0x746e65);
 }
 origin();
 rod([-9.936,.042,7.948],[-9.936,7.108,7.948],.066,0x888f91,.066,12);
 for(let i=0;i<4;i++)rod([-9.936,1.1+i*1.7,7.948],[-9.936,1.197+i*1.7,7.948],.076,0x7c8382,.076,12);
 flush();
}

export function buildHouse({meshes,windows}){
 appendCad(meshes);
 flush();
 for(let level=0;level<2;level++){
   const y=floor+storey*level;
   floorSlabs(y,level);
   if(level)smallWindow((grid[0]+grid[1])/2,y+1.775,half+.201,.607,.886,true);
   for(let side=0;side<4;side++){
     origin(0,0,0,side*pi/2);
     joinery(y,side,level);
     ceiling(y,level,side);
     services(y,side,level);
   }
   origin();
   if(!level)ledgeGrowth(y+storey);
   flush();
 }
 galleryLife();flush();
 roof();wing(windows);
}
