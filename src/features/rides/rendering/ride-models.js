import {createRideModel as motorcycle} from './ride-motorcycle.js';
import {createRideModel as horse} from './ride-horse.js';
import {createRideModel as dragon} from './ride-dragon.js';
import {createRideModel as tank} from './ride-tank.js';
import {createRideModel as car} from './ride-car.js';
import {createRideModel as jet} from './ride-jet.js';

export const rideModels={motorcycle,horse,dragon,tank,car,jet};
export const rideIds=Object.keys(rideModels);
