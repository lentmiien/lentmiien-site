'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const { random, Camera, Show, shells } = Hanabi;
  const sky = $('sky');
  let renderer = new FireworksRenderer(sky);
  const camera = new Camera();
  const audio = new LakeSound(camera);
  const show = new Show(camera, (...args) => audio.emit(show.time, ...args));
  const selector = $('selector');
  let selected = 0;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let clean = false;
  let prev = 0;
  let lost = false;
  let quality = 1;
  let timer;
  let animation;

  function notice(message) {
    clearTimeout(timer);
    $('notice').textContent = message;
    timer = setTimeout(() => { $('notice').textContent = ''; }, 2400);
  }

  function resize() {
    const w = sky.clientWidth || 1, h = sky.clientHeight || 1;
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(3200000 / (w * h)), 4096 / Math.max(w, h)) * quality;
    const width = Math.max(1, Math.round(w * scale)), height = Math.max(1, Math.round(h * scale));
    if (sky.width !== width || sky.height !== height) {
      sky.width = width;
      sky.height = height;
    }
    camera.resize(w, h);
    const land = $('land');
    const ratio = camera.zoom ** .4;
    const widthPx = Math.max(w * 1.14, w * 1.16 * ratio, h * 1.05 * ratio);
    const offset = Math.min(0, .38 * w - .18 * widthPx);
    land.style.width = widthPx + 'px';
    land.style.left = (w * (.5 + camera.angle * .17) + offset) + 'px';
    if (paused && !lost) renderer.draw(show);
  }

  function icon(canvas, type) {
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.height = 128;
    ctx.translate(64, type === 2 || type === 3 ? 50 : 64);
    ctx.globalCompositeOperation = 'lighter';
    const colors = ['#ffad37', '#ff4c9b', '#ffc05a', '#4bf5be', '#7db3ff', '#ff673d'];
    const color = colors[type];
    const ring = type === 4, falling = type === 2 || type === 3;
    const count = [52, 92, 32, 13, 46, 23][type];
    for (let i = 0; i < count; i++) {
      const a = i * Math.PI * 2 / count;
      const radius = ring ? 49 : random(type === 1 ? 12 : 29, 56);
      const x = Math.cos(a) * radius;
      let y = Math.sin(a) * radius;
      if (falling) y = y * .54 + 29;
      if (ring) y *= .84;
      ctx.strokeStyle = color;
      ctx.fillStyle = i % 4 ? color : '#fff4cc';
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
      ctx.lineWidth = type === 3 ? 3 : 1.4;
      if (!ring && type !== 1) {
        ctx.beginPath();
        ctx.moveTo(x * .11, y * .11);
        ctx.quadraticCurveTo(x * .74, y * .44 - (falling ? 54 : 3), x, y);
        ctx.stroke();
      }
      if (type === 5) {
        for (let j = 0; j < 8; j++) ctx.fillRect(x + random(-10, 10), y + random(-10, 10), 3, 3);
      }
      ctx.beginPath();
      ctx.arc(x, y, random(1.4, 3.1), 0, Math.PI * 2);
      ctx.fill();
    }
    if (ring) {
      ctx.strokeStyle = '#ffb270';
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 23, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function select(index) {
    selected = index;
    [...selector.children].forEach((button, i) => button.setAttribute('aria-pressed', i === selected));
    if (paused) setPaused(false);
    show.tap(index, camera.width * random(.35, .65), camera.height * random(.29, .41));
    $('hint').classList.add('fade');
  }

  shells.forEach((shell, i) => {
    const button = document.createElement('button');
    const canvas = document.createElement('canvas');
    icon(canvas, i);
    button.append(canvas, shell.label || shell.name);
    button.title = shell.name + ' (' + (i + 1) + ')';
    button.setAttribute('aria-label', shell.label ? shell.label + ' (' + shell.name + ')' : shell.name);
    button.setAttribute('aria-pressed', i === selected);
    button.onclick = () => select(i);
    selector.append(button);
  });

  function panel(open) {
    $('panel').hidden = !open;
    $('settings').setAttribute('aria-expanded', open);
  }

  function controls(hide) {
    clean = hide;
    panel(false);
    document.body.classList.toggle('clean', clean);
    for (const tag of ['header', 'footer']) document.querySelector(tag).inert = clean;
    if (clean) notice('Double-tap or press H to show controls');
    else $('notice').textContent = '';
  }

  function settings() {
    const read = (id, unit) => {
      const input = $(id);
      input.previousElementSibling.value = input.value + unit;
      return Number(input.value);
    };
    audio.setVolume(read('volume', '%') / 100);
    camera.zoom = read('zoom', '%') / 100;
    camera.angle = read('angle', '°');
    show.wind = read('wind', ' m/s');
    resize();
  }
  $('panel').oninput = settings;
  $('reset').onclick = () => {
    for (const input of document.querySelectorAll('input')) input.value = input.defaultValue;
    settings();
  };
  $('settings').onclick = () => panel($('panel').hidden);
  $('hide').onclick = () => controls(true);
  $('auto').onclick = () => {
    show.auto = !show.auto;
    if (!show.auto && show.time >= show.finaleEnd) show.queue.length = 0;
    if (show.auto) {
      show.next = show.time;
      if (paused) setPaused(false);
    }
    $('auto').setAttribute('aria-checked', show.auto);
  };
  $('finale').onclick = () => {
    if (paused) setPaused(false);
    if (show.finale()) $('hint').classList.add('fade');
  };
  $('audio').onclick = async () => {
    try {
      await audio.enable(!audio.active);
      $('audio').setAttribute('aria-pressed', audio.active);
      $('audio').querySelector('span').textContent = audio.active ? 'Sound on' : 'Sound off';
    } catch {
      audio.active = false;
      notice('Sound unavailable in this browser');
    }
  };
  $('full').hidden = !document.fullscreenEnabled;
  $('full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      notice('Fullscreen unavailable');
    }
  };
  document.onfullscreenchange = () => $('full').setAttribute('aria-pressed', !!document.fullscreenElement);

  let drag;
  let lastTap;
  sky.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    if (!$('panel').hidden) return panel(false);
    sky.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, angle: camera.angle, id: e.pointerId };
  };
  sky.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (drag.moved || Math.hypot(dx, e.clientY - drag.y) > 6) {
      drag.moved = true;
      $('angle').value = drag.angle + dx * 87 / camera.width;
      settings();
    }
  };
  sky.onpointercancel = () => { drag = null; };
  sky.onpointerup = e => {
    if (!drag || drag.id !== e.pointerId) return;
    if (!drag.moved) {
      if (lastTap && e.timeStamp - lastTap.time < 300 &&
        Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24) {
        controls(!clean);
        lastTap = null;
      } else {
        lastTap = { time: e.timeStamp, x: e.clientX, y: e.clientY };
        if (paused) setPaused(false);
        show.tap(selected, e.clientX, e.clientY);
      }
    }
    drag = null;
    $('hint').classList.add('fade');
  };
  sky.onwheel = e => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    $('zoom').value = camera.zoom * 100 - Math.sign(e.deltaY) * 5;
    settings();
  };
  // Pointer activation should leave Space available to pause the simulation.
  document.addEventListener('click', e => {
    if (e.detail > 0) e.target.closest('button')?.blur();
  });
  document.onkeydown = e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      controls(false);
      return;
    }
    if (e.target.tagName === 'INPUT' || (e.target.tagName === 'BUTTON' && (k === ' ' || k === 'enter'))) return;
    if (/^[1-6]$/.test(k)) select(Number(k) - 1);
    else if (k === ' ') setPaused(!paused);
    else if (k === 'h') controls(!clean);
    else {
      const id = { m: 'audio', a: 'auto', f: 'full', enter: 'finale' }[k];
      if (id) $(id).click();
    }
  };

  let slowFrames = 0, fastFrames = 0;
  function frame(now) {
    const dt = prev ? (now - prev) / 1000 : 0;
    prev = now;
    if (dt > .037) slowFrames++;
    else slowFrames = Math.max(0, slowFrames - 1);
    fastFrames = dt < .023 ? fastFrames + 1 : Math.max(0, fastFrames - 3);
    if (fastFrames > 240 && quality < 1) {
      quality = Math.min(1, quality / .82);
      resize();
      fastFrames = 0;
    }
    if (slowFrames > 23 && quality > .68) {
      quality *= .82;
      resize();
      slowFrames = 0;
    }
    show.density = (renderer.gpu ? 1 : .37) * quality;
    show.update(dt);
    audio.update(show.time);
    const remaining = Math.ceil(show.finaleEnd - show.time);
    const label = remaining > 0 ? 'Finale ' + remaining + 's' : 'Finale';
    if ($('finale').lastElementChild.textContent !== label) $('finale').lastElementChild.textContent = label;
    renderer.draw(show);
    animation = requestAnimationFrame(frame);
  }

  function setPaused(value) {
    paused = value;
    const stop = paused || document.hidden || lost;
    audio.pause(stop);
    $('pause').textContent = paused ? 'Resume show' : 'Pause show';
    $('resume').hidden = !paused;
    cancelAnimationFrame(animation);
    prev = 0;
    if (!stop) animation = requestAnimationFrame(frame);
    else if (!lost) renderer.draw(show);
  }
  $('pause').onclick = () => { panel(false); setPaused(!paused); };
  $('resume').onclick = () => setPaused(false);
  document.onvisibilitychange = () => setPaused(paused);
  sky.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    lost = true;
    setPaused(paused);
  });
  sky.addEventListener('webglcontextrestored', () => {
    renderer = new FireworksRenderer(sky);
    lost = false;
    setPaused(paused);
  });
  window.onresize = resize;
  settings();
  show.opening();
  setPaused(paused);
  setTimeout(() => $('hint').classList.add('fade'), 8000);
})();
