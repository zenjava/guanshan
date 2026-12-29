// At distance a single pixel can cover several twigs. The standard, one-sided
// alpha test erodes those mip levels. Centre the transition on the botanical
// mask and let the existing MSAA resolve partial coverage. Never grow the UVs
// or move the boundaries of a leaf in its shadow pass.
export function leafCoverage(shader, fine=false) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    #if defined(USE_ALPHATEST) && defined(ALPHA_TO_COVERAGE)
      float silhouette=diffuseColor.a;
      float wholePlant=dot(vViewPosition,vViewPosition);
      float distantLeaf=smoothstep(${fine?'4.,144.':'16.,841.'},wholePlant);
      float leafCut=alphaTest*(1.-distantLeaf*${fine?'.33':'.23'});
      float footprint=clamp(fwidth(silhouette)*.47,.021,.215);
      diffuseColor.a=smoothstep(leafCut-footprint,leafCut+footprint,silhouette);
      if(diffuseColor.a<.015)discard;
    #else
      #include <alphatest_fragment>
    #endif
  `);
}

// A height function in metres. Its screen derivatives are projected onto
// the view-space tangent plane. This stays aligned with flexing leaves and
// naturally attenuates when individual raised veins become subpixel.
export function leafRelief(shader, height) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    {
      vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
      vec3 first=cross(dv,normal),second=cross(normal,du);
      float area=dot(du,first);
      float skinHeight=(${height});
      vec3 slope=dFdx(skinHeight)*first+dFdy(skinHeight)*second;
      float soften=max(dot(du,du),dot(dv,dv));
      float resolved=1.-smoothstep(.000006,.000065,soften);
      normal=normalize(normal-sign(area)*slope*resolved/max(abs(area),2.7*length(slope)+1e-12));
    }
  `);
}
