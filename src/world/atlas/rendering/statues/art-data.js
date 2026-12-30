// The offline viewer and portrait studio include both sets of occlusion
// coefficients. Online village pages use one fixed form per navigation.
import {visibility} from './statue-visibility.js';
import {palmVertices,palmTriangles} from './dayuan-palm-data.js';
export const sculpture=typeof SPLIT_ART!=='undefined'&&SPLIT_ART
  ? {visibility:{}} : {visibility,palmVertices,palmTriangles};
