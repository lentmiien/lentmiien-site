const viewport = $('#viewport');
const world = $('#world');
const player = $('#player');
const markers = $('#markers');
const line = $('#track polyline');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let landscape, position, camera, scale, offset, destination, animation, selected;
let points = [];

function place(node, [x, y]) {
  node.style.left = x + 'px';
  node.style.top = y + 'px';
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lookAt(center) {
  const { clientWidth: w, clientHeight: h } = viewport;
  scale = Math.max(w / 675, h / (w < h ? 470 : 404), Math.min(2.06, w / 265), 1.35);
  offset = [
    clamp(w / 2 - center[0] * scale, w - 768 * scale, 0),
    clamp(h / 2 - center[1] * scale, h - 512 * scale, 0)
  ];
  camera = [(w / 2 - offset[0]) / scale, (h / 2 - offset[1]) / scale];
  world.style.transform = 'translate(' + offset[0] + 'px,' + offset[1] + 'px) scale(' + scale + ')';
  world.style.setProperty('--unit', clamp(scale, 1.65, 2.75) / scale + 'px');
}

function pointOnMap(event) {
  return [(event.clientX - offset[0]) / scale, (event.clientY - offset[1]) / scale];
}

const held = new Set();
let steering = false;
function steer() {
  if (panel.open) return;
  if (steering) {
    stopWalk();
    mission();
  }
  const direction = [held.has('d') - held.has('a'), held.has('s') - held.has('w')];
  const target = nextJunction(landscape.trails, position, direction);
  if (target) {
    walk(target, steer);
    steering = true;
  }
}
window.addEventListener('keyup', event => {
  if (held.delete(event.key.toLowerCase()) && steering) steer();
});
window.addEventListener('blur', () => {
  held.clear();
  if (steering) steer();
});

function stopWalk() {
  steering = false;
  cancelAnimationFrame(animation);
  destination = null;
  player.classList.remove('walking');
  player.firstChild.src = 'art/front.webp';
  line.removeAttribute('points');
}

function walk(target, onArrival, label = 'Walking…') {
  stopWalk();
  if (panel.open) dismiss();
  const path = route(landscape.trails, position, target);
  destination = target;
  player.classList.add('walking');
  $('#mission').replaceChildren(icon('pin'), label);
  let last;
  function frame(now) {
    let left = reduceMotion.matches ? Infinity : Math.min(0.08, (now - (last ?? now)) / 1000) * 129;
    last = now;
    while (path.length) {
      const next = path[0];
      const gap = distance(position, next);
      if (left < gap) {
        const dx = next[0] - position[0];
        const dy = next[1] - position[1];
        player.style.setProperty('--dir', dx < 0 ? -1 : 1);
        const facing = dy < -Math.abs(dx) * 0.55 ? 'back' : 'front';
        const src = 'art/' + facing + '.webp';
        if (player.firstChild.getAttribute('src') !== src) player.firstChild.src = src;
        position = [position[0] + left * dx / gap, position[1] + left * dy / gap];
        break;
      }
      left -= gap;
      position = path.shift();
    }
    place(player, position);
    lookAt(position);
    line.setAttribute('points', [position, ...path].join(' '));
    if (path.length) {
      animation = requestAnimationFrame(frame);
    } else {
      stopWalk();
      mission();
      onArrival?.();
    }
  }
  animation = requestAnimationFrame(frame);
}

function toLab() {
  walk(landscape.lab, lab, 'Walking to the lab…');
}

function digAt(dino) {
  const step = save.stages[dino.index];
  if (step >= 3) return toLab();
  selected = dino;
  walk(landscape.sites[dino.index % 5 + step * 5], () => fieldPuzzle(dino), 'Walking to the dig…');
}

function marker(point, label, kind, click) {
  const node = button('', click, null, 'marker ' + kind);
  node.setAttribute('aria-label', label);
  node.title = label;
  node.onfocus = () => {
    if (node.matches(':focus-visible') && !destination) lookAt(point);
  };
  place(node, point);
  markers.append(node);
  points.push({ point, node, label, click });
  return node;
}

function localDinosaurs() {
  return collection.filter(d => d.region === save.region);
}

function mission() {
  if (destination) return;
  const here = localDinosaurs();
  const ready = here.find(d => save.stages[d.index] === 3);
  const investigate = selected && selected.region === save.region && save.stages[selected.index] < 3
    ? selected : here.filter(d => save.stages[d.index] < 3).sort((a, b) => {
      const location = d => landscape.sites[d.index % 5 + save.stages[d.index] * 5];
      return save.stages[b.index] - save.stages[a.index] || distance(position, location(a)) - distance(position, location(b));
    })[0];
  let label, symbol, click;
  if (ready) {
    label = 'Bring fossils to the lab';
    symbol = 'lab';
    click = toLab;
  } else if (investigate) {
    const stage = save.stages[investigate.index];
    label = stage ? 'Find fossil ' + (stage + 1) + ' of 3' : 'Tap a sparkling fossil';
    symbol = 'compass';
    click = () => digAt(investigate);
  } else if (!save.badges[save.region]) {
    label = 'Earn your field badge';
    symbol = 'medal';
    click = toLab;
  } else {
    label = save.stages.every(n => n >= 4) ? 'See the ending' : 'Choose an expedition';
    symbol = 'map';
    click = save.stages.every(n => n >= 4) ? ending : atlas;
  }
  $('#mission').replaceChildren(icon(symbol), el('span', '', label), icon('next'));
  $('#mission').onclick = () => { if (!destination) click(); };
}

function refresh() {
  points = [];
  markers.replaceChildren();
  const here = localDinosaurs();
  const ready = here.some(d => save.stages[d.index] === 3);
  const base = marker(landscape.lab, 'Visit research lab', 'base', toLab);
  base.append(icon('lab'), 'Research Lab');
  base.classList.toggle('ready', ready);
  for (const d of here) {
    const stage = save.stages[d.index];
    if (stage >= 3) continue;
    const point = landscape.sites[d.index % 5 + stage * 5];
    const node = marker(point, 'Dig ' + (d.index % 5 + 1) + ' · Fossil ' + (stage + 1) + ' of 3', 'dig', () => digAt(d));
    node.append(picture('dig'), el('i'), el('i'));
    if (stage) node.append(el('b', '', 'Dig ' + (d.index % 5 + 1) + ' · ' + (stage + 1) + '/3'));
  }
  landscape.shells.forEach((point, index) => {
    if (save.shells[save.region] & (1 << index)) return;
    const node = marker(point, 'Collect hidden ammonite ' + (index + 1), 'shell', () => collectShell(index));
    node.append(picture('shell'));
  });
  const restored = here.filter(d => save.stages[d.index] >= 4).length;
  $('#maps span').replaceChildren(expeditions[save.region].name, el('small', '', restored + ' / 5 dinosaurs'));
  $('#bag b').textContent = save.stages.reduce((n, value) => n + (value < 4 ? value : 0), 0);
  $('#home').classList.toggle('ready', ready);
  mission();
}

function travel(index) {
  if (!available(save, index)) return;
  if (panel.open) dismiss();
  stopWalk();
  save.region = index;
  persist();
  selected = null;
  landscape = landscapes[index];
  $('#terrain').src = 'art/' + expeditions[index].map + '.webp';
  position = landscape.start;
  place(player, position);
  lookAt(position);
  refresh();
  if (temporary) toast('Storage unavailable. Progress lasts for this visit.');
}

let drag;
let suppressClick = false;
viewport.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary) return;
  suppressClick = false;
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY, center: camera, moved: false };
});
viewport.addEventListener('pointermove', event => {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 8) return;
  if (!drag.moved) {
    viewport.setPointerCapture(event.pointerId);
    stopWalk();
    mission();
    drag.moved = true;
    suppressClick = true;
  }
  lookAt([drag.center[0] - dx / scale, drag.center[1] - dy / scale]);
});
for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, event => { if (event.pointerId === drag?.id) drag = null; });
}
viewport.addEventListener('click', event => {
  if (suppressClick && event.detail) {
    event.stopPropagation();
    suppressClick = false;
  } else if (!event.target.closest('button')) {
    const target = pointOnMap(event);
    if (distance(target, landscape.lab) < 76 && target[1] < landscape.lab[1]) toLab();
    else walk(target);
  }
}, true);

// Keyboard users can cycle through sites without trying to steer around scenery.
window.addEventListener('keydown', event => {
  if (panel.open || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (key === 'e' && !event.repeat) {
    const closest = points.slice().sort((a, b) => distance(position, a.point) - distance(position, b.point))[0];
    if (distance(position, closest.point) < 48) closest.click();
    else toast('Move closer to a dig or the lab.');
    return;
  }
  if (['w', 'a', 's', 'd'].includes(key)) {
    event.preventDefault();
    if (!event.repeat) {
      held.add(key);
      steer();
    }
    return;
  }
  const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
  if (!step) return;
  event.preventDefault();
  stopWalk();
  mission();
  const index = points.findIndex(p => p.node === document.activeElement);
  const next = points[(Math.max(index, 0) + step + points.length) % points.length];
  next.node.focus({ preventScroll: true });
  lookAt(next.point);
});
window.addEventListener('resize', () => lookAt(camera || position));
for (let i = 0; i < 22; i++) {
  const mote = el('i');
  mote.style.left = Math.random() * 100 + '%';
  mote.style.top = Math.random() * 100 + '%';
  mote.style.animationDelay = -Math.random() * 9 + 's';
  $('#motes').append(mote);
}
