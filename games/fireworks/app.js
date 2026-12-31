'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const { random, Camera, Show, shells } = Hanabi;
  const sky = $('sky');
  let renderer = new FireworksRenderer(sky);
  const camera = new Camera();
  const audio = new LakeSound();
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
    land.style.left = (w * .5 + offset) + 'px';
    if (paused && !lost) renderer.draw(show);
  }

  // Sample the real burst once, without smoke rendering, sound or loose embers.
  // Fit the luminous stars and their trails to a small, transparent thumbnail.
  function icon(canvas, type) {
    const shell = shells[type];
    const preview = new Show(camera, () => {});
    preview.density = 0;
    preview.wind = 0;
    preview.burst({ x: 0, y: 180, z: 0, size: 1, type, colors: [shell.color, shells[0].color, shells[4].color] });
    preview.step(shell.preview || .96);
    const paths = preview.stars.map(star => {
      const p = { ...star };
      const dt = -Math.min(p.trail, p.age) / 5;
      return Array.from({ length: 6 }, (_, j) => {
        if (j) Hanabi.advance(p, dt, 0);
        const k = Hanabi.cameraDistance / (Hanabi.cameraDistance + p.z);
        return [p.x * k, 180 - p.y * k];
      });
    });
    const points = paths.flat();
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const left = Math.min(...xs), top = Math.min(...ys);
    const w = Math.max(...xs) - left, h = Math.max(...ys) - top;
    const scale = 108 / Math.max(w, h, 1);
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.height = 128;
    ctx.translate(64, 64);
    ctx.scale(scale, scale);
    ctx.translate(-left - w / 2, -top - h / 2);
    ctx.globalCompositeOperation = 'lighter';
    paths.forEach((path, i) => {
      const star = preview.stars[i];
      const color = star.color.map(v => Math.round(255 * Math.sqrt(v)));
      const radius = star.width * (paths.length > 175 ? 1.14 : 1.61) / scale;
      ctx.strokeStyle = ctx.fillStyle = 'rgb(' + color.join(',') + ')';
      if (star.trail > .2) {
        ctx.lineWidth = radius * .86;
        for (let j = 1; j < path.length; j++) {
          ctx.globalAlpha = (1 - j / path.length) * (paths.length > 100 ? .54 : .92);
          ctx.beginPath();
          ctx.moveTo(...path[j - 1]);
          ctx.lineTo(...path[j]);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = .12;
      ctx.beginPath();
      ctx.arc(...path[0], radius * 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = .89;
      ctx.beginPath();
      ctx.arc(...path[0], radius, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function select(index) {
    selected = index;
    [...selector.children].forEach((button, i) => {
      button.setAttribute('aria-pressed', i === selected);
      button.tabIndex = i === selected ? 0 : -1;
    });
    selector.children[index].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (paused) setPaused(false);
    show.tap(index, camera.width * random(.35, .65), camera.height * random(.29, .41));
    $('hint').classList.add('fade');
  }

  shells.forEach((shell, i) => {
    const button = document.createElement('button');
    const canvas = document.createElement('canvas');
    icon(canvas, i);
    button.append(canvas, shell.label || shell.name);
    button.title = i < 10 ? shell.name + ' (' + (i + 1) % 10 + ')' : shell.name;
    button.setAttribute('aria-label', shell.label ? shell.label + ' (' + shell.name + ')' : shell.name);
    button.setAttribute('aria-pressed', i === selected);
    button.tabIndex = i === selected ? 0 : -1;
    button.onclick = () => select(i);
    selector.append(button);
  });

  function scrollButtons() {
    $('previous').disabled = selector.scrollLeft < 1;
    $('next').disabled = selector.scrollLeft + selector.clientWidth >= selector.scrollWidth - 1;
  }
  selector.onscroll = scrollButtons;
  new ResizeObserver(scrollButtons).observe(selector);
  function pageShells(direction) {
    // Align to a thumbnail so rounding fractional pixel widths never adds up.
    const width = selector.scrollWidth / shells.length;
    const index = Math.round((selector.scrollLeft + direction * selector.clientWidth) / width);
    selector.scrollTo({
      left: index * width,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    });
  }
  $('previous').onclick = () => pageShells(-1);
  $('next').onclick = () => pageShells(1);
  selector.onwheel = e => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const unit = e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? selector.clientWidth : 1;
    selector.scrollLeft += e.deltaY * unit;
  };

  // Touch and trackpads scroll natively. Capture mouse drags on the strip
  // once they move far enough to distinguish them from a button click.
  let drag;
  selector.onpointerdown = e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { x: e.clientX, left: selector.scrollLeft };
    e.target.setPointerCapture(e.pointerId);
  };
  selector.onpointermove = e => {
    if (!drag || e.pointerType !== 'mouse') return;
    const dx = drag.x - e.clientX;
    if (!drag.moved && Math.abs(dx) < 6) return;
    if (!drag.moved) {
      selector.setPointerCapture(e.pointerId);
      selector.classList.add('dragging');
      drag.moved = true;
    }
    selector.scrollLeft = drag.left + dx;
  };
  selector.onpointerup = selector.onpointercancel = () => {
    drag = null;
    selector.classList.remove('dragging');
  };
  selector.onkeydown = e => {
    const i = [...selector.children].indexOf(e.target);
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: shells.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    selector.children[Hanabi.clamp(next, 0, shells.length - 1)].focus();
  };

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

  let press;
  let lastTap;
  sky.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    if (!$('panel').hidden) return panel(false);
    sky.setPointerCapture(e.pointerId);
    press = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  sky.onpointermove = e => {
    if (press?.id === e.pointerId && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) press = null;
  };
  sky.onpointercancel = () => { press = null; };
  sky.onpointerup = e => {
    if (press?.id !== e.pointerId) return;
    press = null;
    if (lastTap && e.timeStamp - lastTap.time < 300 &&
      Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 24) {
      controls(!clean);
      lastTap = null;
    } else {
      lastTap = { time: e.timeStamp, x: e.clientX, y: e.clientY };
      if (paused) setPaused(false);
      show.tap(selected, e.clientX, e.clientY);
    }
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
    if (/^[0-9]$/.test(k)) select((Number(k) + 9) % 10);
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
