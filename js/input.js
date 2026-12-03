// Unified input from keyboard + touch drag, merged into one control state.
// Output of readInput(): { steer: -1..1, throttle: 0..1, brake: 0..1 }

const state = { left: false, right: false, gas: false, brake: false };

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', Space: 'gas',
  ArrowDown: 'brake', KeyS: 'brake',
};

function setKey(code, down) {
  const key = KEYMAP[code];
  if (key) {
    state[key] = down;
    return true;
  }
  return false;
}

// --- Touch drag joystick ---
const joy = { active: false, ox: 0, oy: 0, dx: 0, dy: 0 };
const R = 80; // max drag radius (px) for full effect

function touchStart(e) {
  if (e.target.closest('.overlay')) return; // don't hijack overlay buttons
  const t = e.changedTouches[0];
  joy.active = true;
  joy.ox = t.clientX;
  joy.oy = t.clientY;
  joy.dx = 0;
  joy.dy = 0;
}

function touchMove(e) {
  if (!joy.active) return;
  e.preventDefault();
  const t = e.changedTouches[0];
  joy.dx = t.clientX - joy.ox;
  joy.dy = t.clientY - joy.oy;
}

function touchEnd(e) {
  if (!joy.active) return;
  if (e.target.closest('.overlay')) return;
  joy.active = false;
  joy.dx = 0;
  joy.dy = 0;
}

export function initInput() {
  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (setKey(e.code, true)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (setKey(e.code, false)) e.preventDefault();
  });

  // Clear everything if the window loses focus
  window.addEventListener('blur', () => {
    state.left = state.right = state.gas = state.brake = false;
    joy.active = false;
    joy.dx = joy.dy = 0;
  });

  // Touch drag on the canvas / body
  const target = document.getElementById('scene') || document.body;
  target.addEventListener('touchstart', touchStart, { passive: true });
  target.addEventListener('touchmove', touchMove, { passive: false });
  target.addEventListener('touchend', touchEnd, { passive: true });
  target.addEventListener('touchcancel', touchEnd, { passive: true });
}

export function readInput() {
  let steer = 0;
  let throttle = 0;
  let brake = 0;

  // Keyboard: camera at z=-13 → screen-right = world -X
  // Positive steer → heading increases → car moves +X → screen LEFT
  // Negative steer → heading decreases → car moves -X → screen RIGHT
  if (state.left) steer += 1;    // Left key → positive steer → +X → screen left
  if (state.right) steer -= 1;   // Right key → negative steer → -X → screen right
  if (state.gas) throttle = 1;
  if (state.brake) brake = 1;

  // Touch drag (takes priority if active)
  if (joy.active) {
    steer = -joy.dx / R;         // drag left (dx<0) → positive steer → screen left
    throttle = joy.dy < 0 ? Math.min(-joy.dy / R, 1) : 0;  // drag up (dy<0) → go
    brake = joy.dy > 0 ? Math.min(joy.dy / R, 1) : 0;      // drag down (dy>0) → brake
    steer = Math.max(-1, Math.min(1, steer));
    throttle = Math.max(0, Math.min(1, throttle));
    brake = Math.max(0, Math.min(1, brake));
  }

  return { steer, throttle, brake };
}