// npm install --prefix checks/sculta/validator --no-save --ignore-scripts gltf-validator@2.0.0-dev.3.10
const fs=require('node:fs'),path=require('node:path');
const validate=require('../checks/sculta/validator/node_modules/gltf-validator');
(async()=>{
  for(const name of ['fanzai','fanzai-detailed']){
    const file=path.resolve('sculta/'+name+'.glb');
    const result=await validate.validateBytes(new Uint8Array(fs.readFileSync(file)),{uri:path.basename(file),maxIssues:100});
    fs.writeFileSync('checks/sculta/'+name+'-verification.json',JSON.stringify(result,null,2));
    const {numErrors,numWarnings,numInfos,messages}=result.issues;
    console.log(name,numErrors,'errors',numWarnings,'warnings',numInfos,'infos', [...new Set(messages.map(m=>m.code))].join(','));
    if(numErrors){process.exitCode=1;console.log(messages.filter(m=>m.severity===0).slice(0,2))}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
