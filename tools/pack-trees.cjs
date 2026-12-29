// Offline preparation only. Input: Poly Haven glTF files and meshoptimizer 0.24 in checks/round3/foliage.
const fs=require('node:fs'),zlib=require('node:zlib');
const path='checks/round3/foliage/';
const {MeshoptSimplifier:mod}=require('../'+path+'package');
const input=f=>fs.readFileSync(path+f);
const tree=async(id,name)=>{
 const g=JSON.parse(input(id+'.gltf'));
 let data=input(name==='sapling'&&fs.existsSync(path+'grove.bin')?'grove.bin':id+'.bin');
 const size=JSON.parse(input(id+'.json')).gltf['1k'].gltf.include[id+'.bin'].size;
 if(data.length!==size&&name==='canopy'&&fs.existsSync(path+'trunk1.bin')){
   const stem=Buffer.concat([input('trunk1.bin'),input('trunk2.bin')]);
   if(stem.length!==size-94295084)throw Error('incomplete stem');
   data=Buffer.alloc(size); input('saved-tree.bin').copy(data); stem.copy(data,94295084);
 }
 if(data.length!==size)throw Error('model not ready '+data.length+'/'+size);
 const view=a=>{
   const src=g.accessors[a],v=g.bufferViews[src.bufferView];
   const type={5126:Float32Array,5125:Uint32Array,5123:Uint16Array}[src.componentType];
   const fmt={SCALAR:1,VEC3:3,VEC2:2};
   return new type(data.buffer,data.byteOffset+(v.byteOffset||0)+(src.byteOffset||0),src.count*fmt[src.type]);
 };
 const arr=[],blocks=[];
 await mod.ready;
 for(const p of g.meshes[0].primitives){
    const kind=g.materials[p.material].name;
    const pos=view(p.attributes.POSITION);
    const nrm=view(p.attributes.NORMAL);
    const tex=view(p.attributes.TEXCOORD_0);
    if(kind.includes('leaves')){
      // Density-adaptive sampling of the original foliage, preserving asymmetry and gaps.
      let samples=mod.simplifyPoints(pos,3,name==='canopy'?4850:10000);
      let v=new Int16Array(samples.length*3);
      samples.forEach((k,s)=>{for(let i=0;i<3;i++)v[s*3+i]=Math.round(pos[k*3+i]*6000)});
      arr.push(Buffer.from(v.buffer));blocks.push({type:'leaves',n:samples.length});
      console.log(name,'leaves',samples.length);
    }else{
      const branch=kind.includes('branch');
      const target=branch?7000:4800;
      let idx=new Uint32Array(view(p.indices));
      let [simp,err]=mod.simplify(idx,pos,3,3*target,.075,['Prune']);
      const [remap,count]=mod.compactMesh(simp);
      if(count>=65535)throw Error('index overflow '+count);
      const packed=new Int16Array(count*8);
      for(let k=0;k<remap.length;k++){
        const j=remap[k];
        if(j===4294967295)continue;
        for(let n=0;n<3;n++){
          packed[8*j+n]=Math.round(pos[3*k+n]*6000);
          packed[8*j+3+n]=Math.round(nrm[3*k+n]*30000);
        }
        for(let n=0;n<2;n++)packed[8*j+6+n]=Math.round(tex[2*k+n]*2048);
      }
      blocks.push({type:branch?'branch':'stem',n:count,m:simp.length});
      arr.push(Buffer.from(packed.buffer),Buffer.from(new Uint16Array(simp).buffer));
      console.log(name,kind,count,'vertices',simp.length/3,'triangles',err);
    }
 }
 const json=Buffer.from(JSON.stringify(blocks)),header=Buffer.alloc(640,32);
 json.copy(header);
 const pack=zlib.gzipSync(Buffer.concat([header,...arr]),{level:9});
 fs.writeFileSync('assets/'+name+'.gz',pack);
 console.log('packed',name,pack.length);
 const file='assets/credits.json',credit=JSON.parse(fs.readFileSync(file,'utf8'));
 credit[name]={source:'https://polyhaven.com/a/'+id,model:JSON.parse(input(id+'.json')).gltf['1k'].gltf.url,license:'CC0 1.0'};
 fs.writeFileSync(file,JSON.stringify(credit,null,2));
};
(async()=>{
 for(let [id,name] of [['tree_small_02','canopy'],['island_tree_01','sapling']])
   if(!process.argv[2]||process.argv.includes(name))await tree(id,name);
})();
