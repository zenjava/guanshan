import * as T from 'three';

// A common backdrop for the solo study and multi-technique viewer.
export function createStage(scene){
  const TAU=2*Math.PI;
  let seed=731;
  function rnd(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  function canvas(w,h){
    const c=document.createElement('canvas'); c.width=w; c.height=h;
    return c.getContext('2d');
  }
  function veil(ctx,x,y,r,tone){
    const grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,tone);grad.addColorStop(1,'#00000000');
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,2*r,2*r);
  }
  // Rim-lit paper mountains in successive planes of fog. Painted once at load.
  function mountains(){
    const c=canvas(1600,900);
    const gradient=c.createLinearGradient(0,0,0,685);
    for(const [stop,color] of [[0,'#07141e'],[.32,'#163846'],[.68,'#477c80'],[1,'#12252e']])gradient.addColorStop(stop,color);
    c.fillStyle=gradient;c.fillRect(0,0,1600,900);
    veil(c,1254,187,438,'#aadfdc62');veil(c,1254,187,200,'#e9f6d944');
    for(let i=0;i<640;i++){
      const x=rnd()*1600,y=rnd()*335;
      c.fillStyle='rgba(230,255,237,'+(.45*rnd())+')';
      c.fillRect(x,y,1.3,1.3);
    }
    c.beginPath();c.arc(1254,187,53,0,TAU);c.fillStyle='#f9f1cddc';c.fill();
    c.save();c.clip();
    for(let i=0;i<530;i++)veil(c,1199+rnd()*116,132+rnd()*116,1+rnd()**2*14,'#588d9417');
    c.restore();
    for(let z=0;z<6;z++){
      c.beginPath();c.moveTo(0,900);
      const a=3.2*z+.41, off=z*.6;
      for(let x=0;x<=1601;x++){
        const u=x/1600;
        let y=259+z*69+67*Math.sin(u*13+a)+35*Math.cos(u*23+z)
          -155*Math.pow(Math.abs(u*2-1),3)+18*Math.sin(x*.0036);
        for(let j=0;j<8;j++)y+=Math.sin(2**j*x*.038+off+j)*20*.56**j;
        c.lineTo(x,y+rnd()*3.2);
      }
      c.lineTo(1600,900);c.closePath();
      c.fillStyle=['#345868','#214351','#143341','#0c2933','#081e28','#071821'][z];
      c.fill();
      for(let i=0;i<26;i++){
        c.save();c.translate(rnd()*1600,262+z*67+rnd()*125);c.scale(3+rnd()*4,.22+rnd()*.31);
        veil(c,0,0,60+rnd()*150,z<3?'#7cabb61d':'#66abb10f');c.restore();
      }
    }
    const v=c.createRadialGradient(804,425,230,800,456,935);
    v.addColorStop(0,'#05152017');v.addColorStop(1,'#020912b5');c.fillStyle=v;c.fillRect(0,0,1600,900);
    const pixels=c.getImageData(0,0,1600,900);
    for(let i=0;i<pixels.data.length;i+=4){const grain=(rnd()-.5)*4;for(let j=0;j<3;j++)pixels.data[i+j]+=grain}
    c.putImageData(pixels,0,0);
    const bg=new T.CanvasTexture(c.canvas);bg.colorSpace=T.SRGBColorSpace;scene.background=bg;
  }
  mountains();
  // The thin bronze markings give the horizontal impact radius a real scale.
  const tile=canvas(2048,2048);
  tile.translate(1024,1024);
  const floorGrad=tile.createRadialGradient(0,0,150,0,0,1024);
  floorGrad.addColorStop(0,'#163036');floorGrad.addColorStop(.67,'#091e25df');floorGrad.addColorStop(1,'#09182100');
  tile.fillStyle=floorGrad;tile.fillRect(-1024,-1024,2048,2048);
  for(let i=0;i<42000;i++){
    const x=(rnd()-.5)*1770,y=(rnd()-.5)*1550;
    tile.fillStyle=rnd()>.5?'#95bcc310':'#00071214';
    tile.fillRect(x,y,rnd()*9,rnd()*2);
  }
  for(const r of [542,550,585,592,685,691,698,796]){
    tile.strokeStyle=r>700?'#5baca624':'#e8b87262';tile.lineWidth=r===550?3:1.3;
    tile.beginPath();tile.arc(0,0,r,0,TAU);tile.stroke();
  }
  for(let i=0;i<144;i++){
    tile.rotate(TAU/144);
    tile.strokeStyle='#efca8b64';tile.beginPath();tile.moveTo(558,0);
    tile.lineTo(i%6?565:577,0);tile.stroke();
    if(i%18===0){
      tile.fillStyle='#e7bd776b';
      for(let j=0;j<3;j++){
        if((i/18>>j)&1){tile.fillRect(610+19*j,-49,9,40);tile.fillRect(610+19*j,9,9,40)}
        else tile.fillRect(610+19*j,-49,9,98);
      }
    }
  }
  const texture=new T.CanvasTexture(tile.canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  const ground=new T.Mesh(new T.PlaneGeometry(22,22),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
  ground.rotation.x=-Math.PI/2;ground.position.y=-.04;scene.add(ground);
  const dust=new Float32Array(360*3);
  for(let i=0;i<dust.length;i+=3){dust[i]=(rnd()-.5)*22;dust[i+1]=rnd()**2*6;dust[i+2]=(rnd()-.5)*13}
  const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.BufferAttribute(dust,3));
  const sparks=new T.Points(dustGeo,new T.PointsMaterial({color:0xffd484,size:.021,transparent:true,opacity:.48,depthWrite:false}));
  scene.add(sparks);

  return {sparks,ground,veil};
}
