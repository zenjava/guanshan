// Cut vinyl follows the sampled panels, including the bonnet as seen from
// the seat. The door stencils share the existing bodywork draw batches.
const ink=0x111b22,ivory=0xfff1d4;
const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
const segments=[[0,0,1,0],[1,0,1,1],[1,1,1,2],[0,2,1,2],[0,1,0,2],[0,0,0,1],[0,1,1,1]];
export function livery(car,shell,parts,body,cap,sidePoint){
  const L=car.length/2;
  const stripes={
    AE86:[[-.28,.19,ink],[-.064,.042,ivory]],
    FD3S:[[-.155,.135,ivory],[.02,.135,ivory]],
    BNR32:[[.16,.17,ivory],[.35,.055,ink]],
    CE9A:[[-.117,.234,ink],[-.17,.03,car.trim],[.14,.03,car.trim]],
    AP1:[[-.34,.13,car.trim],[-.186,.044,ink]]
  }[car.id];
  for(const side of [-1,1]){
    // Draw from the observer's left on each side of the car.
    const point=(x,y,lift)=>sidePoint(body(-.126-side*(x-.05*y)),.52-y,side,lift);
    const band=(x,y,w,h,c,lift)=>parts.skin(6,6,(u,v)=>point(x+w*u,y+h*v,lift),c);
    band(-.264,-.31,.528,.61,ink,.003);
    band(-.251,-.238,.502,.518,ivory,.005);
    for(let k=0;k<3;k++)band(-.242+k*.055,-.296,.035,.04,car.trim,.005);
    for(let i=0;i<2;i++){
      for(const seg of digits[Number(car.number[i])]){
        const [x,y,x2,y2]=segments[seg.charCodeAt(0)-97];
        band(-.204+i*.243+x*.164,-.197+y*.182,.048+(x2-x)*.164,.069+(y2-y)*.182,ink,.007);
      }
    }
    // Finned lower splitter and bumper-mounted quick releases.
    for(let j=0;j<3;j++){
      const x=side*(.151+j*.137);
      parts.quad([x,.182,L-.44],[x,.11,L-.32],[x,.108,L+.057],[x,.19,L+.05],ink);
      parts.beam(0x424449,[x,.111,L-.32],[x,.11,L+.058],.011);
    }
    parts.box(ink,side*.457,.342,L+.022,.32,.067,.017);
    for(let i=0;i<9;i++)parts.box(0x333940,side*(.324+.033*i),.342,L+.034,.012,.059,.012);
    for(const y of [.268,.413])parts.oval(0x93948e,side*.623,y,L+.023,.023,.023,.016,0,8,4);
  }
  function bonnet(batch,cabin=false){
    const start=-L+.09,end=cabin?-.71:car.screen-.06;
    for(const [x,width,color] of stripes){
      batch.skin(22,5,(u,v)=>cap(body(start+u*(end-start)),x+v*width,cabin?.019:.004),color);
      if(!cabin&&car.back<L-.15)
        batch.skin(14,5,(u,v)=>cap(body(car.back+.07+u*(L-car.back-.12)),x+v*width,.004),color);
    }
  }
  bonnet(shell);
  return bonnet;
}
