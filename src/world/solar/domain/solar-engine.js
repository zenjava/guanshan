import { site, eastX, eastZ, northX, northZ } from '../../village/domain/site.js';
const DEG=Math.PI/180, clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// NOAA fractional-year approximation. The day is illustrative. The model axes
// are registered to the satellite image in site.js, with +Z toward the forecourt.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
export function sunDirection(hour, day = 263, latitude = site.latitude, longitude = site.longitude) {
  const f = (2 * Math.PI * (day - 1 + (hour - 12) / 24)) / 365;
  const correction =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(f) -
      0.032077 * Math.sin(f) -
      0.014615 * Math.cos(2 * f) -
      0.040849 * Math.sin(2 * f));
  const dec =
    0.006918 -
    0.399912 * Math.cos(f) +
    0.070257 * Math.sin(f) -
    0.006758 * Math.cos(2 * f) +
    0.000907 * Math.sin(2 * f) -
    0.002697 * Math.cos(3 * f) +
    0.00148 * Math.sin(3 * f);
  const ha = (15 * (hour - 12) + correction * 0.25 + longitude - 120) * DEG;
  const lat = latitude * DEG;
  const north = Math.cos(lat) * Math.sin(dec) - Math.sin(lat) * Math.cos(dec) * Math.cos(ha);
  const east = -Math.cos(dec) * Math.sin(ha);
  const up = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha);
  return {
    x: north * northX + east * eastX,
    y: up,
    z: north * northZ + east * eastZ,
    alt: Math.asin(clamp(up, -1, 1)) / DEG,
    azimuth: (Math.atan2(east, north) / DEG + 360) % 360,
  };
}

// Direct beam and diffuse irradiance share one solar ephemeris for land and sea.
export function solarEngine(){
  let day,hour,sun,light,night;
  function smooth(a,b,x){
    const u=clamp((x-a)/(b-a),0,1);
    return u*u*(3-2*u);
  }
  return function sample(state){
    if(!sun||day!==state.day||hour!==state.hour){
      day=state.day;hour=state.hour;
      sun=sunDirection(hour,day);
      night=1-smooth(-10,2,sun.alt)**2;
      light=Math.exp(-.13*(1/Math.max(.061,sun.y+.028)-1))*smooth(-.028,.132,sun.y);
    }
    const solar=light*(1-.49*state.cloud)*(1-.956*state.rain)*(1-.78*state.storm);
    const illumination=Math.max(0,992*solar*sun.y+106*light*(1-.43*state.rain-.42*state.storm));
    return {sun,night,solar,illumination};
  };
}
