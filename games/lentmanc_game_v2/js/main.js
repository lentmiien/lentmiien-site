import { world } from './world.js';
import { knownPeople, notes } from './notebook.js';
import { sound } from './audio.js';

const $ = (id) => document.getElementById(id);
const { cast, places, sites, scenes, endings, crystals } = AdventureStory;
const { chapterCount, guide, reaction, recap, route } = AdventureChapters;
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
const measure = el('canvas').getContext('2d');
measure.font = '15px Georgia, serif';
const audio = sound();
let state = fresh(),
  muted = false,
  reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
let view,
  story,
  cueTime = 0,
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
function updateStory(completed) {
  const f = state.facts;
  story = guide(f);
  $('location').textContent = story.place;
  $('chapter').textContent = story.label;
  $('chapterTitle').textContent = story.title;
  $('objective').textContent = story.objective;
  $('progress').replaceChildren(
    ...Array.from({ length: chapterCount }, (_, i) =>
      el('i', undefined, i + 1 < story.number ? 'passed' : i + 1 === story.number ? 'current' : '')
    )
  );
  $('crest').replaceChildren(icon(f.zone === 'wood' ? 'mushroom' : 'mark'));
  if (f.ending) return;
  const aside = reaction(completed?.id, f);
  const discovery = !!completed?.optional;
  const speaker = aside ? 'aren' : story.speaker;
  const text = aside || story.reason;
  $('cuePortrait').src = 'assets/' + speaker + '.webp';
  $('cueName').textContent = cast[speaker] + (discovery ? ' · Discovery' : '');
  $('storyCue').classList.toggle('discovery', discovery);
  $('cueText').textContent = text;
  $('storyCue').hidden = false;
  cueTime = 5 + text.length / 14;
}
function sync(force = false, completed) {
  const f = state.facts;
  view.load(state, force);
  view.reduce(reduced);
  $('hud').hidden = !!f.ending;
  $('finale').hidden = !f.ending;
  updateStory(completed);
  $('markers').replaceChildren();
  nearby = null;
  $('interact').hidden = true;
  pins = sites(f)
    .filter((p) => !p.done)
    .map((p) => {
      const node = button('', () => go(p), 'pin' + (p.locked ? ' locked' : p.optional ? ' optional' : ''));
      const name = (p.optional ? 'Optional · ' : '') + p.label;
      const label = el('span', name);
      node.append(label, icon(p.locked ? 'lock' : p.optional ? 'feather' : cast[p.kind] ? 'talk' : 'mark'));
      node.title = p.locked || name;
      node.setAttribute('aria-label', name);
      $('markers').append(node);
      return { node, p, label, half: Math.ceil(measure.measureText(name).width / 2) + 13 };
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
  $('notice').hidden = !line.notice;
  $('notice').textContent = line.notice || '';
  const extra = $('asideAction');
  extra.hidden = true;
  extra.replaceChildren();
  audio.speak(line.voice);
  $('replay').hidden = muted || !line.voice;
  $('replay').onclick = () => audio.speak(line.voice);
  $('options').replaceChildren();
  if (line.options.length) {
    line.options.forEach((opt, i) => {
      const label = opt.label + (opt.locked ? ' · ' + opt.locked : '');
      const node = button('', () => advance(i));
      node.append(el('kbd', i + 1), el('span', label));
      const source = opt.source && state.history.find((entry) => entry.id === opt.source)?.label;
      if (source && !opt.locked) {
        const link = el('span', undefined, 'unlock');
        link.append(icon('feather'), el('span', source));
        link.title = 'Unlocked by ' + source;
        node.setAttribute('aria-label', label + ' ' + link.title);
        node.append(link);
      }
      node.disabled = !!opt.locked;
      $('options').append(node);
    });
    select(line.options.findIndex((o) => !o.locked));
  } else {
    selection = 0;
    $('options').append(button((line.continueLabel || 'Continue') + '  ›', () => advance(), 'advance'));
  }
  const blocked = line.options.find((o) => o.locked && o.source);
  const clue = blocked && story.optional.find((p) => p.id === blocked.source);
  if (clue) {
    extra.hidden = false;
    extra.append(
      button(
        'Step away and ' + blocked.locked[0].toLowerCase() + blocked.locked.slice(1),
        () => {
          leave();
          go(clue);
        },
        'detour'
      )
    );
  } else if (line.continueLabel) {
    extra.hidden = false;
    const count = story.optional.length;
    const hint = count ? ' · ' + count + ' optional ' + (count === 1 ? 'stop' : 'stops') + ' left' : '';
    extra.append(button('Cancel and explore' + hint, leave, count ? 'detour' : ''));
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
  const completed = point;
  state = commit(state, [completed.id, ...session.result().selections]);
  leave();
  save();
  sync(false, completed);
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
    ['story', 'Story'],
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
  if (section === 'story') return storyPage();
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
  content.append(el('small', story.place), el('h3', story.objective));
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
function travelTo(p) {
  close();
  go(p);
}
function storyPage() {
  const f = state.facts;
  const now = el('article', undefined, 'now');
  now.append(el('small', story.label + ' · ' + story.place));
  if (f.ending) {
    now.append(el('h3', story.objective), el('p', endings[f.ending][2]));
  } else {
    const thought = el('p');
    if (story.speaker !== 'aren') thought.append(el('small', cast[story.speaker]));
    thought.append(document.createTextNode(story.reason));
    now.append(el('h3', story.title), thought);
    const next = story.main[0];
    const action = button(
      '',
      () => {
        if (story.main.length > 1) showPanel('map');
        else travelTo(next);
      },
      'follow-story'
    );
    action.append(
      icon('mark'),
      el('span', story.objective),
      el('strong', story.main.length > 1 ? 'Map' : 'Walk here')
    );
    action.disabled = !!session;
    now.append(action);
    if (story.optional.length) {
      now.append(el('small', 'Optional nearby', 'detour'));
      for (const p of story.optional) {
        const option = button('', () => travelTo(p), 'side-trip');
        const desc = el('span');
        desc.append(el('strong', p.label), el('span', p.hint));
        option.append(icon('feather'), desc);
        option.disabled = !!session;
        now.append(option);
      }
    }
  }
  content.append(now);
  if (f.cael) {
    const gate = el('aside', undefined, 'gate');
    const row = el('div');
    const count = crystals(f);
    const lamps = el('span', undefined, 'lights');
    lamps.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 7; i++) lamps.append(el('i', undefined, i < count ? 'lit' : ''));
    row.append(el('small', count + ' of 7 circles lit'), lamps);
    const explanation =
      f.ending === 'severed'
        ? 'All seven stones shattered. The gate can never open again.'
        : count === 7
          ? 'The gate is open. Both worlds now share the cost across all seven circles.'
          : f.thirst || f.truth || f.vault
            ? 'Each restored stone wakes a warden. Too few stones drain the wells. All seven share the cost and open the gate to Veyra.'
            : 'Edric needs all seven stones to reopen the gate to Veyra. Every time he puts one back in its circle, a warden wakes.';
    gate.append(row, el('p', explanation));
    content.append(gate);
  }
  content.append(el('h3', 'The story so far'));
  for (const entry of recap(f)) {
    const page = el('article', undefined, 'page');
    page.append(el('small', entry.label + ' · ' + entry.place), el('p', entry.text));
    content.append(page);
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
    const item = button(i + 1 + ' · ' + p.label, () => travelTo(p), 'row');
    item.disabled = !!(p.done || p.locked);
    if (!item.disabled) item.classList.add(p.optional ? 'side-trip' : 'main-trip');
    item.append(el('span', p.done ? '✓' : p.locked || (p.optional ? 'Optional' : 'Story')));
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
  right.prepend(el('small', story.label + ' · ' + story.title), el('h3', story.objective));
  columns.append(left, right);
  content.append(columns);
}
function atlas() {
  const zones = route(state.facts);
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
  if (page === 'journal') journal(session ? 'lines' : 'story');
  if (page === 'pause') {
    content.append(
      el('small', story.label + ' · ' + story.title),
      el('h3', story.objective),
      el('p', story.reason),
      el(
        'p',
        'Gold markers advance the story. Blue feathers mark optional discoveries. Explore at your own pace. M opens the map. J opens the story so far.'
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
      const entry = state.history[i];
      if (!entry.reply) continue;
      const item = button('', () => rewind(i), 'row decision');
      item.append(el('strong', places[entry.zone][0] + ' · ' + entry.label), el('span', entry.reply));
      content.append(item);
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
    } else if (key === 'j') showPanel('journal');
    else if (!state.facts.ending) {
      if (key === 'escape') showPanel('pause');
      else if (key === 'm') showPanel('map');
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
function hud(dt) {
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
    if (nearby)
      $('interact').replaceChildren(
        el('kbd', 'E'),
        el('span', nearby.locked || (nearby.optional ? 'Optional · ' : '') + nearby.label)
      );
  }
  if (!nearest && cueTime > 0) cueTime -= dt;
  $('storyCue').hidden = cueTime <= 0 || !!nearest;
  // Reserve space for pins first. A label may move below its own marker,
  // but should never cover another destination (especially a smaller clue).
  const visible = [];
  let destination = null;
  for (const { p, node, label, half } of pins) {
    const { x, y, behind, dist, bearing } = view.project(p);
    node.hidden = behind || x < 2 || x > 98 || y < 13 || y > 92 || (p.locked && dist > 18) || nearby?.id === p.id;
    if (!p.optional && !p.locked && (!destination || destination.dist > dist))
      destination = { p, node, bearing, dist };
    if (node.hidden) continue;
    node.style.left = x + '%';
    node.style.top = y + '%';
    visible.push({ p, node, label, half, dist, x: (x * innerWidth) / 100, y: (y * innerHeight) / 100 });
  }
  const priority = ({ p, dist }) => (p.locked ? 100 : p.optional ? 50 : 0) + dist;
  visible.sort((a, b) => priority(a) - priority(b));
  const occupied = [];
  const overlaps = (x, y, half) =>
    occupied.some((box) => Math.abs(box.x - x) < box.half + half && Math.abs(box.y - y) < 29);
  for (const { node, x, y } of visible) {
    if (overlaps(x, y, 16)) node.hidden = true;
    else occupied.push({ x, y, half: 16 });
  }
  for (const { node, label, half, dist, x, y, p } of visible) {
    if (node.hidden) continue;
    const center = Math.max(half + 4, Math.min(innerWidth - half - 4, x));
    const below = y < 125 || overlaps(center, y - 32, half);
    const top = y + (below ? 32 : -32);
    label.hidden = dist > (p.locked ? 9 : p.optional ? 15 : 25) || overlaps(center, top, half);
    label.classList.toggle('below', below);
    label.style.marginLeft = center - x + 'px';
    if (!label.hidden) occupied.push({ x: center, y: top, half });
  }
  const compass = $('bearing');
  compass.hidden = !destination || !!nearest || !destination.node.hidden;
  if (!compass.hidden) {
    const left = destination.bearing < 0;
    compass.classList.toggle('left', left);
    const name = destination.p.label;
    const label = (left ? '‹  ' : '') + name + (left ? '' : '  ›');
    if (compass.textContent !== label) {
      compass.textContent = label;
      const point = destination.p;
      compass.onclick = () => go(point);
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
      hud(dt);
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
  // Let the first WebGL frame reach the compositor before uncovering it.
  await new Promise((ready) => requestAnimationFrame(() => requestAnimationFrame(ready)));
  $('loading').hidden = true;
  if (!storage) toast('Storage unavailable. Progress lasts for this tab.');
  requestAnimationFrame(draw);
} catch (error) {
  $('status').textContent = 'Could not load the 3D world. Check WebGL 2 and reload.';
  console.error(error);
}
