import {createActivityHost} from '../../engine/runtime/activity-host.js';
import {createSnowWorld} from '../../features/snow/application/snow-world.js';
import {snowTarget} from '../../features/snow/domain/snow-lookout.js';
import {createDrift} from '../../features/drift/application/index.js';
import {createRaceWorld} from '../../features/race/application/index.js';
import {lakeWorld, isLakeRoute} from '../../features/lake/application/lake-world.js';
import {createRaft, isRaftRoute} from '../../features/rafting/application/index.js';

import {venues, waterways} from './activity-adapters.js';

export function createActivities({canvas, renderer, render, scene, camera, audio, air, people, surface}, village) {
  const {notice, rides} = village;
  const venue = {canvas, renderer, render, environment:scene.environment, audio, notice};
  const river = {scene, canvas, camera, render, audio, air, people, surface};
  const items = [
    ...venues({
      snow:createSnowWorld(venue), drift:createDrift(venue), race:createRaceWorld(venue), snowTarget,
    }, village),
    ...waterways({
      scene, camera, lake:lakeWorld(river), raft:createRaft(river), isLakeRoute, isRaftRoute,
    }, village),
  ];
  const host = createActivityHost(items, village);

  function follow(item, key, oldURL) {
    const hash = oldURL ? new URL(oldURL).hash : '';
    if (item.surface) {
      if (rides.active && key !== 'dragon-dive') rides.stop();
      return host.enter(key, {hash, fromHash:true});
    }
    if (!host.enter(key, {hash, fromHash:true}) && oldURL) village.replace(oldURL);
  }

  function bind(button, swimPosition) {
    for (const {id, open} of items) {
      button(id).onclick = open ? () => open(host.enter, swimPosition) : () => host.enter(id);
    }
  }
  function inspect() {
    const result = {};
    for (const {id, statusKey, controller} of items) result[statusKey ?? id] = controller.status;
    return result;
  }
  return Object.assign(host, {follow, bind, inspect});
}
