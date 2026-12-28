import { world } from './world.js';
import { knownPeople, notes } from './notebook.js';
import { sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const { cast, places, sites, scenes, objective, endings } = AdventureStory;
const portraits = new Set(['aren', 'bram', 'cael', 'mira', 'edric', 'mara', 'lucen', 'elara']);
const { storageKey, encode, restore, commit, fresh } = Journey;
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
};
function button(label, click, className) {
  const node = el('button', label, className);
  node.onclick = click;
  return node;
}
function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + id);
  svg.append(use);
  return svg;
}
let toastTimer;
function toast(text) {
  clearTimeout(toastTimer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => ($('toast').hidden = true), 2800);
}
const panel = $('panel'),
  content = $('content'),
  canvas = $('world');
const audio = sound();
let state = fresh(),
  muted = false,
  reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
let view,
  dirty = false,
  storage = true,
  session = null,
  point = null,
  selection = 0,
  pins = [],
  nearby,
  panelPage = '';
const exploring = () => !session && !panel.open && !state.facts.ending;
try {
  state = restore(localStorage.getItem(storageKey));
  muted = localStorage.getItem(storageKey + '.mute') === '1';
  reduced =
    localStorage.getItem(storageKey + '.motion') === null
      ? reduced
      : localStorage.getItem(storageKey + '.motion') === '1';
} catch {
  storage = false;
}
function save() {
  dirty = false;
  if (!storage) return;
  try {
    localStorage.setItem(storageKey, encode(state));
    localStorage.setItem(storageKey + '.mute', Number(muted));
    localStorage.setItem(storageKey + '.motion', Number(reduced));
  } catch {
    storage = false;
    toast('Storage unavailable. Progress lasts for this tab.');
  }
}
function soundIcon() {
  $('audio').replaceChildren(icon(muted ? 'silent' : 'sound'));
  $('audio').title = muted ? 'Turn sound on' : 'Mute';
  $('audio').setAttribute('aria-pressed', String(!muted));
}
function toggleMute() {
  muted = !muted;
  audio.mute(muted);
  soundIcon();
  save();
}
function go(p) {
  if (!exploring()) return;
  if (p.locked) return toast(p.locked);
  if (p.done) return showPanel('journal');
  if (!view.goto(p.x, p.z, p)) toast('No clear path from here.');
}
function sync(force = false) {
  const f = state.facts;
  view.load(state, force);
  view.reduce(reduced);
  $('hud').hidden = !!f.ending;
  $('finale').hidden = !f.ending;
  $('location').textContent = places[f.zone][0];
  $('objective').textContent = objective(f);
  $('crest').replaceChildren(icon(f.zone === 'wood' ? 'mushroom' : 'mark'));
  $('markers').replaceChildren();
  nearby = null;
  $('interact').hidden = true;
  pins = sites(f)
    .filter((p) => !p.done)
    .map((p) => {
      const node = button('', () => go(p), 'pin' + (p.locked ? ' locked' : p.optional ? ' optional' : ''));
      const label = el('span', p.label);
      node.append(label, icon(p.locked ? 'lock' : cast[p.kind] ? 'talk' : 'mark'));
      node.title = p.locked || p.label;
      node.setAttribute('aria-label', p.label);
      $('markers').append(node);
      return { node, p, label };
    });
  if (f.ending) {
    const [title, image, text] = endings[f.ending];
    $('finale').style.backgroundImage = 'url("assets/ending-' + image + '.webp")';
    $('ending').textContent = title;
    $('outcome').textContent = text;
    $('letter').textContent = AdventureStory.epilogue(f);
    audio.speak('narrator_ending_' + f.ending);
  }
}
function begin(p) {
  if (!exploring() || !p || p.done) return;
  if (p.locked) return toast(p.locked);
  point = p;
  session = Dialogue.open(scenes[p.id], state.facts, 'aren');
  $('hud').hidden = true;
  $('conversation').hidden = false;
  $('toast').hidden = true;
  renderLine();
}
function select(index) {
  const buttons = [...$('options').children];
  if (!buttons.length) return;
  selection = (index + buttons.length) % buttons.length;
  buttons.forEach((node, i) => node.classList.toggle('selected', selection === i && buttons.length > 1));
  buttons[selection].scrollIntoView({ block: 'nearest' });
}
function renderLine() {
  const line = session.read();
  view.dialogue(point, line);
  $('speaker').textContent = line.speaker === 'field' ? point.label : cast[line.speaker];
  const hasPortrait = portraits.has(line.speaker);
  $('portrait').hidden = !hasPortrait;
  if (hasPortrait) $('portrait').src = 'assets/' + line.speaker + '.webp';
  $('line').textContent = line.text;
  audio.speak(line.voice);
  $('replay').hidden = muted || !line.voice;
  $('replay').onclick = () => audio.speak(line.voice);
  $('options').replaceChildren();
  if (line.options.length) {
    line.options.forEach((opt, i) => {
      const label = opt.label + (opt.locked ? ' · ' + opt.locked : '');
      const node = button('', () => advance(i));
      node.append(el('kbd', i + 1), el('span', label));
      node.disabled = !!opt.locked;
      $('options').append(node);
    });
    select(line.options.findIndex((o) => !o.locked));
  } else {
    selection = 0;
    $('options').append(button('Continue  ›', () => advance(), 'advance'));
  }
  document.querySelector('.words').scrollTop = 0;
  document.querySelector('.speech').scrollTop = 0;
}
function leave() {
  audio.stop();
  session = null;
  point = null;
  view.dialogue(null);
  $('conversation').hidden = true;
  $('hud').hidden = false;
}
function advance(index = selection) {
  if (!session || panel.open) return;
  const options = session.read().options;
  const opt = options[index];
  if (options.length && (!opt || opt.locked)) return;
  if (session.advance(opt?.id)) return renderLine();
  const oldZone = state.facts.zone;
  const event = [point.id, ...session.result().selections];
  state = commit(state, event);
  leave();
  save();
  sync();
  if (oldZone !== state.facts.zone) toast(places[state.facts.zone].slice(0, 2).join(' · '));
}
function transcript(lines) {
  const box = el('div');
  for (const line of lines) {
    const p = el('p');
    p.append(el('b', cast[line.speaker] + '  '), document.createTextNode(line.text));
    box.append(p);
  }
  return box;
}
function journal(section) {
  const tabs = el('div', undefined, 'actions tabs');
  for (const [key, label] of [
    ['notes', 'Discoveries'],
    ['people', 'People'],
    ['lines', 'Transcript'],
  ]) {
    const tab = button(label, () => {
      content.replaceChildren();
      journal(key);
      panel.scrollTop = 0;
    });
    tab.setAttribute('aria-pressed', String(key === section));
    tabs.append(tab);
  }
  content.append(tabs);
  if (section === 'lines') return history();
  if (section === 'people') {
    for (const { id, description } of knownPeople(state)) {
      const row = el('article', undefined, 'profile');
      if (portraits.has(id)) {
        const image = el('img');
        image.alt = '';
        image.src = 'assets/' + id + '.webp';
        row.append(image);
      }
      const words = el('div');
      words.append(el('h3', cast[id]), el('p', description));
      row.append(words);
      content.append(row);
    }
    return;
  }
  content.append(el('small', places[state.facts.zone][0]), el('h3', objective(state.facts)));
  for (const [title, text] of notes(state.facts)) {
    const p = el('p');
    p.append(el('b', title + '  '), document.createTextNode(text));
    content.append(p);
  }
}
function history() {
  if (!state.history.length && !session) content.append(el('p', 'Conversations and discoveries will appear here.'));
  if (session) content.append(el('h3', point.label), transcript([...session.history(), session.read()]));
  for (const entry of state.history.slice().reverse()) {
    const details = el('details');
    details.append(el('summary', places[entry.zone][0] + ' · ' + entry.label), transcript(entry.lines));
    content.append(details);
  }
}
function chart() {
  const f = state.facts;
  const columns = el('div', undefined, 'columns'),
    left = el('div'),
    right = el('div');
  const map = el('canvas', undefined, 'chart');
  map.width = map.height = 600;
  const ctx = map.getContext('2d');
  const field = view.field();
  const at = (x) => 300 + x * 11;
  ctx.fillStyle = '#222e2b';
  ctx.beginPath();
  ctx.arc(300, 300, 275, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#967d50';
  ctx.lineWidth = 21;
  ctx.beginPath();
  for (let z = -25; z <= 25; z++) ctx.lineTo(at(AdventureField.pathX(f.zone, z)), at(z));
  ctx.stroke();
  for (const b of field.barriers) {
    ctx.fillStyle = b.h === 0 ? (f.zone === 'cinder' ? '#b13c16' : '#216879') : '#101719';
    ctx.fillRect(at(b.x - b.w), at(b.z - b.d), b.w * 22, b.d * 22);
  }
  ctx.restore();
  function dot(x, z, fill, label) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(at(x), at(z), 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = 'bold 21px system-ui';
    ctx.fillStyle = '#111418';
    ctx.fillText(label, at(x), at(z) + 7);
  }
  const list = sites(f);
  list.forEach((p, i) => {
    dot(p.x, p.z, p.done ? '#17c696' : p.locked ? '#9aa3b2' : p.optional ? '#19e3e3' : '#ffc247', i + 1);
    const item = button(
      i + 1 + ' · ' + p.label,
      () => {
        close();
        go(p);
      },
      'row'
    );
    item.disabled = !!(p.done || p.locked);
    item.append(el('span', p.done ? '✓' : p.locked || (p.optional ? 'Clue' : 'Go')));
    right.append(item);
  });
  const [x, z, a] = state.position;
  ctx.translate(at(x), at(z));
  ctx.rotate(a);
  ctx.beginPath();
  ctx.moveTo(0, -17);
  ctx.lineTo(11, 13);
  ctx.lineTo(0, 7);
  ctx.lineTo(-11, 13);
  ctx.closePath();
  ctx.fillStyle = 'white';
  ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 2;
  ctx.stroke();
  left.append(map, el('p', 'North is up. Choose a destination to run there. Move manually to take over.'));
  right.prepend(el('small', objective(f)));
  columns.append(left, right);
  content.append(columns);
}
function atlas() {
  const zones = [...new Set([...state.history.map((h) => h.zone), state.facts.zone])];
  // Paint the route immediately over the CSS backdrop, including offline or
  // failed image loads. Use one scale so markers and type stay proportional.
  const map = el('canvas', undefined, 'chart atlas');
  map.width = 1536;
  map.height = 1024;
  map.setAttribute('aria-label', 'The Hand. Current location is ' + places[state.facts.zone][0]);
  const ctx = map.getContext('2d');
  ctx.scale(map.height / 100, map.height / 100);
  ctx.lineWidth = 0.65;
  ctx.strokeStyle = '#ffc247';
  ctx.beginPath();
  for (const key of zones) if (key !== 'veyra') ctx.lineTo(places[key][2] * 1.5, places[key][3]);
  ctx.stroke();
  ctx.font = 'bold 3.6px Georgia';
  ctx.strokeStyle = '#111418';
  ctx.lineJoin = 'round';
  for (const [key, [label, , x, y]] of Object.entries(places)) {
    if (key === 'veyra') continue;
    ctx.fillStyle = key === state.facts.zone ? '#ff6a1f' : zones.includes(key) ? '#ffc247' : '#f7efde';
    ctx.beginPath();
    ctx.arc(x * 1.5, y, 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    const right = x > 55 || key === 'city';
    const anchor = x * 1.5 + (right ? -2.2 : 2.2);
    ctx.textAlign = right ? 'right' : 'left';
    ctx.strokeText(label, anchor, y + 1.1);
    ctx.fillText(label, anchor, y + 1.1);
  }
  content.append(map, el('p', zones.map((z) => places[z][0]).join('  →  ')));
}
function close() {
  panel.close();
  panelPage = '';
}
function rewind(index) {
  state = state.events.slice(0, index).reduce(commit, fresh());
  audio.stop();
  close();
  sync(true);
  save();
}
function showPanel(page) {
  view.stop();
  audio.stop();
  panelPage = page;
  panel.classList.toggle('wide', page === 'map');
  content.replaceChildren();
  $('heading').textContent = {
    pause: 'The Great Adventure II',
    map: places[state.facts.zone][0],
    journal: 'Field journal',
    atlas: 'The Hand',
    restart: 'Start a new journey?',
    rewind: 'Revisit a choice',
  }[page];
  if (page === 'map') {
    chart();
    content.append(button('World map', () => showPanel('atlas')));
  }
  if (page === 'atlas') {
    atlas();
    content.append(button('Local map', () => showPanel('map')));
  }
  if (page === 'journal') journal(session ? 'lines' : 'notes');
  if (page === 'pause') {
    content.append(
      el('small', 'Across the Hand · ' + places[state.facts.zone][1]),
      el('h3', objective(state.facts)),
      el(
        'p',
        (state.facts.zone === 'wood'
          ? 'You’re Aren Vale, nineteen, out gathering mushrooms for a family supper. '
          : '') +
          'Follow gold markers to advance. Blue markers reveal optional clues. M opens the map. J opens your journal.'
      ),
      el(
        'p',
        'Move with WASD or arrows. Hold Shift to run. Drag to look, scroll to zoom, or turn with Q and R. Click or tap the ground or a marker to walk there. E interacts. Select replies by number or with arrows and Enter. Escape leaves a conversation without saving it.'
      ),
      el(
        'p',
        storage
          ? 'Progress saves in this browser after each encounter. Unfinished conversations restart.'
          : 'Storage unavailable. Progress lasts for this tab.'
      ),
      button('Resume', close, 'primary row'),
      button(
        muted ? 'Enable sound' : 'Mute sound',
        () => {
          toggleMute();
          showPanel('pause');
        },
        'row'
      ),
      button(
        reduced ? 'Enable cinematic camera' : 'Reduce camera motion',
        () => {
          reduced = !reduced;
          view.reduce(reduced);
          save();
          showPanel('pause');
        },
        'row'
      ),
      button('Revisit a choice', () => showPanel('rewind'), 'row'),
      button('New journey', () => showPanel('restart'), 'row')
    );
  }
  if (page === 'restart') {
    content.append(
      el('p', 'This replaces your current journey and journal in this browser.'),
      button('Start over', () => rewind(0), 'primary'),
      button('Cancel', close)
    );
  }
  if (page === 'rewind') {
    content.append(
      el('p', 'Return to the start of the area just before the selected choice. Later progress will be replaced.')
    );
    for (let i = state.events.length - 1; i >= 0; i--) {
      if (state.events[i].length < 2) continue;
      const entry = state.history[i];
      content.append(button(places[entry.zone][0] + ' · ' + entry.label, () => rewind(i), 'row'));
    }
    if (!content.querySelector('button')) content.append(el('p', 'No choices made yet.'));
  }
  if (!panel.open) panel.showModal();
  panel.scrollTop = 0;
}
function controls() {
  for (const node of document.querySelectorAll('[data-panel]')) node.onclick = () => showPanel(node.dataset.panel);
  $('audio').onclick = toggleMute;
  $('history').onclick = () => showPanel('journal');
  $('leave').onclick = leave;
  $('rewind').onclick = () => showPanel('rewind');
  $('close').onclick = close;
  $('interact').onclick = () => begin(nearby);
  panel.oncancel = (e) => {
    e.preventDefault();
    close();
  };
  let drag = null;
  window.addEventListener('pointerdown', () => audio.enable());
  canvas.onpointerdown = (e) => {
    if (!exploring() || drag) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0 };
  };
  canvas.onpointermove = (e) => {
    if (!exploring() || drag?.id !== e.pointerId) return;
    const x = e.clientX - drag.x,
      y = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.distance += Math.hypot(x, y);
    if (drag.distance > 4) view.rotate(x, y);
  };
  canvas.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.distance <= 4 && exploring()) view.point(e.clientX, e.clientY);
    drag = null;
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.onwheel = (e) => {
    if (exploring()) view.zoom(e.deltaY);
  };
  const stick = $('stick');
  function moveStick(e) {
    if (!stick.hasPointerCapture(e.pointerId) || !exploring()) return;
    const rect = stick.getBoundingClientRect();
    const dx = e.clientX - rect.left - rect.width / 2,
      dy = e.clientY - rect.top - rect.height / 2;
    const scale = Math.max(34, Math.hypot(dx, dy));
    view.stick.x = dx / scale;
    view.stick.y = dy / scale;
    stick.firstElementChild.style.transform = 'translate(' + view.stick.x * 33 + 'px,' + view.stick.y * 33 + 'px)';
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId);
    moveStick(e);
  };
  stick.onpointermove = moveStick;
  stick.onlostpointercapture = () => {
    stick.firstElementChild.style.transform = '';
    view.stick.x = view.stick.y = 0;
  };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    audio.enable();
    const key = e.key.toLowerCase();
    if (panel.open) {
      if (e.repeat) return;
      if ((key === 'm' && ['map', 'atlas'].includes(panelPage)) || (key === 'j' && panelPage === 'journal')) close();
      return;
    }
    if (e.target instanceof HTMLButtonElement && ['enter', ' '].includes(key)) return;
    if (e.repeat) return;
    if (['enter', ' ', 'e'].includes(key)) {
      e.preventDefault();
      if (session) advance();
      else if (exploring()) begin(nearby);
    } else if (session) {
      const opts = session.read().options;
      if (key === 'escape') leave();
      else if (key === 'j') showPanel('journal');
      else if (opts.length && /^[1-9]$/.test(key)) advance(Number(key) - 1);
      else if (opts.length && key.startsWith('arrow')) {
        const delta = ['arrowup', 'arrowleft'].includes(key) ? -1 : 1;
        do {
          select(selection + delta);
        } while (opts[selection].locked);
      }
    } else if (!state.facts.ending) {
      if (key === 'escape') showPanel('pause');
      else if (key === 'm') showPanel('map');
      else if (key === 'j') showPanel('journal');
      else view.keys.add(key);
    }
  });
  window.addEventListener('keyup', (e) => view.keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => {
    view.stop();
    if (dirty) save();
  });
  window.addEventListener('pagehide', () => {
    if (dirty) save();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      audio.stop();
      audio.mute(true);
      view.stop();
    } else audio.mute(muted);
  });
}
const ticks = Array.from({ length: 48 }, (_, i) => {
  const node = i % 6 === 0 ? el('b', ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][i / 6]) : el('i');
  $('ticks').append(node);
  return node;
});
function hud() {
  const [, , yaw] = state.position;
  ticks.forEach((tick, i) => {
    const a = (i * Math.PI) / 24 - yaw;
    const offset = Math.atan2(Math.sin(a), Math.cos(a)) * 131;
    tick.style.left = 132 + offset + 'px';
  });
  const nearest = view.nearest();
  if (nearby?.id !== nearest?.id) {
    nearby = nearest;
    $('interact').hidden = !nearby;
    if (nearby) $('interact').replaceChildren(el('kbd', 'E'), el('span', nearby.locked || nearby.label));
  }
  const labels = [];
  let guide = null;
  for (const { p, node, label } of pins) {
    const { x, y, behind, dist, bearing } = view.project(p);
    if (!p.optional && !p.locked && (!guide || guide.dist > dist)) guide = { p, bearing, dist };
    node.hidden = behind || x < 2 || x > 98 || y < 13 || y > 92 || dist > 34 || nearby?.id === p.id;
    if (node.hidden) continue;
    node.style.left = x + '%';
    node.style.top = y + '%';
    const show =
      dist < 14 &&
      !labels.some(([a, b]) => Math.abs(a - x) * innerWidth < 13000 && Math.abs(b - y) * innerHeight < 5500);
    label.hidden = !show;
    if (show) labels.push([x, y]);
  }
  const compass = $('bearing');
  compass.hidden = !guide || !!nearest || Math.abs(guide.bearing) < 0.64;
  if (!compass.hidden) {
    const left = guide.bearing < 0;
    compass.classList.toggle('left', left);
    const name = guide.p.label;
    const label = (left ? '‹  ' : '') + name + (left ? '' : '  ›');
    if (compass.textContent !== label) {
      compass.textContent = label;
      const destination = guide.p;
      compass.onclick = () => go(destination);
    }
  }
}
let last = 0,
  lastSave = 0;
function draw(now) {
  const dt = Math.min((now - last) / 1000, 0.22);
  last = now;
  const play = exploring();
  if (!panel.open && !state.facts.ending) {
    const arrived = view.frame(dt, false);
    if (play) {
      const [x, z, a] = view.position();
      if (x !== state.position[0] || z !== state.position[1]) audio.step();
      if (x !== state.position[0] || z !== state.position[1] || a !== state.position[2]) {
        state.position = [x, z, a];
        dirty = true;
      }
      hud();
      if (arrived) begin(arrived);
    }
  }
  if (dirty && now - lastSave > 1600) {
    save();
    lastSave = now;
  }
  requestAnimationFrame(draw);
}
try {
  view = await world(canvas);
  if (muted) audio.mute(true);
  soundIcon();
  sync(true);
  controls();
  view.frame(0.01, false);
  $('loading').hidden = true;
  if (!storage) toast('Storage unavailable. Progress lasts for this tab.');
  requestAnimationFrame(draw);
} catch (error) {
  $('status').textContent = 'Could not load the 3D world. Check WebGL 2 and reload.';
  console.error(error);
}
