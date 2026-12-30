// World Y is relative to the village. Keep the 10 km journey in that
// coordinate frame, including when the ascent starts on a high ridge.
// The switch belongs above the whole local terrain and its flyable cap.
export const LOCAL_CEILING = 2300;
export const CLOUD_LINE = LOCAL_CEILING + 410;
// Begin braking a 535 m/s dive while still well clear of the ski ridge.
export const TERRAIN_CHECK = CLOUD_LINE + 780;
