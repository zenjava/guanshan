import { walkerCharacterControls } from '../../characters/ui/character-select.js';
import {Vector2,MathUtils} from 'three';
import {createWalkerPanel} from '../ui/walker-panel.js';

const {clamp,lerp}=MathUtils;
const keysAllowed = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ShiftLeft',
  'ShiftRight',
  'Space',
  'KeyK',
  'KeyC',
  'KeyZ',
]);
export function controls({places,WALK,BRISK,RUN,walkKey = e => e.code}, teleport, togglePortrait, halt, jump, toggleStance, onSprint) {
  const {panel,stick,knob,jumpButton,portrait,selector}=createWalkerPanel(places);
  const character = walkerCharacterControls(panel);
  portrait.onclick = () => togglePortrait();
  jumpButton.onclick = () => {
    if (!restricted()) jump();
  };
  const buttons = new Set();
  let helmThrottle;
  const axis = new Vector2();
  let drag = null,
    flying = false;
  const restricted = () =>
    !!document.querySelector(
      'dialog[open],#light:not([hidden]),#climate:not([hidden]),#jump-map:not([hidden]),#gear-pouch:not([hidden]),body.round-menu,body.jumping,main[inert]',
    );
  function blocked(e) {
    if (restricted()) {
      clear();
      return true;
    }
    return (
      panel.hidden ||
      e.target?.closest?.('input,textarea,select,[contenteditable=true]') ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    );
  }
  function release() {
    drag = null;
    axis.set(0, 0);
    knob.style.transform = '';
    stick.dataset.running = 'false';
  }
  function clear() {
    buttons.clear();
    release();
    halt();
  }
  function adjust(e) {
    if (drag !== e.pointerId) return;
    const b = stick.getBoundingClientRect();
    axis
      .set(e.clientX - b.left - b.width * 0.5, e.clientY - b.top - b.height * 0.5)
      .divideScalar(b.width * 0.455)
      .clampLength(0, 1);
    const scale = b.width * 0.315;
    knob.style.transform = 'translate(' + axis.x * scale + 'px,' + axis.y * scale + 'px)';
    stick.dataset.running = String(axis.length() > 0.89);
  }
  stick.onpointerdown = (e) => {
    if (drag !== null || restricted()) return;
    e.preventDefault();
    stick.setPointerCapture(e.pointerId);
    drag = e.pointerId;
    adjust(e);
  };
  stick.onpointermove = adjust;
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        if (drag === e.pointerId) release();
      };
  selector.onchange = () => {
    teleport(selector.value);
    selector.blur();
  };
  window.addEventListener(
    'keydown',
    (e) => {
      const code = walkKey(e);
      if (flying || !keysAllowed.has(code) || blocked(e) || e.isComposing) return;
      if(code.startsWith('Shift')&&document.querySelector('#gear-scope:not([hidden])'))return;
      if (!e.code.startsWith('Shift')) e.preventDefault();
      e.stopImmediatePropagation();
      if (helmThrottle) {
        const gear = { KeyW:1, ArrowUp:1, KeyS:-1, ArrowDown:-1 }[code];
        if (gear && !e.repeat) helmThrottle(gear);
        if (!['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(code)) return;
      }
      if (e.repeat && !buttons.has(code)) return;
      if (!buttons.has(code) && !e.repeat) {
        if (code === 'Space') onSprint();
        if (code === 'KeyK') jump();
        if (code === 'KeyC') toggleStance('crouch');
        if (code === 'KeyZ') toggleStance('prone');
      }
      buttons.add(code);
    },
    true,
  );
  window.addEventListener(
    'keyup',
    (e) => {
      const code = walkKey(e);
      const wasHeld = buttons.delete(code);
      if (wasHeld && code === 'Space') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', clear);
  document.addEventListener('focusin', () => {
    if (restricted()) clear();
  });
  const pressed = (a, b) => Number(buttons.has(a) || buttons.has(b));
  const direction = new Vector2();
  function directionNow() {
    if ((buttons.size || drag !== null) && restricted()) clear();
    const right = pressed('KeyD', 'ArrowRight'),
      left = pressed('KeyA', 'ArrowLeft');
    const forward = pressed('KeyW', 'ArrowUp'),
      back = pressed('KeyS', 'ArrowDown');
    direction.set(right - left, forward - back);
    const pace = buttons.has('Space') ? RUN : pressed('ShiftLeft', 'ShiftRight') ? BRISK : WALK;
    if (direction.lengthSq() > 0) return direction.normalize().multiplyScalar(pace);
    const d = axis.length();
    // Space on its own is a forward sprint. Opposite movement keys cancel
    // rather than falling through to the automatic forward direction.
    if (d < 0.087) {
      if (buttons.has('Space') && !right && !left && !forward && !back) direction.y = RUN;
      return direction;
    }
    const speed = d <= 0.89 ? pace * clamp((d - 0.087) / 0.57, 0, 1) : lerp(pace, RUN, (d - 0.89) / 0.11);
    return direction.set(axis.x, -axis.y).multiplyScalar(speed / d);
  }
  function showPortrait(on) {
    portrait.setAttribute('aria-pressed', String(on));
    portrait.querySelector('span').textContent = on ? '返回行走' : '近看人物';
  }
  function setFlight(on) {
    flying = on;
    character.flight(on);
    clear();
    portrait.hidden = on;
    jumpButton.hidden = on;
    panel.querySelector('#walker-places').hidden = on;
  }
  function flightStick() {
    if (!flying || axis.length() < 0.087 || restricted()) return { x: 0, y: 0 };
    return { x: axis.x, y: -axis.y };
  }
  return {
    character,
    show(on){panel.hidden=!on},
    select(key){selector.value=key},
    clear,
    directionNow,
    setHelm(fn){clear();helmThrottle=fn},
    showPortrait,
    setFlight,
    flightStick,
    sprintHeld: () => buttons.has('Space'),
  };
}
