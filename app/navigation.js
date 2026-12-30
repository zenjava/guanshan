// Route ownership is evaluated on every navigation, including direct links.
// A running activity may accept a subroute or keep its own URL.
export function createNavigation({activities, battleSkills, duel, world, locked,
  gallery, openGallery, picker, rides, hunt, journeys, prime, visit, replace}) {
  function route(key, oldURL) {
    const current = activities.current;
    if (!current?.surface && battleSkills.visible) battleSkills.close();
    if (!current?.capture && duel.lobby.visible) duel.lobby.cancel();
    if (current) return activities.navigate(key);
    if (locked()) {
      if (oldURL) replace(oldURL);
      return;
    }
    if (world.holdRoute(oldURL)) return;

    const oldHash = oldURL ? new URL(oldURL).hash : undefined;
    if (key === 'plants' || key.startsWith('plant-')) {
      if (rides.active) rides.stop();
      if (picker.active) picker.close();
      return openGallery(key === 'plants' ? 'peach' : key.slice(6), oldHash ?? '');
    }
    if (gallery.active) gallery.close(false);
    if (hunt(key)) return;

    const item = activities.resolve(key);
    if (!item?.beforeMap) {
      if (!oldURL && (key === 'atlas' || key === 'river-map')) prime();
      if (journeys.handle(key, oldHash)) return;
    }
    if (item) return activities.follow(item, key, oldURL);
    if (!world.follow(key, oldHash)) return visit(key, oldHash);
  }
  return route;
}
