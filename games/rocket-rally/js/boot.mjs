import { Rally } from './game.mjs';
import { Audio } from './audio.mjs';
import { Hud } from './hud.mjs';

const $ = id => document.getElementById(id);
const game = new Rally();
const sound = new Audio();
const hud = new Hud();
const keys = new Set();
const touches = new Map();
const bindings = {
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'back', KeyS: 'back',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump',
};
let mode = 'loading';
let view;
let auto = false;
let jumpTap = false;
let time = 0;
let last = 0;

function clearInput() {
  touches.clear();
  keys.clear();
  jumpTap = false;
  for (const button of document.querySelectorAll('[data-drive]')) button.classList.remove('held');
}

function setAuto(on) {
  auto = on;
  $('cruise').setAttribute('aria-pressed', String(on));
}

function input() {
  const held = new Set(touches.values());
  for (const key of keys) held.add(bindings[key]);
  const jump = jumpTap || held.has('jump');
  jumpTap = false;
  return {
    throttle: held.has('back') ? -1 : auto || held.has('gas') ? 1 : 0,
    steer: Number(held.has('right')) - Number(held.has('left')),
    jump,
  };
}

function home() {
  mode = 'home';
  $('break').close();
  $('home').hidden = $('tools').hidden = false;
  $('hud').hidden = $('pause').hidden = true;
  $('fullscreen').hidden = !document.fullscreenEnabled;
  clearInput();
  setAuto(false);
  sound.drive(0, false);
  view.reset();
  view.draw(time, 0, game, true);
}

function resume() {
  mode = 'drive';
  $('break').close();
  $('home').hidden = $('fullscreen').hidden = true;
  $('hud').hidden = $('pause').hidden = false;
  clearInput();
  last = performance.now();
  $('scene').focus({ preventScroll: true });
  sound.unlock();
}

function play() {
  game.reset();
  view.reset();
  hud.reset();
  resume();
  sound.play('start');
  hud.update(game, [], 0, view.world.track);
  view.draw(time, 0, game, false);
}

function pause() {
  if (mode !== 'drive') return;
  mode = 'break';
  clearInput();
  sound.drive(0, false);
  $('total').textContent = game.score.toLocaleString('en-US');
  $('smashed').textContent = game.smashes;
  $('jumps').textContent = game.jumps;
  $('break').showModal();
  $('resume').focus();
}

$('play').addEventListener('click', play);
$('pause').addEventListener('click', pause);
$('resume').addEventListener('click', resume);
$('finish').addEventListener('click', home);
$('break').addEventListener('cancel', event => {
  event.preventDefault();
  resume();
});
for (const button of [$('guide'), $('reminder')]) {
  button.addEventListener('click', () => {
    $('help').showModal();
    $('help').scrollTop = 0;
  });
}
$('closeHelp').addEventListener('click', () => $('help').close());
$('cruise').addEventListener('click', () => {
  setAuto(!auto);
  $('scene').focus();
});
$('sound').addEventListener('click', () => {
  sound.toggle();
  $('sound').setAttribute('aria-pressed', String(sound.enabled));
  if (mode === 'drive') $('scene').focus();
});
$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('fullscreen').hidden = true;
  }
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Exit full screen' : 'Full screen');
});
const paints = document.querySelectorAll('[data-paint]');
for (const button of paints) {
  button.style.backgroundColor = button.dataset.paint;
  button.addEventListener('click', () => {
    for (const choice of paints) choice.setAttribute('aria-pressed', String(choice === button));
    view.paint(button.dataset.paint);
    view.draw(time, 0, game, true);
    sound.unlock();
    sound.play('paint');
  });
}

function press(action) {
  if (action === 'jump') jumpTap = true;
  if (action === 'back') setAuto(false);
}
for (const button of document.querySelectorAll('[data-drive]')) {
  const action = button.dataset.drive;
  button.addEventListener('contextmenu', event => event.preventDefault());
  button.addEventListener('pointerdown', event => {
    if (mode !== 'drive' || event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    touches.set(event.pointerId, action);
    button.classList.add('held');
    press(action);
  });
  const release = event => {
    touches.delete(event.pointerId);
    button.classList.toggle('held', [...touches.values()].includes(action));
  };
  button.addEventListener('lostpointercapture', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('pointerup', release);
}
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || $('help').open) return;
  const code = event.code;
  if (code === 'KeyP' || code === 'Escape') {
    if (event.repeat) return;
    if (mode === 'drive') {
      event.preventDefault();
      pause();
    } else if (mode === 'break' && code === 'KeyP') resume();
    return;
  }
  if (mode !== 'drive' || !Object.hasOwn(bindings, code)) return;
  if (code === 'Space' && event.target instanceof HTMLButtonElement) return;
  event.preventDefault();
  if (!event.repeat) {
    keys.add(code);
    press(bindings[code]);
  }
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  last = performance.now();
});

function fail() {
  mode = 'failed';
  clearInput();
  sound.drive(0, false);
  for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
  for (const id of ['home', 'tools', 'hud']) $(id).hidden = true;
  $('loading').hidden = false;
  $('loadMessage').textContent = 'The park couldn’t open. Reload with WebGL 2 enabled and all game files available.';
}

function frame(now) {
  if (mode === 'failed') return;
  requestAnimationFrame(frame);
  if (document.hidden || mode === 'break' || $('help').open) return;
  if (mode === 'home' && (view.reduced.matches || now - last < 1000 / 30)) return;
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  time += dt;
  if (mode === 'drive') {
    const events = game.update(dt, input());
    let combo = 0;
    for (const e of events) {
      if (e.type === 'smash') combo = e.combo;
      else sound.play(e.type);
    }
    if (combo) sound.play('smash', combo);
    sound.drive(Math.abs(game.car.speed), game.powers.rocket);
    hud.update(game, events, dt, view.world.track);
    view.draw(time, dt, game, false, events);
  } else if (mode === 'home') {
    view.draw(time, dt, game, true);
  }
}

async function boot() {
  try {
    const { View } = await import('./renderer.mjs');
    view = new View($('scene'), game);
    $('scene').addEventListener('webglcontextlost', fail);
    window.addEventListener('resize', () => {
      view.resize();
      view.draw(time, 0, game, mode === 'home');
    });
    await document.fonts.ready;
    home();
    $('loading').hidden = true;
    last = performance.now();
    requestAnimationFrame(frame);
  } catch (error) {
    console.error('Rocket Rally could not start', error);
    fail();
  }
}

boot();
