// Loaded only by the local extension fixture. Sample the generated triangles
// with the same surface queries used for landing, without moving the avatar.
module.exports=function waterSection(scene,terrain){
  const outline=scene.getObjectByName('青潭 · 一百亩水面').geometry;
  const pos=outline.attributes.position,tri=outline.index.array;
  let area=0;
  for(let i=0;i<tri.length;i+=3){
    const [a,b,c]=[tri[i],tri[i+1],tri[i+2]];
    area+=Math.abs((pos.getX(b)-pos.getX(a))*(pos.getZ(c)-pos.getZ(a))-
                    (pos.getZ(b)-pos.getZ(a))*(pos.getX(c)-pos.getX(a)))/2;
  }
  const point=(p,i)=>[p.getX(i),p.getY(i),p.getZ(i)];
  const creek=[];
  let spring=null,mouthFade=null;
  for(const mesh of scene.children.filter(o=>o.name==='valley-water'||o.name==='溪源 · 山泉')){
    const p=mesh.geometry.attributes.position;
    const fade=mesh.geometry.attributes.mouthFade;
    let stride=1;
    while(stride<p.count&&p.getX(stride)===p.getX(0))stride++;
    if(stride%2===0||stride<3||p.count%stride)throw Error('Invalid river transect spacing');
    const center=(stride-1)/2;
    if(fade)mouthFade={start:fade.getX(center),end:Math.max(...Array.from({length:stride},(_,i)=>fade.getX(p.count-i-1)))};
    const d={n:p.count/stride,first:point(p,center),last:point(p,p.count-center-1),maxStep:0,minClearance:1e3,blocked:0,edges:0,ranges:[]};
    let prev=null,span=null;
    for(let i=center;i<p.count;i+=stride){
      const [x,y,z]=point(p,i);
      const bed=terrain.ground(x,z);
      const gap=y-bed;
      if(prev)d.maxStep=Math.max(d.maxStep,Math.hypot(x-prev[0],z-prev[2]));
      prev=[x,y,z];
      d.minClearance=Math.min(d.minClearance,gap);
      for(const s of [-1,1]){
        const bank=p.getZ(i+Math.round(center/2)*s);
        if(terrain.ground(x,bank)>y)d.edges++;
      }
      if(gap>.02){span=null;continue}
      d.blocked++;
      if(!span){span=[x,x,z,z];d.ranges.push(span)}
      span[1]=x;span[3]=z;
    }
    if(mesh.name==='溪源 · 山泉')spring=d;
    else creek.push(d);
  }
  creek.sort((a,b)=>a.first[0]-b.first[0]);
  const seams=creek.slice(1).map((r,i)=>r.first.map((v,j)=>v-creek[i].last[j]));
  const valid=Math.abs(area-100*2000/3)<.01&&creek.length===3&&Boolean(spring)
    &&mouthFade?.start===1&&mouthFade.end<.001
    &&seams.every(row=>row.every(v=>Math.abs(v)<.001))
    &&[spring,...creek].every(d=>!d.blocked&&!d.edges);
  let ridgeSlope=0;
  for(let z=144;z<=180;z+=2)for(let x=83;x<=110;x+=2)
    ridgeSlope=Math.max(ridgeSlope,Math.abs(terrain.ground(x,z)-terrain.ground(x+2,z))/2);
  return {valid,area,creek,seams,spring,mouthFade,ridgeSlope};
};
