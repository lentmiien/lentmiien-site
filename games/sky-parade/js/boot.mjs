import { Progress } from './progress.mjs';
import { Flight } from './flight.mjs';
import { View } from './renderer.mjs';
import { Sounds } from './audio.mjs';
import { Hud } from './hud.mjs';
import { $, setupMenu } from './menu.mjs';

const progress = new Progress();
const audio = new Sounds(progress.data.sound);
const hud = new Hud(audio);
const menu = setupMenu(progress, audio, home, play, resume);
const keys = new Set();
const taps = new Set();
const controls = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];
let mode = 'loading';
let view, flight;
let stick = null;
let stickTap = null;
let spin = false;
let last = 0, time = 0, nextSave = 0;

function reset() {
  last = performance.now();
  stick = stickTap = null;
  spin = false;
  keys.clear();
  taps.clear();
  $('stick').firstElementChild.style.translate = '';
}

function home() {
  reset();
  mode = 'home';
  $('home').hidden = $('tools').hidden = $('help').hidden = false;
  $('hud').hidden = $('pause').hidden = true;
  $('fullscreen').hidden = !document.fullscreenEnabled;
  flight = null;
  view.home(progress.data);
  view.draw(time);
}

function play() {
  $('panel').close();
  document.activeElement?.blur();
  reset();
  mode = 'play';
  $('home').hidden = $('help').hidden = $('fullscreen').hidden = true;
  $('hud').hidden = $('pause').hidden = false;
  progress.begin();
  nextSave = 2;
  flight = new Flight(view.course.length, progress.data);
  view.start(flight, progress.data);
  hud.reset();
  hud.update(flight);
  audio.play('start');
}

function pause() {
  if (mode !== 'play') return;
  mode = flight.finished ? 'finish' : 'paused';
  progress.record(flight);
  reset();
  menu.flightPanel(flight);
}

function resume() {
  if (mode !== 'paused') return;
  $('panel').close();
  document.activeElement?.blur();
  reset();
  mode = 'play';
}

function input() {
  const down = (a, b) => keys.has(a) || keys.has(b) || taps.has(a) || taps.has(b);
  const x = down('ArrowRight', 'KeyD') - down('ArrowLeft', 'KeyA');
  const y = down('ArrowUp', 'KeyW') - down('ArrowDown', 'KeyS');
  const pointer = stick ?? stickTap;
  const current = { x: x || pointer?.x || 0, y: y || pointer?.y || 0, spin };
  stickTap = null;
  spin = false;
  taps.clear();
  return current;
}

$('pause').onclick = pause;
$('sound').setAttribute('aria-pressed', audio.enabled);
$('sound').onclick = () => {
  audio.toggle();
  $('sound').setAttribute('aria-pressed', audio.enabled);
  progress.data.sound = audio.enabled;
  progress.save();
  $('sound').blur();
};
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('fullscreen').hidden = true;
  }
};
$('trick').onpointerdown = event => {
  event.preventDefault();
  if (mode === 'play') spin = true;
};
$('trick').onclick = event => {
  if (mode === 'play' && !event.detail) spin = true;
};

function drag(event) {
  if (stick?.id !== event.pointerId) return;
  const x = (event.clientX - stick.cx) / stick.size;
  const y = (stick.cy - event.clientY) / stick.size;
  const scale = Math.max(1, Math.hypot(x, y));
  stick.x = x / scale;
  stick.y = y / scale;
  stickTap = stick;
  $('stick').firstElementChild.style.translate = (stick.x * 58) + '% ' + (-stick.y * 58) + '%';
}

$('hud').onpointerdown = event => {
  if (mode !== 'play' || stick || event.button !== 0 || event.target.closest('button')) return;
  const box = $('stick').getBoundingClientRect();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const onStick = Math.hypot(event.clientX - cx, event.clientY - cy) <= box.width * 0.6;
  stick = { id: event.pointerId, cx: onStick ? cx : event.clientX, cy: onStick ? cy : event.clientY,
    size: box.width * 0.32 };
  $('hud').setPointerCapture(event.pointerId);
  drag(event);
};
$('hud').onpointermove = drag;
$('hud').onlostpointercapture = event => {
  if (event.pointerId !== stick?.id) return;
  stick = null;
  $('stick').firstElementChild.style.translate = '';
};
window.addEventListener('pointerdown', () => audio.unlock(), true);
window.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey) return;
  if (!event.repeat) audio.unlock();
  const code = event.code;
  if (code === 'KeyP' || code === 'Escape') {
    if (mode === 'play' || mode === 'paused') {
      event.preventDefault();
      if (!event.repeat) mode === 'play' ? pause() : resume();
    }
    return;
  }
  if (mode !== 'play' || (code !== 'Space' && !controls.includes(code))) return;
  event.preventDefault();
  if (code === 'Space' && !event.repeat) spin = true;
  if (controls.includes(code)) {
    keys.add(code);
    if (!event.repeat) taps.add(code);
  }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', pause);
window.addEventListener('pagehide', pause);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('resize', () => {
  if (!view) return;
  view.resize();
  view.draw(time, flight);
});
$('scene').addEventListener('webglcontextlost', pause);

function frame(now) {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.15));
  last = now;
  if (mode === 'play') {
    time += dt;
    flight.advance(dt, input());
    hud.update(flight);
    view.draw(time, flight, dt);
    if (flight.finished) pause();
    else if (flight.time >= nextSave || flight.events.some(e => e.type === 'gem')) {
      progress.record(flight);
      nextSave = flight.time + 2;
    }
  } else if (mode === 'home' && !$('panel').open && !view.reduced.matches) {
    time += dt;
    view.draw(time);
  }
  requestAnimationFrame(frame);
}

try {
  view = new View($('scene'), $('portrait'));
  menu.refresh();
  $('loading').hidden = true;
  requestAnimationFrame(frame);
} catch (error) {
  $('message').textContent = 'Sky Parade needs WebGL 2. Try a browser with hardware acceleration turned on.';
  throw error;
}
