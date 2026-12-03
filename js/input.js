// Unified input from keyboard + touch, merged into one control state.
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
    return true; // we handled it
  }
  return false;
}

function bindButton(id, key) {
  const el = document.getElementById(id);
  if (!el) return;
  const press = (e) => {
    e.preventDefault();
    state[key] = true;
    el.classList.add('active');
    if (el.setPointerCapture) el.setPointerCapture(e.pointerId);
  };
  const release = () => {
    state[key] = false;
    el.classList.remove('active');
  };
  el.addEventListener('pointerdown', press);
  el.addEventListener('pointerup', release);
  el.addEventListener('pointercancel', release);
  el.addEventListener('lostpointercapture', release);
}

export function initInput() {
  // Keyboard
  window.addEventListener('keydown', (e) => {
    if (setKey(e.code, true)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (setKey(e.code, false)) e.preventDefault();
  });
  // Clear everything if the window loses focus (e.g. alt-tab)
  window.addEventListener('blur', () => {
    state.left = state.right = state.gas = state.brake = false;
    document.querySelectorAll('.btn.active').forEach((b) => b.classList.remove('active'));
  });

  // Touch / mouse buttons
  bindButton('btn-left', 'left');
  bindButton('btn-right', 'right');
  bindButton('btn-gas', 'gas');
  bindButton('btn-brake', 'brake');
}

export function readInput() {
  let steer = 0;
  if (state.left) steer -= 1;
  if (state.right) steer += 1;
  return {
    steer,
    throttle: state.gas ? 1 : 0,
    brake: state.brake ? 1 : 0,
  };
}
