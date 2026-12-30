// Independent of Three's renderer. The foreground still owns every texture.
// Transfer the exact full-resolution buffers, never a downsized sky.
import {cloudPixels} from '../../world/weather/rendering/climate-cloud.js';
import {makeNoise} from '../../world/weather/rendering/sky-volume.js';

self.addEventListener('message',({data})=>{
  if(data.kind==='sky'){
    const clouds=cloudPixels(data.seed),volume=makeNoise(data.seed);
    self.postMessage({kind:'sky',clouds,volume},[clouds.buffer,volume.buffer]);
  }
});
