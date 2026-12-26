import './field.js';
import { el, text } from './menu.js';

const { chart, origins, worldPoint, landmarks, clamp } = globalThis.BellwardField;

// The atlas image is fetched only on request. Pan and zoom are local.
// The marker is projected from the same confirmed position as the field map.
export function worldAtlas({ zones }) {
  const atlas = el('atlas'),
    view = el('atlas-view'),
    sheet = el('atlas-sheet'),
    marker = el('atlas-marker');
  const pointers = new Map();
  let zoom = 1,
    u = 0.5,
    v = 0.5,
    here = [0, 0],
    yaw = 0;
  const maximum = 12;
  const fraction = ([x, z]) => [(x - chart.left) / chart.width, (z - chart.top) / chart.height];
  function mark() {
    const [a, b] = fraction(here);
    marker.style.left = 100 * (0.5 + zoom * (a - u)) + '%';
    marker.style.top = 100 * (0.5 + zoom * (b - v)) + '%';
    marker.style.transform = 'translate(-50%, -50%) rotate(' + yaw + 'rad)';
  }
  function draw() {
    const edge = 0.5 / zoom;
    u = clamp(u, edge, 1 - edge);
    v = clamp(v, edge, 1 - edge);
    sheet.style.width = 100 * zoom + '%';
    sheet.style.left = 100 * (0.5 - u * zoom) + '%';
    sheet.style.top = 100 * (0.5 - v * zoom) + '%';
    el('atlas-out').disabled = zoom <= 1;
    el('atlas-in').disabled = zoom >= maximum;
    mark();
  }
  function locate(me, heading) {
    const indoor = zones[me.zone].private;
    here = indoor ? origins[me.home || 'city'] : worldPoint(me.zone, me.x, me.z);
    yaw = indoor ? 0 : heading;
    if (atlas.hidden) return;
    const [gx, gz] = landmarks.gate;
    const distance = Math.round(Math.hypot(here[0] - gx, here[1] - gz));
    text(
      'atlas-locator',
      (indoor ? zones[me.home || 'city'].name + ' · At the inn' : zones[me.zone].name) +
        ' · ' +
        distance +
        ' m to Rookfast gate'
    );
    mark();
  }
  function show(on) {
    el('map').hidden = el('local-key').hidden = on;
    atlas.hidden = !on;
    pointers.clear();
  }
  function fit(n, point) {
    zoom = n;
    [u, v] = point ? fraction(point) : [0.5, 0.5];
    draw();
  }
  function adjust(factor, x = 0.5, y = 0.5) {
    const old = zoom;
    zoom = clamp(factor * zoom, 1, maximum);
    u += (x - 0.5) * (1 / old - 1 / zoom);
    v += (y - 0.5) * (1 / old - 1 / zoom);
    draw();
  }
  el('world-chart').onclick = () => {
    if (!sheet.src) sheet.src = 'assets/sea-of-hours.svg';
    show(true);
    fit(1);
    view.focus({ preventScroll: true });
  };
  el('local-chart').onclick = () => {
    show(false);
    el('world-chart').focus({ preventScroll: true });
  };
  sheet.onerror = () => {
    text('atlas-key', 'The world chart could not load. Return to the field map and try again.');
    sheet.removeAttribute('src');
  };
  const guide = el('atlas-key').textContent;
  sheet.onload = () => text('atlas-key', guide);
  el('atlas-fit').onclick = () => fit(1);
  el('atlas-road').onclick = () => fit(2.88, [-35, (landmarks.gate[1] - 25) / 2]);
  el('atlas-here').onclick = () => fit(6.5, here);
  el('atlas-in').onclick = () => adjust(1.5);
  el('atlas-out').onclick = () => adjust(1 / 1.5);
  const moves = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  view.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === '+' || e.key === '=') adjust(1.5);
    else if (e.key === '-') adjust(1 / 1.5);
    else if (Object.hasOwn(moves, e.key)) {
      const [dx, dz] = moves[e.key];
      u += (dx * 0.18) / zoom;
      v += (dz * 0.18) / zoom;
      draw();
    } else return;
    e.preventDefault();
  };
  view.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const r = view.getBoundingClientRect();
      adjust(e.deltaY > 0 ? 1 / 1.24 : 1.24, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    },
    { passive: false }
  );
  view.onpointerdown = (e) => {
    if (e.button !== 0 || pointers.size === 2) return;
    view.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  };
  view.onlostpointercapture = (e) => pointers.delete(e.pointerId);
  view.onpointermove = (e) => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    const r = view.getBoundingClientRect();
    if (pointers.size === 1) {
      u += (old.clientX - e.clientX) / (r.width * zoom);
      v += (old.clientY - e.clientY) / (r.height * zoom);
      draw();
    } else {
      const other = Array.from(pointers.values()).find((p) => p.pointerId !== e.pointerId);
      const gap = (p) => Math.max(4, Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY));
      // Pin the point under the old midpoint to the new midpoint. Each
      // pointer event moves one of the two ends by the reported delta.
      u += (old.clientX - e.clientX) / (2 * r.width * zoom);
      v += (old.clientY - e.clientY) / (2 * r.height * zoom);
      adjust(
        gap(e) / gap(old),
        ((other.clientX + e.clientX) / 2 - r.left) / r.width,
        ((other.clientY + e.clientY) / 2 - r.top) / r.height
      );
    }
    pointers.set(e.pointerId, e);
  };
  return { locate, close: () => show(false) };
}
