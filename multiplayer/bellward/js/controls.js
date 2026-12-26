import './field.js';
const { direction, lockedDirection, clamp } = globalThis.BellwardField;
const el = (id) => document.getElementById(id);

export function controls(camera, { open, command, point, cycle, clear, face, focus, shortcut, switchSet }) {
  const canvas = el('world');
  const keys = new Set(),
    drag = new Map();
  const stick = el('stick'),
    quiet = el('quiet');
  let touchX = 0,
    touchZ = 0,
    slow = false,
    pinch = 0;
  const blocked = () => el('kit').open || el('navbar').open || document.hidden;

  function centre() {
    touchX = touchZ = 0;
    stick.firstElementChild.style.transform = '';
  }
  function release() {
    keys.clear();
    drag.clear();
    centre();
  }
  const actions = { KeyE: 'use', KeyF: 'attack' };
  const pages = { KeyI: 'kit-page', KeyP: 'stats-page', KeyK: 'guide', KeyM: 'map-page', KeyB: 'loot-page' };
  window.addEventListener('keydown', (event) => {
    if (blocked() || event.ctrlKey || event.metaKey || event.altKey) return;
    const { code } = event;
    if (code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    keys.add(code);
    if (actions[code]) command(actions[code]);
    if (/^Digit\d$/.test(code)) shortcut((Number(code.at(-1)) + 9) % 10);
    if (code === 'BracketLeft' || code === 'BracketRight') switchSet(code === 'BracketLeft' ? -1 : 1);
    if (code === 'KeyZ') el('fullscreen').click();
    if (pages[code]) open(pages[code]);
    if (code === 'KeyC') el('reset').click();
    if (code === 'KeyR') face();
    if (code === 'KeyG') el('assess').click();
    if (code === 'KeyV' && !el('sound').hidden) el('sound').click();
    // Short taps may begin and end between two frames.
    if (code === 'KeyJ' || code === 'KeyL') camera.turn(code === 'KeyJ' ? -0.095 : 0.095);
    if (code === 'KeyU' || code === 'KeyO') camera.turn(0, code === 'KeyU' ? -0.056 : 0.056);
    if (code === 'Minus' || code === 'NumpadSubtract') camera.dolly(0.075);
    if (code === 'Equal' || code === 'NumpadAdd') camera.dolly(-0.075);
    if (code === 'KeyT') cycle(event.shiftKey ? -1 : 1);
    if (code === 'KeyH') document.body.classList.toggle('clear-view');
    if (code === 'Escape') {
      document.body.classList.remove('clear-view');
      clear();
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', release);
  new MutationObserver(release).observe(el('navbar'), { attributeFilter: ['open'] });
  new MutationObserver(release).observe(el('kit'), { attributeFilter: ['open'] });
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (blocked()) return;
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
      camera.dolly(clamp(delta * 0.0013, -0.24, 0.24));
    },
    { passive: false }
  );
  function separation() {
    const [a, b] = drag.values();
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (blocked() || e.button !== 0 || drag.size === 2) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drag.set(e.pointerId, { x: e.clientX, y: e.clientY, movement: 0 });
    if (drag.size === 2) {
      for (const p of drag.values()) p.movement = 100;
      pinch = separation();
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const pos = drag.get(e.pointerId);
    if (!pos || blocked()) return;
    const dx = e.clientX - pos.x,
      dy = e.clientY - pos.y;
    pos.movement += Math.hypot(dx, dy);
    pos.x = e.clientX;
    pos.y = e.clientY;
    if (drag.size === 2) {
      const d = separation();
      camera.dolly(Math.log(pinch / d));
      pinch = d;
    } else {
      const speed = 0.005 * Number(el('sensitivity').value);
      camera.turn(dx * speed, dy * speed * (el('invert').checked ? -1 : 1));
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    const pos = drag.get(e.pointerId);
    if (pos && pos.movement < 6 && !blocked()) point(pos.x, pos.y);
    drag.delete(e.pointerId);
  });
  canvas.addEventListener('lostpointercapture', (e) => drag.delete(e.pointerId));
  canvas.addEventListener('pointercancel', (e) => drag.delete(e.pointerId));
  // A fast orbit or map drag can suppress the next emulated click. Activate
  // only on a release over the same button. Keep scrolling kit inputs native.
  function touchButtons(element, enabled) {
    element.addEventListener(
      'touchend',
      (event) => {
        const button = event.target.closest('button');
        if (!button || !event.cancelable) return;
        event.preventDefault();
        if (!enabled()) return;
        for (const touch of event.changedTouches) {
          const hit = document.elementFromPoint(touch.clientX, touch.clientY);
          if (hit?.closest('button') === button) {
            button.click();
            return;
          }
        }
      },
      { passive: false }
    );
  }
  touchButtons(el('hud'), () => !blocked());
  touchButtons(el('atlas-tools'), () => el('kit').open && !el('atlas').hidden);
  function steer(e) {
    if (!stick.hasPointerCapture(e.pointerId)) return;
    const rect = stick.getBoundingClientRect();
    const dx = (e.clientX - rect.left - rect.width / 2) / 29,
      dz = (e.clientY - rect.top - rect.height / 2) / 29;
    const r = Math.max(1, Math.hypot(dx, dz));
    touchX = dx / r;
    touchZ = dz / r;
    stick.firstElementChild.style.transform = 'translate(' + touchX * 29 + 'px,' + touchZ * 29 + 'px)';
  }
  stick.addEventListener('pointerdown', (e) => {
    stick.setPointerCapture(e.pointerId);
    steer(e);
  });
  stick.addEventListener('pointermove', steer);
  stick.addEventListener('lostpointercapture', centre);
  el('next').onclick = () => cycle();
  el('turn').onclick = face;
  el('reset').onclick = el('reset-view').onclick = () => {
    clear();
    camera.reset();
  };
  quiet.onclick = () => {
    slow = !slow;
    quiet.setAttribute('aria-pressed', String(slow));
  };
  const pressed = (...codes) => Number(codes.some((k) => keys.has(k)));
  return {
    release,
    rotate(dt) {
      if (blocked()) return;
      camera.turn((pressed('KeyL') - pressed('KeyJ')) * dt * 2.1, (pressed('KeyO') - pressed('KeyU')) * dt * 0.95);
      camera.dolly(dt * 1.27 * (pressed('Minus', 'NumpadSubtract') - pressed('Equal', 'NumpadAdd')));
    },
    motion() {
      if (blocked()) return { x: 0, z: 0, walk: false };
      const x = pressed('KeyD', 'ArrowRight') - pressed('KeyA', 'ArrowLeft') + touchX;
      const z = pressed('KeyS', 'ArrowDown') - pressed('KeyW', 'ArrowUp') + touchZ;
      const walk = slow || !!pressed('ShiftLeft', 'ShiftRight');
      const aim = focus();
      const input = aim ? lockedDirection(x, z, aim.me, aim.target, aim.space, walk) : direction(x, z, camera.yaw);
      return { ...input, walk };
    }
  };
}
