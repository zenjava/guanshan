import {browserStorage} from './storage.js';

const labels = {
  ArrowUp:'↑', ArrowDown:'↓', ArrowLeft:'←', ArrowRight:'→', Space:'空格', Backspace:'⌫',
  ShiftLeft:'左 Shift', ShiftRight:'右 Shift', Backquote:'`', Minus:'−', Equal:'=',
  BracketLeft:'[', BracketRight:']', Backslash:'\\', Semicolon:';', Quote:"'",
  Comma:',', Period:'.', Slash:'/',
};
const shifted = 'Shift+';
const shiftKey = code => code === 'ShiftLeft' || code === 'ShiftRight';
const validKey = code => {
  if (typeof code !== 'string') return false;
  if (code.startsWith(shifted)) {
    code = code.slice(shifted.length);
    if (shiftKey(code)) return false;
  }
  return Object.hasOwn(labels,code) || /^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code);
};
export const keyLabel = code => code?.startsWith(shifted) ? '⇧ '+keyLabel(code.slice(shifted.length)) :
  labels[code] ?? (code || '').replace(/^(Key|Digit)/, '').replace(/^Numpad/, '数字键盘 ');
export const keyChord = e => e.shiftKey && !shiftKey(e.code) ? shifted+e.code : e.code;
export const keyboardField = e => e.target?.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
export const plainKey = e => !e.ctrlKey && !e.metaKey && !e.altKey && !e.isComposing;

// Heads-up displays ask for the active primary label, without depending on
// the app's command catalogue. A standalone scene can supply its own fallback.
let activeBindings;
export function publishKeyHints(bindings){activeBindings=bindings}
export function keyHint(id,fallback=''){
  return activeBindings?.label(id)?.split(' / ')[0] || fallback;
}

