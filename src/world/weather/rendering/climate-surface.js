// Shared wetting and cloud-shadow samples. uWetField channels: water film, ponding, ripples, transmission.
export const wetnessGLSL = `
uniform sampler2D uWetField;
uniform float uWeatherReady;
float insideWeatherMap(vec2 p){
 return 1.-smoothstep(29.,32.,max(abs(p.x),abs(p.y)));
}
float roofCover(vec3 p){
 float mainRoof=(1.-smoothstep(8.74,9.07,max(abs(p.x),abs(p.z))))*(1.-smoothstep(8.10,8.38,p.y));
 vec2 d=abs(p.xz-vec2(-12.43,1.1))-vec2(2.42,7.44);
 float secondaryRoof=(1.-smoothstep(-.02,.17,max(d.x,d.y)))*(1.-smoothstep(6.91,7.24,p.y));
 return max(mainRoof,secondaryRoof);
}
float surfaceWater(vec3 p,float base){
 float factor=uWeatherReady*insideWeatherMap(p.xz);
 vec4 hydrology=texture2D(uWetField,p.xz*(1./64.)+.5);
 float local=mix(base,hydrology.r,factor);
 return local*(1.-roofCover(p));
}
float cloudTransmission(vec3 p){
 float factor=insideWeatherMap(p.xz)*uWeatherReady;
 return mix(1.,texture2D(uWetField,p.xz*(1./64.)+.5).a,factor);
}
float waterFilm(vec3 p){
 return texture2D(uWetField,p.xz*(1./64.)+.5).g*insideWeatherMap(p.xz)*uWeatherReady*(1.-roofCover(p));
}
`;
