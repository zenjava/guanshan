// Keep the original sampling budget, with live replacements for empty places.
// Only a death witnessed in this patch gets a short sinking animation.
export function schoolRoster(all){
  const groups=new Map(),actors=[];
  for(const animal of all){
    const {s,id}=animal;
    const stride=s.size>4?s.count:s.size>=1.5||s.form==='shrimp'?3:1;
    if(!groups.has(s))groups.set(s,{members:[],limit:Math.ceil(s.count/stride)});
    const actor={animal,body:null,selected:false,seen:false,sinking:false};
    const group=groups.get(s);
    if(id%stride===0)group.members.unshift(actor);
    else group.members.push(actor);
    actors.push(actor);
  }
  return function select(time,patch){
    for(const group of groups.values()){
      let free=group.limit;
      for(const a of group.members){
        const body=a.animal.body;
        if(body!==a.body||patch!==a.patch){
          a.body=body;a.patch=patch;a.seen=false;a.sinking=false;a.selected=false;
        }
        if(body.dead){
          if(a.seen&&!a.sinking){a.start=time;a.sinking=true}
          a.selected=false;
          const dt=time-a.start;
          if(body.decay>=1||dt>=4)a.sinking=false;
          if(a.sinking){
            a.y=Math.max(a.bed,a.surfaceY-.48*dt);
            a.opacity=1-(dt/4)**2;
          }
        }else if(a.selected)free--;
        a.seen=false;
      }
      for(const a of group.members){
        if(!free)break;
        if(!a.selected&&!a.body.dead){a.selected=true;free--}
      }
    }
    return actors;
  };
}
