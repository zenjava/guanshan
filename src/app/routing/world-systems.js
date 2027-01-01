import {createEquipment} from '../../features/equipment/application/equipment.js';
import {createVillagePeople} from '../../features/people/application/village-people.js';
import {createArena} from '../../features/arena/application/arena.js';
import {createRides, rideIds} from '../../features/rides/application/rides.js';
import {createSkyJourney} from '../../features/sky/application/sky-journey.js';
import {directMatch} from '../../features/arena/domain/arena-layouts.js';
import {createWorldModes} from './world-modes.js';

const rideRoute = id => id === 'rides' || id === 'dragon-hunt' || id === 'dragon-arena' || rideIds.includes(id);

// Assemble mutually dependent systems once. Constructors receive callbacks
// for later transfers, never the mutable application or its DOM panels.
export function createWorldSystems({scene, camera, canvas, renderer, render, terrain, air,
  walker, flight, wildlife, birds, basketball, people=createVillagePeople({scene,camera,walker,terrain})}, village) {
  const {walk, snapshot, notice, pauseWorld, audio, hash, replace} = village;
  const shared = {scene, camera, canvas, terrain, walker, notice};
  const duel = createArena({...shared, villagePeople:people, flight, enterWalk:walk, rememberView:snapshot, pauseWorld,
    borrowMount:temporary => rides.suspend(temporary)});
  const equipment = createEquipment({...shared, renderer, render, flight, wildlife, birds, duel, people,
    enterWalk:walk, gearChanged:village.gearChanged, goHunt:village.goHunt, goBirds:village.goBirds,
    blocked:() => village.gearBlocked() || journey.active || rides.active || duel.mounted});
  const rides = createRides({...shared, flight, people, air, audioWorld:audio, wildlife, birds,
    boost:() => world.enter('sky', {dragon:true}),
    water:village.water,
    arena() {
      rides.clearSkillInput();
      duel.choose(null, true);
    },
    onExit(destination) {
      village.invalidateRide();
      if (destination === 'orbit') return village.returnRideHome();
      if (rideRoute(hash().slice(1))) replace('#person');
    },
  });
  const journey = createSkyJourney({...shared, people, renderer, render, flight, rides,
    gear:equipment.travellingGear, drawLow:village.drawLow,
    onFinish(cs, dragon, transfer) {
      village.resetFlight();
      if (hash() === '#sky' || hash() === '#island') replace(dragon ? '#dragon' : '#fly');
      if (cs) {
        if (rides.active) rides.stop();
        if (flight.active) flight.stop();
        duel.choose(snapshot('#person'), false, true);
      } else if (transfer) notice(dragon ? '已进入低空 · Q 下降 · E 下龙' : '已进入低空 · Q 下降 · V 落地');
      else notice(dragon ? '已返回 · E 下龙' : '已返回起飞处 · 按 V 落地');
    },
  });
  const systems = {basketball, journey, duel, rides, equipment, flight};
  const world = createWorldModes(systems, {...village, directMatch, rideRoute});
  return {world, duel, rides, journey, equipment, people};
}
