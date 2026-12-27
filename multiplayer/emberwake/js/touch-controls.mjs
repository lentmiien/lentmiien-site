// A second finger can press a button while the first holds the stick.
// Only the primary contact generates compatibility mouse events and click.
// Let that click finish before opening a dialog over the original button.
export function onPress(node, action) {
  node.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' && !event.isPrimary) {
      event.preventDefault();
      action();
    }
  });
  node.addEventListener('click', action);
}

// The server accepts eight digital inputs. Resolve the stick to the same
// cardinal/diagonal directions as WASD and use the outer ring for Shift.
function steer(stick, state, { clientX, clientY }, { left, top, width }) {
  const radius = width / 2;
  const x = clientX - left - radius, y = clientY - top - radius;
  const distance = Math.hypot(x, y);
  const threshold = Math.max(radius * .18, distance * Math.sin(Math.PI / 8));
  state.forward = y < -threshold;
  state.back = y > threshold;
  state.left = x < -threshold;
  state.right = x > threshold;
  state.sprint = distance >= radius * .85;
  const scale = Math.min(1, radius * .6 / distance);
  stick.firstElementChild.style.transform = `translate(${x * scale}px, ${y * scale}px)`;
  stick.classList.toggle('sprinting', state.sprint);
}

// Capture each contact independently. In particular, lifting the aiming
// finger must not stop a held jump, a swing or the other thumb's movement.
export function touchControls({ canvas, stick, jump, dive, mine, active, look, send }) {
  const state = {};
  const contacts = new Map();
  function release(node) {
    const contact = contacts.get(node);
    contacts.delete(node);
    node.classList.remove('held');
    if (node === stick) {
      stick.firstElementChild.style.transform = '';
      stick.classList.remove('sprinting');
      state.forward = state.back = state.left = state.right = state.sprint = false;
    } else if (contact.key) state[contact.key] = false;
    if (node.hasPointerCapture(contact.id)) node.releasePointerCapture(contact.id);
  }
  function bind(node, key) {
    node.addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse' || !active() || contacts.has(node)) return;
      event.preventDefault();
      node.setPointerCapture(event.pointerId);
      const contact = { id: event.pointerId, x: event.clientX, y: event.clientY, key };
      contacts.set(node, contact);
      if (node === stick) {
        contact.bounds = stick.getBoundingClientRect();
        steer(stick, state, event, contact.bounds);
      }
      if (key) {
        state[key] = true;
        node.classList.add('held');
      }
      if (node !== canvas) send();
    });
    node.addEventListener('pointermove', event => {
      const contact = contacts.get(node);
      if (contact?.id !== event.pointerId || !active()) return;
      // The regular 20 Hz input timer samples drags, regardless of screen refresh rate.
      if (node === stick) return steer(stick, state, event, contact.bounds);
      if (node !== canvas && node !== mine) return;
      const dx = event.clientX - contact.x, dy = event.clientY - contact.y;
      if (node === mine && !contact.aiming && Math.hypot(dx, dy) < 6) return;
      contact.aiming = true;
      contact.x = event.clientX;
      contact.y = event.clientY;
      look(dx, dy);
    });
    const end = event => {
      if (contacts.get(node)?.id !== event.pointerId) return;
      release(node);
      if (node !== canvas) send();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) node.addEventListener(type, end);
  }
  bind(canvas);
  bind(stick);
  bind(jump, 'jump');
  bind(dive, 'down');
  bind(mine, 'mine');
  return {
    state,
    clear() {
      for (const node of contacts.keys()) release(node);
    }
  };
}
