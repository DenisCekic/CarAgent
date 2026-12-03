// DOM HUD: coin counter, speed, and start/win overlays.

function el(id) { return document.getElementById(id); }

export function initHUD(onStart, onRestart) {
  const coinEl = el('hud-coins');
  const speedEl = el('hud-speed');
  const startOverlay = el('overlay-start');
  const winOverlay = el('overlay-win');
  const btnStart = el('btn-start');
  const btnRestart = el('btn-restart');
  const timeFinal = el('hud-time-final');

  if (btnStart) btnStart.addEventListener('click', () => onStart && onStart());
  if (btnRestart) btnRestart.addEventListener('click', () => onRestart && onRestart());

  return {
    setScore(collected, total) {
      if (coinEl) coinEl.textContent = `${collected} / ${total}`;
    },
    setSpeed(kmh) {
      if (speedEl) speedEl.textContent = `${Math.round(kmh)}`;
    },
    showWin(timeSeconds) {
      if (startOverlay) startOverlay.classList.add('hidden');
      if (winOverlay) winOverlay.classList.remove('hidden');
      if (timeFinal) timeFinal.textContent = timeSeconds.toFixed(1) + 's';
    },
    showStart() {
      if (startOverlay) startOverlay.classList.remove('hidden');
      if (winOverlay) winOverlay.classList.add('hidden');
    },
    hideOverlays() {
      if (startOverlay) startOverlay.classList.add('hidden');
      if (winOverlay) winOverlay.classList.add('hidden');
      const hint = el('drag-hint');
      if (hint) hint.classList.add('fade');
    },
  };
}
