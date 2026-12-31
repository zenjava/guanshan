import {browserStorage} from './storage.js';

const labels = {
  ArrowUp:'↑', ArrowDown:'↓', ArrowLeft:'←', ArrowRight:'→', Space:'空格',
  ShiftLeft:'左 Shift', ShiftRight:'右 Shift', Backquote:'`', Minus:'−', Equal:'=',
  BracketLeft:'[', BracketRight:']', Backslash:'\\', Semicolon:';', Quote:"'",
  Comma:',', Period:'.', Slash:'/',
};
const keyPattern = /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9])$/;
const validKey = code => typeof code === 'string' && (Object.hasOwn(labels, code) || keyPattern.test(code));
export const keyLabel = code => labels[code] ?? code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, '数字键盘 ');
export const keyboardField = e => e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
export const plainKey = e => !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing;

export function createKeyboardBindings(storageKey, groups, reserved, controlReserved = {}) {
  const actions = new Map(groups.flatMap(group => group.actions.map(action => [action.id, action])));
  const overrides = new Map();
  const scopes = Object.keys(reserved);
  const index = new Map();
  const keys = action => overrides.has(action.id) ? [overrides.get(action.id)].filter(Boolean) : action.keys;
  const validAssignment = (action, code) => action && (code === null ? !action.keys.length : validKey(code));
  const reservedKey = (action, scope, code) => reserved[scope].includes(code) ||
    (action.control && controlReserved[scope]?.includes(code));

  function rebuild() {
    for (const scope of scopes) {
      const bindings = new Map();
      for (const action of actions.values()) {
        if (!action.scopes.includes(scope)) continue;
        for (const code of keys(action)) bindings.set(code, action);
      }
      index.set(scope, bindings);
    }
  }
  function conflict(action, code) {
    for (const scope of action.scopes) {
      if (reservedKey(action, scope, code)) return '此按键已用于当前场景的其他操作。';
      const other = index.get(scope).get(code);
      if (other && other !== action) return `此按键已绑定「${other.label}」。`;
    }
  }
  function change(id, code) {
    const action = actions.get(id);
    if (!validAssignment(action, code)) return '请选择字母、数字、方向键、空格、Shift 或标点键。';
    const error = conflict(action, code);
    if (error) return error;
    overrides.set(id, code);
    rebuild();
  }
  function save() {
    try {browserStorage.set(storageKey, JSON.stringify(Object.fromEntries(overrides)));return true}
    catch {return false}
  }
  try {
    const saved = JSON.parse(browserStorage.get(storageKey));
    for (const [id, code] of Object.entries(saved ?? {})) {
      const action = actions.get(id);
      if (validAssignment(action, code) && !action.scopes.some(scope=>reservedKey(action,scope,code))) overrides.set(id, code);
    }
    for (const scope of scopes) {
      const used = new Set();
      for (const action of actions.values()) {
        if (!action.scopes.includes(scope)) continue;
        for (const code of keys(action)) {
          if (used.has(code)) overrides.clear();
          used.add(code);
        }
      }
    }
  } catch {}
  rebuild();

  return {
    groups,
    set(id, code) {
      const error = change(id, code);
      return error ? {error} : {saved:save()};
    },
    reset() {overrides.clear();rebuild();return save()},
    keys: id => keys(actions.get(id)),
    label: id => keys(actions.get(id)).map(keyLabel).join(' / '),
    action: (e, scope) => plainKey(e) ? index.get(scope).get(e.code)?.id : undefined,
    control(e, scope) {
      const action = index.get(scope).get(e.code);
      if (!action?.control) return '';
      return overrides.has(action.id) ? action.keys[0] : e.code;
    },
  };
}
