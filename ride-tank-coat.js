import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

// A four-colour digital stencil. Pieces span several little cells, with
// short interruptions at their edges. The map only exists for this ride.
function stencil(){
  const cells=128,n=cells*2,bytes=new Uint8Array(n*n*4);
  const swatches=[[107,131,77],[63,85,53],[128,112,80],[201,187,135]];
  let seed=8958121;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function rect(x,y,w,h,index){
    const [r,g,b]=swatches[index];
    for(let j=y*2;j<(y+h)*2;j++)for(let i=x*2;i<(x+w)*2;i++){
      const a=4*((i&255)+(j&255)*n);
      bytes[a]=r;bytes[a+1]=g;bytes[a+2]=b;bytes[a+3]=255;
    }
  }
  rect(0,0,cells,cells,0);
  for(let i=0;i<128;i++){
    const u=random(),id=u<.42?1:u<.67?2:u<.83?3:0;
    let x=0|random()*cells,y=0|random()*cells;
    const dx=random()<.5?-1:1,dy=random()<.5?-1:1;
    for(let j=0;j<6;j++){
      const w=3+Math.floor(6*random()),h=2+Math.floor(4*random());
      rect(x,y,w,h,id);
      rect(x+dx*2,y+dy,w-2,1,id);
      rect(x+(0|random()*w),y+h,1+(0|random()*2),1,id);
      if(j%2===0)rect(x-1,y+1,2,1,id===0?1:0);
      x+=dx*(1+Math.floor(4*random()));
      y+=dy*Math.floor(3*random());
    }
  }
  const map=new DataTexture(bytes,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.needsUpdate=true;
  return map;
}

let paint;
function livery(source){
  if(paint)return paint;
  const fabric=stencil();
  paint=source.clone();
  paint.name='山林数码迷彩 · 涂层与风尘';
  paint.customProgramCacheKey=()=>'guanshan-99b-coat-1';
  paint.onBeforeCompile=shader=>{
    shader.uniforms.tankStencil={value:fabric};
    // Keep the shared surface's lamp, glazing, roughness and metal response.
    // The stencil replaces the kit's diffuse camo on painted faces only.
    shader.fragmentShader=`uniform sampler2D tankStencil;
      varying vec3 vTankLocal;
      varying vec3 vPlateAxis;
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 autoGrain=texture2D(map,vMapUv).rgb;
      diffuseColor.rgb*=.91+.09*autoGrain.g+.085*autoGrain.r;
      if(vAutoFinish.w>2.5){
        vec3 axis=abs(vPlateAxis);
        vec2 sheet=axis.y>=max(axis.z,axis.x)?vTankLocal.zx:
          (axis.x>=axis.z?vTankLocal.zy:vTankLocal.xy);
        vec3 dye=texture2D(tankStencil,sheet*vec2(.096,.112)+vec2(.317,.49)).rgb;
        diffuseColor.rgb*=dye*dye*vec3(4.28,3.36,5.36)+.025;
        diffuseColor.rgb*=.85+.27*autoGrain.r+.057*autoGrain.b;
      }
    `);
    source.onBeforeCompile(shader);
    shader.vertexShader='varying vec3 vTankLocal; varying vec3 vPlateAxis;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',
        '#include <begin_vertex>\n vTankLocal=position; vPlateAxis=normal;');
  };
  return paint;
}

export function paintTank(mesh){
  mesh.material=livery(mesh.material);
  return mesh;
}
