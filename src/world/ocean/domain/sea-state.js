// WMO Code Table 3700 assigns exact boundaries to the lower category.
export const seaStateUpperBounds = [0, 0.1, 0.5, 1.25, 2.5, 4, 6, 9, 14];
export function seaStateCode(height) {
  const code = seaStateUpperBounds.findIndex(limit => height <= limit);
  return code === -1 ? 9 : code;
}

// Two evenly spaced steps per bounded nonzero WMO category.
// For the open-ended WMO 9 category the prototype caps Hs at 20 m.
export const waveHeights = [
  0,
  ...seaStateUpperBounds.slice(1).flatMap((upper, i) => [
    (seaStateUpperBounds[i] + upper) / 2,
    upper,
  ]),
  15.5, 17, 18.5, 20,
];
