// Direct previews from the checkout have no server to mount /css.
if (location.protocol === 'file:') {
  document.querySelector('link[rel=stylesheet]').href = '../../public/css/color-theme.css';
}

const $ = selector => document.querySelector(selector);
const panel = $('#panel');
const content = $('#body');
const actions = $('#actions');
const voice = $('#voice');

const icons = {
  bag: 'M8 5V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v1 M4 19v-8a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v8a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3 M8 22v-7a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v7 M10 9h4 M12 13v2',
  book: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15 M5 9h4 M15 9h4 M5 13h4 M15 13h4',
  map: 'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3z M9 3v15 M15 6v15',
  lab: 'M8 2h8 M10 2v8L3.5 19Q2 22 6 22h12q4 0 2.5-3L14 10V2 M7 15h10',
  help: 'M9 8a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.01 M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0',
  sound: 'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m0-6-6 6',
  close: 'M5 5l14 14 M19 5L5 19',
  next: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  play: 'M6 3l14 9-14 9z',
  pause: 'M8 5v14 M16 5v14',
  check: 'M3 12l6 6L21 5',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  hint: 'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 21h4',
  pin: 'M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0 M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  compass: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M16 8l-2.5 5.5L8 16l2.5-5.5z',
  medal: 'M12 15a6.5 6.5 0 1 1 .01 0 M8 14l-2 8 6-3 6 3-2-8 M12 6v5 M9.5 8.5h5',
  zoom: 'M9 3H3v6 M15 3h6v6 M9 21H3v-6 M15 21h6v-6',
  shell: 'M12 21C0 21 0 3 12 3s12 15 3 15c-8 0-9-10-2-10 4 0 4 6 0 5',
  star: 'M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'
};

function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('icon');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', icons[name]);
  svg.append(path);
  return svg;
}

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function button(text, click, symbol, className = '') {
  const node = el('button', className, text);
  if (symbol) node.prepend(icon(symbol));
  node.addEventListener('click', click);
  return node;
}

function picture(id, alt = '') {
  const img = el('img');
  img.alt = alt;
  img.src = 'art/' + id + '.webp';
  img.draggable = false;
  return img;
}

function tile(index) {
  const node = el('span', 'specimen');
  node.style.backgroundPosition = (index % 4) * 100 / 3 + '% ' + Math.floor(index / 4) * 100 / 3 + '%';
  return node;
}

document.querySelectorAll('[data-icon]').forEach(node => node.prepend(icon(node.dataset.icon)));
let toastTimer;
function toast(message) {
  clearTimeout(toastTimer);
  $('#toast').textContent = message;
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 3500);
}

let temporary = false;
let save;
try {
  save = readSave(localStorage.getItem(saveKey));
} catch {
  temporary = true;
  save = newGame();
}

function persist() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(save));
  } catch {
    temporary = true;
  }
}

function audioIcon() {
  $('#sound').replaceChildren(icon(save.muted ? 'mute' : 'sound'));
  $('#sound').setAttribute('aria-label', save.muted ? 'Enable narration' : 'Mute narration');
}

function stopVoice() {
  document.querySelector('.listen')?.remove();
  voice.onended = voice.onplay = voice.onpause = voice.ontimeupdate = voice.onerror = null;
  voice.pause();
}

function narration(scene, auto = true) {
  const bar = el('div', 'narration');
  const progress = el('progress');
  progress.setAttribute('aria-label', 'Narration');
  const control = button('Listen', () => {
    if (!voice.paused) return voice.pause();
    save.muted = false;
    audioIcon();
    persist();
    play();
  }, 'play');
  const status = el('span');
  const update = () => {
    const label = voice.ended ? 'Replay' : voice.paused ? 'Listen' : 'Pause';
    control.replaceChildren(icon(voice.paused ? 'play' : 'pause'), label);
    progress.value = voice.duration ? voice.currentTime / voice.duration : 0;
  };
  function play() {
    voice.play().catch(error => {
      if (error.name !== 'AbortError' && bar.isConnected) status.textContent = 'Tap Listen to retry.';
    });
  }
  voice.src = 'audio/' + scene.id + '.mp3';
  voice.onplay = () => { status.textContent = ''; update(); };
  voice.onpause = voice.ontimeupdate = update;
  voice.onerror = () => { status.textContent = 'Audio unavailable. Read below.'; };
  update();
  bar.append(control, progress, status);
  content.append(bar, el('p', 'story', scene.story));
  if (!save.muted && auto) play();
}

let cleanup;
function cleanPanel() {
  stopVoice();
  cleanup?.();
  cleanup = null;
}

function show(title, subtitle, style = '') {
  cleanPanel();
  panel.className = style;
  $('#title').textContent = title;
  $('#kicker').textContent = subtitle;
  actions.replaceChildren();
  content.replaceChildren();
  if (!panel.open) panel.showModal();
  $('#close').focus({ preventScroll: true });
  panel.scrollTop = 0;
  content.scrollTop = 0;
}

function dismiss() {
  cleanPanel();
  panel.close();
}

function action(text, click, symbol = 'next', primary = true) {
  const node = button(text, click, symbol, primary ? 'primary' : '');
  actions.append(node);
  return node;
}

$('#sound').onclick = () => {
  save.muted = !save.muted;
  audioIcon();
  persist();
  toast(save.muted ? 'Narration off' : 'Narration on');
};
audioIcon();
$('#close').onclick = dismiss;
panel.oncancel = cleanPanel;
document.addEventListener('visibilitychange', () => { if (document.hidden) voice.pause(); });

// Optional read-aloud for short instructions and field notes. Only fetch on tap.
function readAloud(...ids) {
  function reset() {
    control.replaceChildren(icon('sound'));
    control.setAttribute('aria-label', 'Read aloud');
  }
  function play(index) {
    voice.src = 'audio/' + ids[index] + '.mp3';
    voice.onended = () => index + 1 < ids.length ? play(index + 1) : reset();
    voice.onplay = () => {
      control.replaceChildren(icon('pause'));
      control.setAttribute('aria-label', 'Stop reading');
    };
    voice.onpause = reset;
    voice.play().catch(error => {
      if (error.name === 'AbortError') return;
      control.replaceChildren('Retry');
    });
  }
  const control = button('', () => {
    if (voice.paused) play(0);
    else voice.pause();
  }, 'sound', 'listen');
  reset();
  $('#close').before(control);
}
