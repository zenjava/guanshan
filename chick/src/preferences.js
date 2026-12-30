import {saves} from '../../src/engine/resources/saves.js';
export const readPref=(key,fallback)=>saves.read('guguchick.'+key,fallback);
export const savePref=(key,value)=>saves.write('guguchick.'+key,value);
