import { keyHint } from '../../../engine/platform/browser/keyboard-bindings.js';

// Shared hints for the travelling picker, weapon drawer and both combat HUDs.
export function formKey(action) {
  return action === 'basic' ? keyHint('basic', 'J') : keyHint('weaponSkill', 'K');
}
