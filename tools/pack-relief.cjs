// Repack the original GLO-30 and WorldCover COG strips into an offline tile.
const fs=require('node:fs'), z=require('node:zlib'),assert=require('node:assert/strict');
const dir='checks/round3/dem/';
const src=z.inflateSync(fs.readFileSync(dir+'map-window.bin'));
const cover=z.inflateSync(fs.readFileSync(dir+'cover-window.bin'));
assert.equal(src.length,1024*1024*4); assert.equal(cover.length,1024*1024);
const elevation=Buffer.alloc(304*304*2),sample=Buffer.alloc(4);
let lowest=Infinity,highest=-Infinity;
for(let y=0;y<304;y++){
 const offset=(y+115)*4096;
 // TIFF floating point prediction, byte planes high to low.
 for(let i=1;i<4096;i++)src[offset+i]+=src[offset+i-1];
 for(let x=0;x<304;x++){
  for(let k=0;k<4;k++)sample[k]=src[offset+1024*k+x];
  const h=sample.readFloatBE(0);
  assert(Number.isFinite(h)&& h>1&& h<2100);
  lowest=Math.min(lowest,h);highest=Math.max(highest,h);
  elevation.writeUInt16LE(Math.round(h*10),2*(y*304+x));
 }
}
const h=(x,y)=>elevation.readUInt16LE(2*((y-115)*304+x))*.1;
console.log({lowest,highest,compound:h(152,267),river:h(155,266),classes:[...new Set(cover)]});
const people=JSON.parse(fs.readFileSync(dir+'district.json','utf8'));
const rows=new Map();
for(const [,p,a] of people){
 if(a.is_underground||a['@geometry_source']!=='doi:10.5281/zenodo.8174931'||p.length<3)continue;
 const x=p.reduce((s,P)=>s+P[0],0)/p.length,y=p.reduce((s,P)=>s+P[1],0)/p.length;
 const r=Math.hypot(x,y);
 if(r<161||r>2940)continue;
 const area=p.reduce((s,q,i)=>{const n=p[(i+1)%p.length];return s+q[0]*n[1]-q[1]*n[0]},0)*.5;
 const old=rows.get(a.id);
 if(Math.abs(area)<17||Math.abs(area)>1900||old&&old.area>=Math.abs(area))continue;
 rows.set(a.id,{area:Math.abs(area),r,pts:p.map(q=>q.map(z=>Math.round(z*10)))});
}
const buildings=Buffer.from(JSON.stringify([...rows.values()].sort((a,b)=>a.r-b.r).map(d=>d.pts)));
fs.writeFileSync('assets/relief.gz',z.gzipSync(Buffer.concat([elevation,cover,buildings]),{level:9}));
console.log('Building outlines admitted:',rows.size,'bytes packed',fs.statSync('assets/relief.gz').size);
