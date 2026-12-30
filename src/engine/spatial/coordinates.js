// Shared mutable coordinate values. Keep the native backing so physics,
// animation and the renderer can write into the same preallocated targets.
// No scene, renderer, browser globals or per-frame adapter objects.
import {Vector3, Quaternion, Euler, Ray, Box3} from 'three';

export const vec3 = (x, y, z) => new Vector3(x, y, z);
export const unitRotation = () => new Quaternion();
export const angles = (x, y, z, order) => new Euler(x, y, z, order);
export const spatialRay = () => new Ray();
export const bounds3 = (min, max) => new Box3(min, max);
