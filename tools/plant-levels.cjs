// Index-only levels for the original scanned foliage, generated off-line.
// We keep the exact surviving positions, UVs, normals and exposure values.
const fs=require('node:fs'),zlib=require('node:zlib'),{MeshoptSimplifier:opt}=require('meshoptimizer');
const data=zlib.gunzipSync(fs.readFileSync('assets/understory.gz'));
const records=JSON.parse(data.toString('utf8',0,1024));
const table=[],chunks=[];
(async()=>{
 await opt.ready;
 let off=1024;
 for(const [id,n,m] of records){
   const q=new Int16Array(data.buffer,data.byteOffset+off,n*8);off+=q.byteLength;
   const indices=Uint32Array.from(new Uint16Array(data.buffer,data.byteOffset+off,m));off+=m*2;
   const pos=new Float32Array(n*3),attr=new Float32Array(n*5);
   for(let j=0;j<n;j++)for(let k=0;k<8;k++){
     if(k<3)pos[3*j+k]=q[8*j+k]/8100;
     else attr[5*j+k-3]=q[8*j+k]/(k<6?31000:16000);
   }
   const row=[];
   let last=m;
   for(const [fraction,limit] of [[.53,.004],[.29,.011],[.13,.026]]){
     const [ix,err]=opt.simplifyWithAttributes(indices,pos,3,attr,5,[.015,.015,.015,.18,.18],null,
         Math.floor(m*fraction/3)*3,limit,['ErrorAbsolute']);
     if(ix.length>=last*.91)continue;
     if(!ix.length||ix.length%3||err>limit||ix.some(k=>k>=n))throw Error('Invalid reduced mesh '+id);
     last=ix.length;
     row.push([ix.length,Number(err.toFixed(7))]);
     chunks.push(Buffer.from(Uint16Array.from(ix).buffer));
   }
   table.push(row);
   if(process.argv.includes('--report'))console.log(id,m/3,...row.map(([l,e])=>l/3+' @ '+e));
 }
 const header=Buffer.from(JSON.stringify(table)),size=Buffer.alloc(4);
 size.writeUInt32LE(header.length);
 const out=zlib.gzipSync(Buffer.concat([size,header,Buffer.alloc(header.length%2),...chunks]),{level:9});
 fs.writeFileSync('assets/plantLevels.gz',out);
 console.log('Plant levels',table.length,'originals,',out.length,'bytes');
})().catch(e=>{console.error(e);process.exitCode=1});
