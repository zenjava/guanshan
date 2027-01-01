// Metres from snout to tail fork (whale), or overall reach (shark and squid).
export const marineForms = {
  giantSquid: { name:'大王乌贼', length:10, lift:1.55, keel:1.35, speed:6.8, turn:1.15, beat:.38 },
  blueWhale: { name:'蓝鲸', length:27, lift:4.3, keel:2.65, speed:5.6, turn:.47, beat:.18 },
  tigerShark: { name:'虎鲨', length:4, lift:1.08, keel:1.25, speed:8, turn:1.95, beat:.54 },
};

// Keep the lens behind the tail even after changing shape in mid-flight.
export function marineRange(form, aspect) {
  return form ? form.length * Math.max(1.04, .86 / Math.max(.32, aspect)) : 0;
}
