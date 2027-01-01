// Each venue lays out its own HUD. Find a landing space for the whole deck
// against those live bounds, including the joystick and native CS controls.
// Recompute on a layout change, never in the animation loop.
export function placeDeck(dock, count, folded) {
  const w=innerWidth,h=innerHeight;
  const short=h<510, small=w<760||short;
  const margin=small?7:15;
  const avoid=[];
  for (const node of document.querySelectorAll(
    'button,a[href],select,input,[role=button],.tip,#joystick,[data-control=stick],#stick,#walker-controls,#stance-keys'
  )) {
    if(dock.contains(node)||node.hidden||node.closest('dialog'))continue;
    const rect=node.getBoundingClientRect();
    if(!rect.width||!rect.height||rect.width>w*.92&&rect.height>h*.55||rect.top>=h||rect.bottom<0)continue;
    const style=getComputedStyle(node);
    if(style.visibility==='hidden'||style.opacity==='0')continue;
    avoid.push(rect);
  }
  const yLimit=position=>Math.round(Math.max(margin,Math.min(h-margin,position)));
  const center=Math.round(w/2);
  let best;
  const sizes=short?[[46,38],[41,34]]:small?[[44,43],[39,38]]:[[72,62],[64,54],[56,49]];
  for(const [rank,[width,height]] of sizes.entries()) {
    const gap=small?3:5;
    const maxCols=Math.max(1,Math.min(short?13:12,count,Math.floor((w-2*margin+gap)/(width+gap))));
    for(const cols of new Set([maxCols,Math.ceil(count/Math.ceil(count/maxCols))])) {
      const rows=folded?0:Math.ceil(count/cols);
      const dx=folded?174:cols*(width+gap)-gap;
      const dy=(small?25:30)+rows*(height+gap);
      const cx=center-Math.floor(dx/2),bottom=h-margin-dy;
      if(bottom<0||dx>w)continue;
      const high=short?margin:margin+Math.round(h*.07);
      const starts=new Set([bottom,high,margin]);
      for(const rect of avoid) {
        starts.add(yLimit(rect.top-dy-7));
        starts.add(yLimit(rect.bottom+7));
      }
      for(const x of new Set([cx,margin,w-margin-dx])) {
        for(const y of starts) {
          if(y>bottom)continue;
          let cost=rank*35+Math.abs(x-cx)*.42+Math.abs(y-bottom)*.38;
          if(x<center+40 && x+dx>center-40 && y<h*.55 && y+dy>h*.4)cost+=175;
          for(const box of avoid) {
            const overlapX=Math.min(x+dx,box.right+3)-Math.max(x,box.left-3);
            const overlapY=Math.min(y+dy,box.bottom+3)-Math.max(y,box.top-3);
            if(overlapX>0 && overlapY>0)cost+=350+overlapX*overlapY;
          }
          if(!best||cost<best.cost)best={cost,x,y,dx,width,height,gap};
        }
      }
    }
  }
  if(!best)return;
  const style=dock.style;
  style.bottom='auto';
  style.left=best.x+'px';
  style.top=best.y+'px';
  style.width=best.dx+'px';
  style.setProperty('--cell-w',best.width+'px');
  style.setProperty('--cell-h',best.height+'px');
  style.setProperty('--cell-gap',best.gap+'px');
  dock.dataset.size=small?'small':best.width<70?'compact':'full';
}
