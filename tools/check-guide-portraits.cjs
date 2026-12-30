// Render the same rig and atlases as the game in a neutral WebGL portrait
// studio. Use a single actor, including the final revisit after 23 changes.
const {chromium}=require('playwright-core');
const fs=require('node:fs'),assert=require('node:assert/strict');
const dir='checks/portraits';
fs.mkdirSync(dir,{recursive:true});
const target=process.argv[2]||'all';
const maps=Object.fromEntries(['guide-faces','guide-linen'].map(k=>[k,'data:image/webp;base64,'+fs.readFileSync('assets/'+k+'.webp').toString('base64')]));
const preview=require('esbuild').buildSync({stdin:{resolveDir:process.cwd(),contents:`
  import * as T from 'three';
  import {tiles} from './src/world/graphics/surfaces.js';
  import {createVisitor} from './src/features/player/rendering/walker-visitor.js';
  import {hostModels,animateHost} from './src/features/tour/rendering/heritage-host-model.js';
  import {sites} from './src/features/tour/application/tour-places.js';
  import {stories} from './src/features/tour/domain/heritage-host-stories.js';
  window.inspect=async({maps,target})=>{
    const loader=new T.TextureLoader();
    for(const [k,url] of Object.entries(maps)){
      const tex=await loader.loadAsync(url);
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tiles[k]=tex;
    }
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.015,15);
    const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    r.setSize(540,540);
    scene.background=new T.Color(0xc3c0b2);
    const hemi=new T.HemisphereLight(0xfff9ee,0xf3e5dc,1.41);
    const sun=new T.DirectionalLight(0xfff9ea,2.29);sun.position.set(-2.8,3.1,4);
    const edge=new T.DirectionalLight(0xcdeafe,2.63);edge.position.set(1,1,-2);
    scene.add(hemi,sun,edge);
    const player=createVisitor({}).mesh;
    const snapshots=Object.entries(player.geometry.attributes).map(([k,a])=>[k,a.array.slice()]);
    const mat=player.material.map(m=>m.map);
    const people=hostModels(player),seen=[],cuts=new Set();
    let first,texture0;
    for(let index=0;index<=sites.length;index++){
      const i=index%sites.length,site=sites[i];
      const host={site,index:i,node:scene,story:stories[site.id],height:.941+.029*Math.cos(i*1.61),
        baseYaw:0,position:new T.Vector3()};
      const a=people.acquire(host);
      if(!index)first=a;
      if(first!==a||a.mesh.material[3].map!==tiles['guide-faces']||!a.hair.parent)throw Error('actor reuse or face material');
      const referenced=new Set(a.mesh.geometry.index.array);
      const {skinIndex}=player.geometry.attributes,bones=player.skeleton.bones;
      for(const side of [-1,1]){
        const from=bones.findIndex(b=>b.name==='Wrist '+side),to=bones.findIndex(b=>b.name==='Elbow '+side);
        let joints=0;
        for(let j=0;j<skinIndex.count;j++){
          if(skinIndex.getX(j)!==from||skinIndex.getY(j)!==to)continue;
          if(!referenced.has(j))throw Error('forearm ring missing: '+site.id+' '+side);
          joints++;
        }
        if(!joints)throw Error('missing wrist blend');
      }
      for(const g of [a.mesh.geometry,a.hair.geometry]){
        for(const key of ['position','normal','color','uv']){
          if(g.attributes[key]&&!g.attributes[key].array.every(Number.isFinite))throw Error(key);
        }
        if(!g.index.array.every(x=>x<g.attributes.position.count))throw Error('invalid element index');
      }
      const profile=a.model.userData.guide;
      const frames=[];
      animateHost(host,new T.Vector3(0,1.55,2),1/60,0,false,0);
      a.bone.Head.rotation.set(0,0,0);a.model.rotation.y=0;
      scene.updateMatrixWorld(true);
      const p=a.bone.Head.getWorldPosition(new T.Vector3());
      const seenCut=cuts.has(profile.cut);
      const show=target==='all'||(target==='cuts'&&!seenCut)||target.split(',').includes(site.id);
      cuts.add(profile.cut);
      for(const [view,angle,dist,up] of [
        ['front',0,.622,.069],['side',1.29,.71,.049],['back',2.91,1.02,.011],['body',.19,1.904,-.298]
      ]){
        if(index&&index!==sites.length&&!show)continue;
        if(index===sites.length&&view!=='front')continue;
        camera.position.copy(p).add(new T.Vector3(Math.sin(angle)*dist,up+.03,Math.cos(angle)*dist));
        camera.lookAt(p.x,p.y+up,p.z);
        r.render(scene,camera);
        const data=r.domElement.toDataURL('image/jpeg',.945);
        if(!index&&view==='front')texture0=data;
        if(index===sites.length){
          if(data!==texture0)throw Error('reused guide changed shape');
        }else frames.push([view,data]);
      }
      if(index!==sites.length)seen.push({id:site.id,name:host.story[0],profile,
        triangles:a.hair.geometry.index.count/3+a.mesh.geometry.index.count/3,frames});
      people.release(host);
    }
    for(const [k,buf] of snapshots)if(!buf.every((n,i)=>player.geometry.attributes[k].array[i]===n))throw Error('mutated visitor '+k);
    if(!mat.every((m,i)=>m===player.material[i].map))throw Error('changed player textures');
    people.dispose();
    r.dispose();
    return seen;
  };`},bundle:true,target:'es2020',write:false}).outputFiles[0].text;
(async()=>{
  const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const errors=[];
  try{
    const p=await b.newPage({offline:true});
    p.on('pageerror',e=>errors.push(String(e)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
    await p.addScriptTag({content:preview});
    const data=await p.evaluate(args=>window.inspect(args),{maps,target});
    for(const row of data){
      for(const [view,url] of row.frames)fs.writeFileSync(dir+'/'+row.id+'-'+view+'.jpg',Buffer.from(url.split(',')[1],'base64'));
      delete row.frames;
    }
    assert.equal(data.length,23);
    assert.equal(new Set(data.map(r=>r.name)).size,23);
    assert.equal(new Set(data.map(({profile:p})=>[p.portrait,p.cut,p.dye].join())).size,23);
    assert.deepEqual(errors,[]);
    fs.writeFileSync(dir+'/profiles.json',JSON.stringify(data,null,2));
    console.log('Verified',data.length,'guides,',new Set(data.map(r=>r.profile.cut)).size,'haircuts, unchanged player buffers, pixel-identical return.');
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
