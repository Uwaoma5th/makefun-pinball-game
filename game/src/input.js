// Keyboard, mouse and touch input. The game reads a held-state snapshot each step;
// one-shot actions (confirm, pause, mute) are queued and taken once.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT_KEYS = new Set(['KeyZ', 'ArrowLeft', 'ShiftLeft']);
const RIGHT_KEYS = new Set(['KeyX', 'Slash', 'ArrowRight', 'ShiftRight']);
const PLUNGER_KEYS = new Set(['Space', 'ArrowDown']);
const CONFIRM_KEYS = new Set(['Enter', 'Space']);
const PAUSE_KEYS = new Set(['KeyP']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let pointerLeft = false;
  let pointerRight = false;
  let pointerPlunger = false;
  let pointerId = null;

  function press(code) {
    if (CONFIRM_KEYS.has(code)) actions |= ACTION_CONFIRM;
    if (PAUSE_KEYS.has(code)) actions |= ACTION_PAUSE;
    if (MUTE_KEYS.has(code)) actions |= ACTION_MUTE;
  }

  function onKeyDown(event) {
    if (event.repeat) {
      // Holding Space to charge the plunger is a repeat-safe hold; nothing to queue.
      if (PLUNGER_KEYS.has(event.code)) held.add(event.code);
      return;
    }
    held.add(event.code);
    press(event.code);
    if (LEFT_KEYS.has(event.code) || RIGHT_KEYS.has(event.code) || PLUNGER_KEYS.has(event.code) || CONFIRM_KEYS.has(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function pointerZone(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 760;
    const y = ((event.clientY - rect.top) / rect.height) * 1080;
    return { x, y };
  }

  function onPointerDown(event) {
    if (pointerId !== null) return;
    pointerId = event.pointerId;
    const { x, y } = pointerZone(event);
    // A press in the plunger lane charges the plunger; anywhere else, the half
    // of the table pressed is the flipper that fires.
    if (x >= 650 && y >= 700) pointerPlunger = true;
    else if (x < 380) pointerLeft = true;
    else pointerRight = true;
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  }

  function onPointerUp(event) {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    pointerLeft = false;
    pointerRight = false;
    pointerPlunger = false;
  }

  function onPointerCancel(event) {
    if (event.pointerId === pointerId) onPointerUp(event);
  }

  function onBlur() {
    held.clear();
    pointerLeft = false;
    pointerRight = false;
    pointerPlunger = false;
    pointerId = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  function heldAny(codes) {
    for (const code of codes) if (held.has(code)) return true;
    return false;
  }

  return {
    /** Held flipper/plunger state for this step. */
    state() {
      return {
        left: heldAny(LEFT_KEYS) || pointerLeft,
        right: heldAny(RIGHT_KEYS) || pointerRight,
        plunger: heldAny(PLUNGER_KEYS) || pointerPlunger,
      };
    },
    /** One-shot actions since the last take, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
