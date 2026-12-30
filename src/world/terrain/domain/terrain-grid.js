// Same radial spacing in the mountain mesh, the forest root sampler and the
// outer limit used by free flight. Preserve the original 3725.9 m play radius.
export const fineRows=134, ringRows=256;
const oldOffset=2*134+.184*134*134;
const curve=(oldOffset-2*ringRows)/((ringRows-fineRows)**2);
export const ringOffset=i=>2*i+curve*Math.max(0,i-fineRows)**2;
export const ringIndex=r=>Math.floor(r<=2*fineRows?r/2:fineRows+(Math.sqrt(1+curve*(r-2*fineRows))-1)/curve);
export const villageRadius=154+oldOffset-10;