// Keys are physical codes. Keep the slot number when only the alternate is bound.
// Old saves held one code per action. They continue to replace both defaults.
export function createKeyboardBindings(storageKey, groups, reserved, controlReserved = {}) {
  const actions = new Map(groups.flatMap(group => group.actions.map(action => [action.id, action])));
  const scopes = Object.keys(reserved);
  const overrides = new Map();
  const slots = (action,changes=overrides) => changes.get(action.id) ?? action.keys;
  const keys = (id,scope) => {
    const action=actions.get(id);
    if (!action) return [];
    const pair=slots(action).filter(Boolean);
    return scope ? pair.map(code=>physical(action,code,scope)) : pair;
  };
  const physical=(action,code,scope)=>action.inScope?.(code,scope) ?? code;
  const matches = (table,e,scope) => table.get(scope)?.get(keyChord(e)) ?? table.get(scope)?.get(e.code);
  const forwarded = new WeakMap();
  const held = new Map();

  function compile(changes) {
    const table = new Map(scopes.map(scope => [scope,new Map()]));
    for (const action of actions.values()) {
      const pair = slots(action,changes);
      if (pair.length>2 || pair.some(code=>code!=null && !validKey(code)) ||
          (!pair.some(Boolean) && action.keys.length && !action.optional)) return {error:'至少保留一个按键。'};
      for (const scope of action.scopes) {
        for (const binding of pair) {
          if (!binding) continue;
          const code=physical(action,binding,scope);
          if (reserved[scope].includes(code) || (action.control && controlReserved[scope]?.includes(code)))
            return {error:'此按键已用于当前场景的其他操作。'};
          const other = table.get(scope).get(code);
          if (other) return {error:'此按键已绑定「'+other.label+'」。',other};
          table.get(scope).set(code,action);
        }
      }
    }
    return {table};
  }
  const defaults = compile(overrides);
  if (defaults.error) throw new Error(defaults.error);
  let index = defaults.table;
  try {
    const saved = JSON.parse(browserStorage.get(storageKey));
    for (const [id,value] of Object.entries(saved ?? {})) {
      if (!actions.has(id)) continue;
      const pair = Array.isArray(value) ? value : [value];
      if (pair.length<=2 && pair.every(code=>code===null || validKey(code))) overrides.set(id,pair);
    }
    // Added optional commands must never erase an older custom profile.
    const used = new Set([...overrides.values()].flat());
    for (const [id,item] of actions) {
      if (item.optional && !overrides.has(id) && item.keys.some(key=>used.has(key))) overrides.set(id,[]);
    }
    const restored = compile(overrides);
    if (restored.table) index=restored.table;
    else overrides.clear();
  } catch {}
  function save(changes) {
    const {table,error} = compile(changes);
    if (error) return {error};
    index = table;
    overrides.clear();
    for (const [id,pair] of changes) overrides.set(id,pair);
    try {browserStorage.set(storageKey, JSON.stringify(Object.fromEntries(overrides)));return {saved:true}}
    catch {return {saved:false}}
  }
  function plan(id, code, slot=0, exchange=false) {
    const action = actions.get(id);
    if (!action || ![0,1].includes(slot) || (code!==null&&!validKey(code)))
      return {error:'请选择字母、数字、方向键、空格、Shift 或标点键。'};
    const changes = new Map(overrides);
    const pair = [...slots(action)];
    const previous = pair[slot] ?? null;
    pair[slot] = code;
    changes.set(id,pair);
    const conflicts = new Set(action.scopes.map(scope=>index.get(scope).get(physical(action,code,scope))).filter(Boolean));
    if (code && conflicts.size && previous!==code) {
      const [other] = conflicts;
      const error = '此按键已绑定「'+other.label+'」。';
      if (conflicts.size>1) return {error};
      const target = [...slots(other,changes)];
      const otherSlot=slots(other).indexOf(code);
      if (otherSlot<0) return {error};
      target[otherSlot] = previous;
      changes.set(other.id,target);
      if (!exchange) return {error,swap:!compile(changes).error};
    }
    return {changes};
  }
  function set(...args) {
    const result=plan(...args);
    return result.error ? result : save(result.changes);
  }
  function preview(id,code,slot) {
    const result=plan(id,code,slot);
    if (result.error) return result;
    return {error:compile(result.changes).error};
  }

  // Most controllers use physical browser codes. Only changed bindings are
  // translated, once at capture, before any scene-specific input listener.
  // Keep the down decision until keyup, even if Shift or the scene changed.
  function redirect(e, scope) {
    if (forwarded.has(e)) return false;
    const release=e.type==='keyup';
    let entry=held.get(e.code);
    if (release) held.delete(e.code);
    if (!entry) {
      if (release || !plainKey(e) || keyboardField(e)) return false;
      const action=matches(index,e,scope);
      const original=matches(defaults.table,e,scope);
      if (!action && !original) return false;
      const code=action?.native ? (action.keys.includes(e.code) ? e.code : action.keys[0]) : '';
      entry={action,code,original};
      held.set(e.code,entry);
    }
    const {action,code,original} = entry;
    if (action===original && matches(index,e,scope)===action) return false;
    if (!action || code || original?.native || release) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!action) return true;
      const mapped = new KeyboardEvent(e.type,{
        code:code || 'Unidentified',key:e.key,repeat:e.repeat,shiftKey:e.shiftKey,
        bubbles:true,cancelable:true,composed:true,
      });
      forwarded.set(mapped,action);
      e.target.dispatchEvent(mapped);
      return true;
    }
    return false;
  }
  const resolve = (e,scope) => forwarded.get(e) ?? matches(index,e,scope);
  return {
    groups, set, preview, keys, redirect,
    clear:()=>held.clear(),
    reset:()=>save(new Map()).saved,
    slots:id=>[...slots(actions.get(id))],
    label:(id,scope)=>keys(id,scope).map(keyLabel).join(' / '),
    action:(e,scope)=>plainKey(e) ? resolve(e,scope)?.id : undefined,
    control(e,scope) {
      const action = resolve(e,scope);
      if (!action?.control || !action.scopes.includes(scope)) return '';
      return action.keys.includes(e.code) ? e.code : action.keys[0];
    },
  };
}
