// Four independent studies of Han Chinese Buddhist sculpture, in atlas kind order.
// Unit W is full cheek-to-cheek width, excluding hair, earlobes and headgear.
// Values are sculpting estimates from projective photographs, NOT a 3D scan.
// In frontal projection height runs from chin to hairline (bare crown for Dizang).
// Eye width is per eye. Tilt = (outer canthus height - inner height)/W.
// Brow arch = rise from medial brow to apex. Jaw width is sampled 0.16 W
// above chin. Lid gap = maximum visible opening, not the whole upper lid.
// H numbers refer to individual photographs in docs/han-photo-study.md.
export const hanPortraits = [
  {
    id: 'putuo', ids: ['H001','H005','H002','H003','H004'],
    faceHeight: 1.12, eyeWidth: .279, eyeGap: .229, lidGap: .036,
    browArch: .086, tilt: .043, noseWidth: .249, mouthWidth: .314,
    lipHeight: .111, jawWidth: .781, chinToEye: .670, chinToLip: .257
  },
  {
    id: 'emei', ids: ['H077','H078','H079','H080','H076'],
    faceHeight: 1.08, eyeWidth: .269, eyeGap: .182, lidGap: .022,
    browArch: .116, tilt: .036, noseWidth: .226, mouthWidth: .284,
    lipHeight: .089, jawWidth: .712, chinToEye: .678, chinToLip: .315
  },
  {
    id: 'jiuhua', ids: ['H054','H051','H052','H053'],
    faceHeight: 1.47, eyeWidth: .295, eyeGap: .168, lidGap: .070,
    browArch: .123, tilt: .022, noseWidth: .281, mouthWidth: .383,
    lipHeight: .128, jawWidth: .763, chinToEye: .727, chinToLip: .284
  },
  {
    id: 'wutai', ids: ['H026','H027','H028'],
    faceHeight: 1.16, eyeWidth: .239, eyeGap: .192, lidGap: .033,
    browArch: .088, tilt: .013, noseWidth: .211, mouthWidth: .251,
    lipHeight: .085, jawWidth: .723, chinToEye: .687, chinToLip: .290
  }
];

