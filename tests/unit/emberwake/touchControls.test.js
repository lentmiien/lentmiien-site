const { JSDOM } = require('node:module').createRequire(__filename)('jsdom');

let touchControls, onPress, window, nodes, touch, active, look, send;
beforeAll(async () => {
  ({ touchControls, onPress } = await import('../../../multiplayer/emberwake/js/touch-controls.mjs'));
});
beforeEach(() => {
  ({ window } = new JSDOM());
  nodes = {};
  for (const key of ['canvas', 'stick', 'jump', 'dive', 'mine']) {
    const node = window.document.createElement('div');
    const captured = new Set();
    node.setPointerCapture = id => captured.add(id);
    node.releasePointerCapture = id => captured.delete(id);
    node.hasPointerCapture = id => captured.has(id);
    nodes[key] = node;
  }
  nodes.stick.append(window.document.createElement('span'));
  nodes.stick.getBoundingClientRect = () => ({ left: 20, top: 150, width: 100 });
  active = true;
  look = jest.fn();
  send = jest.fn();
  touch = touchControls({ ...nodes, active: () => active, look, send });
});
afterEach(() => window.close());

function pointer(node, type, id, x = 70, y = 200, options = {}) {
  nodes[node].dispatchEvent(new window.PointerEvent(type, {
    pointerType: 'touch', pointerId: id, clientX: x, clientY: y, ...options
  }));
}

test('stick has a neutral center, eight directions and an outer sprint zone', () => {
  pointer('stick', 'pointerdown', 1, 74, 196);
  const held = () => Object.keys(touch.state).filter(k => touch.state[k]).sort();
  expect(held()).toEqual([]);
  pointer('stick', 'pointermove', 1, 77, 170);
  expect(held()).toEqual(['forward']);
  pointer('stick', 'pointermove', 1, 95, 175);
  expect(held()).toEqual(['forward', 'right']);
  pointer('stick', 'pointermove', 1, 20, 250);
  expect(held()).toEqual(['back', 'left', 'sprint']);
  expect(nodes.stick.classList.contains('sprinting')).toBe(true);
  expect(send).toHaveBeenCalledTimes(1); // Moving is sampled by the sender.
  pointer('stick', 'pointerup', 1);
  expect(held()).toEqual([]);
  expect(nodes.stick.firstChild.style.transform).toBe('');
  expect(send).toHaveBeenCalledTimes(2);
});

test('walking, aiming and jumping have independent owners and cancellation', () => {
  pointer('stick', 'pointerdown', 1, 70, 160);
  pointer('canvas', 'pointerdown', 2);
  pointer('jump', 'pointerdown', 3);
  pointer('canvas', 'pointerdown', 4);
  pointer('canvas', 'pointermove', 4, 30, 240);
  pointer('canvas', 'pointermove', 2, 110, 180);
  expect(look.mock.calls).toEqual([[40, -20]]);
  pointer('jump', 'pointercancel', 3);
  expect(touch.state).toMatchObject({ forward: true, jump: false });
  pointer('stick', 'lostpointercapture', 1);
  expect(touch.state.forward).toBe(false);
  pointer('canvas', 'pointermove', 2, 120, 195);
  expect(look).toHaveBeenLastCalledWith(10, 15);
});

test('mine tolerates a slight tremor and allows tracking, then clearing drops every hold', () => {
  pointer('mine', 'pointerdown', 5);
  pointer('dive', 'pointerdown', 6);
  pointer('mine', 'pointermove', 5, 72, 202);
  expect(look).not.toHaveBeenCalled();
  pointer('mine', 'pointermove', 5, 62, 213);
  expect(look).toHaveBeenCalledWith(-8, 13);
  expect(touch.state).toMatchObject({ down: true, mine: true });
  touch.clear();
  expect(touch.state).toMatchObject({ down: false, mine: false });
  expect(nodes.mine.hasPointerCapture(5)).toBe(false);
  pointer('mine', 'pointermove', 5, 80, 230);
  pointer('mine', 'pointerup', 5);
  expect(look).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledTimes(2);
});

test('a mouse or a touch that started while paused cannot take over after resuming', () => {
  pointer('stick', 'pointerdown', 1, 70, 160, { pointerType: 'mouse' });
  active = false;
  pointer('canvas', 'pointerdown', 2);
  pointer('mine', 'pointerdown', 3);
  active = true;
  pointer('canvas', 'pointermove', 2, 32, 220);
  expect(look).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  expect(touch.state).toEqual({});
});

test('a primary tap waits for click, a secondary touch acts even without a click', () => {
  const action = jest.fn();
  onPress(nodes.canvas, action);
  pointer('canvas', 'pointerdown', 1, 70, 200, { isPrimary: true });
  expect(action).not.toHaveBeenCalled();
  nodes.canvas.click();
  expect(action).toHaveBeenCalledTimes(1);
  pointer('canvas', 'pointerdown', 2);
  expect(action).toHaveBeenCalledTimes(2);
});
