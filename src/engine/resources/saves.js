import {browserStorage} from '../platform/browser/storage.js';
import {createSaveStore} from '../runtime/save-store.js';

export const saves = createSaveStore(browserStorage);
export {browserStorage as durableStore};
