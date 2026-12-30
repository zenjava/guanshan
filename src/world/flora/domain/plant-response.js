// Response of a plant to a given climate sample. Independent of scene,
// vertex format, texture atlas and weather provider. The village passes
// flutter(...) and its local film, the ridge uses its own wind and snow.
// Use the same displacement in the colour and shadow programs. A fixed
// root (zero displacement) always stays fixed, even with wet foliage.
export const plantWindGLSL = `
#ifndef GUANSHAN_PLANT_WIND
#define GUANSHAN_PLANT_WIND
vec3 plantBend(vec3 displacement,float flexibility,float water,float snow){
  float wet=clamp(water,0.,1.);
  float ice=clamp(snow,0.,1.);
  float load=.19*wet+.78*ice;
  vec3 offset=displacement*(max(0.,flexibility)/(1.+load));
  offset.y-=length(offset.xz)*(.095*wet+.27*ice);
  return offset;
}
#endif
`;

// Available film already includes rainfall, drying, and local shelter.
// Retention depends on the plant. Wet roughness is an actual microfacet
// roughness, not a multiplier. Blend in the alpha domain of GGX.
export const plantSurfaceGLSL = `
#ifndef GUANSHAN_PLANT_SURFACE
#define GUANSHAN_PLANT_SURFACE
float plantFilm(float available,float retention){
  return clamp(available*max(retention,0.),0.,1.);
}
float plantRoughness(float base,float film,float wetBase){
  return sqrt(max(.0025,mix(base*base,wetBase*wetBase,clamp(film,0.,1.))));
}
// Normal and direction to the sun must be unit vectors in the same space.
// This thin-leaf contribution complements the material's own direct BRDF.
float plantTranslucence(vec3 normal,vec3 sunDir,float sunPower,float transmission){
  float back=clamp(dot(-normal,sunDir),0.,1.);
  return max(0.,sunPower)*max(0.,transmission)*back*(.57+.43*back);
}
#endif
`;

// Material coefficients only. Shape, pigmentation and texture remain
// with the species. These are artistic controls rather than field data.
export const foliage = Object.freeze({
  needle: Object.freeze({flex:.92,retain:.76,wetRoughness:.405,scatter:.11}),
  flower: Object.freeze({flex:1.03,retain:.91,wetRoughness:.37,scatter:.22}),
  stalk: Object.freeze({flex:.97,retain:.85,wetRoughness:.44,scatter:.095}),
  cane: Object.freeze({flex:.96,retain:.80,wetRoughness:.34,scatter:.105}),
  grass: Object.freeze({flex:1.03,retain:.97,wetRoughness:.43,scatter:.14}),
  bark: Object.freeze({flex:1.,retain:1.06,wetRoughness:.54,scatter:0}),
});
