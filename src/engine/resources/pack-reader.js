// Both the early loader and the village use the same browser adapters.
import {createPackReader} from '../runtime/pack-reader.js';
import {request, unpack, delay} from '../platform/browser/asset-io.js';
export {unpack, inflate, decodeImage} from '../platform/browser/asset-io.js';
export {eachLimit} from '../core/work-queue.js';

export const {binary, readPack} = createPackReader({
  request, unpack, delay,
  remote: source => typeof source === 'string' && source.startsWith('/a/'),
  retry: attempt => performance.mark('guanshan:retry-' + attempt),
});
