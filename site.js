// Working registration of the 8-0 flight photograph against the labelled
// Guanshan compound. Roofs are not surveyed benchmarks. WGS84, metres, Y up.
export const site={latitude:25.07248,longitude:118.32670,azimuth:58};
const right=site.azimuth-90,az=right*Math.PI/180;
export const eastX=Math.sin(az),eastZ=Math.cos(az),northX=eastZ,northZ=-eastX;
export const windAngle=from=>(from+180-right+360)%360;
export const geo=(x,z)=>[site.latitude+(x*northX+z*northZ)/110773,site.longitude+(x*eastX+z*eastZ)/100895];
