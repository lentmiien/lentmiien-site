/* Static browser entry. Errors remain visible even when a module or WebGL fails. */
'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  let failed = false,
    ready = false,
    mode = 'menu',
    selected = 'rover',
    wide = false,
    renderer,
    sim,
    world,
    mapImage;
  let soundEnabled = false,
    audioContext,
    oscillator,
    engineGain,
    last = 0,
    toastUntil = 0,
    recoveryAt = 0,
    uiClock = 0;
  let returnFromHelp = 'menu',
    returnFromMap = 'drive';
  let navigatorMap, route, destination;
  let guidance = 'markers';
  const held = new Set(),
    touch = new Map();
  const welcome = new Audio('assets/audio/welcome.wav');
  welcome.preload = 'none';
  function fatal(message) {
    failed = true;
    clearInput();
    if (sim) sim.pause(true);
    welcome.pause();
    if (engineGain) engineGain.gain.value = 0;
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    $('loading').hidden = true;
    $('menu').hidden = true;
    $('hud').hidden = true;
    $('failure').hidden = false;
    $('failureMessage').textContent = message;
  }
  $('reload').addEventListener('click', () => location.reload());
  window.addEventListener('error', () =>
    fatal(
      'The game could not continue. A local script or graphics resource failed. Check that the game folder is complete, then reload.'
    )
  );
  window.addEventListener('unhandledrejection', () =>
    fatal(
      'The graphics engine could not finish loading. Enable WebGL 2, check the local game files, then reload.'
    )
  );
  $('scene').addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    fatal(
      'The graphics connection was lost. Close other graphics-heavy tabs, then reload to begin a new drive.'
    );
  });
  const timeout = setTimeout(() => {
    if (!ready)
      fatal(
        'Loading took too long. Check the connection and that all local game files are present, then reload.'
      );
  }, 30000);
  function image(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Missing local artwork'));
      img.src = src;
    });
  }
  function clearInput() {
    held.clear();
    touch.clear();
    for (const b of document.querySelectorAll('[data-input]')) b.classList.remove('pressed');
  }
  function input() {
    const is = (name) => held.has(name) || [...touch.values()].includes(name);
    return {
      throttle: (is('forward') ? 1 : 0) - (is('reverse') ? 1 : 0),
      steer: (is('right') ? 1 : 0) - (is('left') ? 1 : 0),
      brake: is('brake'),
    };
  }
  function toast(message) {
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastUntil = performance.now() + 3300;
  }
  function time(seconds) {
    return `${Math.floor(seconds / 60)}:${Math.floor(seconds % 60)
      .toString()
      .padStart(2, '0')}`;
  }
  function stats(target) {
    const s = sim.state;
    const values = [
      [sim.quality.toFixed(0) + '/100', 'Driving quality'],
      [(s.distance / 1000).toFixed(2) + ' km', 'Distance'],
      [time(s.elapsed), 'Driving time'],
      [
        (s.distance ? (s.roadDistance / s.distance) * 100 : 100).toFixed(1) + '%',
        'On-road distance',
      ],
      [String(s.collisions), 'Collisions'],
      [s.damage + '%', 'Car damage'],
      [String(sim.broken.size), 'Objects smashed'],
      [String(s.jumps), 'Jumps landed'],
      [formatDistance(s.bestJump), 'Longest jump'],
      [String(s.respawns), 'Respawns'],
      [String(s.collected), 'Discoveries'],
      [Math.round(s.topSpeed * 3.6) + ' km/h', 'Top speed'],
      [formatDistance(s.bestClean), 'Longest clean run'],
      [sim.visited.size + ' / ' + world.stops.length, 'Scenic stops'],
      [sim.car.name, 'Your car'],
    ];
    $(target).replaceChildren(
      ...values.map(([value, label]) => {
        const div = document.createElement('div');
        div.className = 'stat';
        const strong = document.createElement('strong');
        strong.textContent = value;
        const span = document.createElement('span');
        span.textContent = label;
        div.append(strong, span);
        return div;
      })
    );
  }
  function playChime(scenic) {
    const notes = scenic ? [523, 659, 784, 1047] : [659, 880];
    for (const [i, hz] of notes.entries()) {
      const tone = audioContext.createOscillator();
      const volume = audioContext.createGain();
      const start = audioContext.currentTime + i * 0.085;
      tone.frequency.value = hz;
      volume.gain.setValueAtTime(0, start);
      volume.gain.linearRampToValueAtTime(0.055, start + 0.012);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.32);
      tone.connect(volume);
      volume.connect(audioContext.destination);
      tone.start(start);
      tone.stop(start + 0.33);
    }
  }
  function thump(strength) {
    if (!soundEnabled || !audioContext) return;
    const noise = audioContext.createBuffer(
      1,
      Math.floor(audioContext.sampleRate * 0.28),
      audioContext.sampleRate
    );
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++)
      samples[i] = (Math.random() * 2 - 1) * Math.exp((-6 * i) / samples.length) * strength;
    const source = audioContext.createBufferSource();
    source.buffer = noise;
    const filter = audioContext.createBiquadFilter();
    filter.frequency.value = 280 + 700 * strength;
    source.connect(filter);
    filter.connect(audioContext.destination);
    source.start();
  }
  function silence() {
    if (engineGain) engineGain.gain.setTargetAtTime(0, audioContext.currentTime, 0.08);
  }
  function pause() {
    if (mode !== 'drive') return;
    clearInput();
    mode = 'pause';
    sim.pause(true);
    silence();
    stats('pauseStats');
    $('pauseDialog').showModal();
    $('resume').focus();
  }
  function resume() {
    $('pauseDialog').close();
    clearInput();
    sim.pause(false);
    mode = 'drive';
    last = performance.now();
    $('scene').focus({ preventScroll: true });
  }
  function begin() {
    if (!ready || failed) return;
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    welcome.pause();
    $('audioCaption').hidden = true;
    $('welcome').textContent = '♪ Listen to the welcome';
    sim.restart(selected, $('easyMode').checked);
    renderer.setCar(sim.car);
    clearInput();
    mode = 'drive';
    last = performance.now();
    $('menu').hidden = true;
    $('hud').hidden = false;
    $('toast').hidden = true;
    $('scene').focus({ preventScroll: true });
    guidance = 'markers';
    destination = null;
    updateHud();
  }
  function menu() {
    for (const d of document.querySelectorAll('dialog[open]')) d.close();
    mode = 'menu';
    sim.pause(true);
    clearInput();
    silence();
    sim.restart(selected, $('easyMode').checked);
    renderer.setCar(sim.car);
    $('menu').hidden = false;
    $('hud').hidden = true;
    $('toast').hidden = true;
    $('start').focus();
  }
  function help() {
    returnFromHelp = mode;
    if (mode === 'drive') {
      sim.pause(true);
      mode = 'help';
    }
    if (mode === 'pause') $('pauseDialog').close();
    mode = 'help';
    clearInput();
    silence();
    $('helpDialog').showModal();
    $('closeHelp').focus();
  }
  function closeHelp() {
    $('helpDialog').close();
    if (returnFromHelp === 'drive') resume();
    else if (returnFromHelp === 'pause') {
      mode = 'pause';
      $('pauseDialog').showModal();
      $('resume').focus();
    } else {
      mode = 'menu';
      $('menuHelp').focus();
    }
  }
  function openMap() {
    if (!ready || !['drive', 'pause'].includes(mode)) return;
    returnFromMap = mode;
    if (mode === 'pause') $('pauseDialog').close();
    sim.pause(true);
    mode = 'map';
    clearInput();
    silence();
    updateRoute();
    showDestinations();
    drawMap($('bigMap'), true);
    $('closeMap').textContent = returnFromMap === 'pause' ? 'Back to pause' : 'Back to drive';
    $('mapDialog').showModal();
    $('closeMap').focus();
  }
  function closeMap() {
    $('mapDialog').close();
    if (returnFromMap === 'pause') {
      mode = 'pause';
      $('pauseDialog').showModal();
      $('resume').focus();
    } else resume();
  }
  function updateCarSpeeds() {
    for (const card of document.querySelectorAll('[data-car]')) {
      const car = window.IslandSimulation.carProfile(card.dataset.car, $('easyMode').checked);
      card.querySelector('.car-speed').textContent = Math.round(car.top * 3.6) + ' km/h';
    }
  }
  $('easyMode').addEventListener('change', updateCarSpeeds);
  const descriptions = {
    prism:
      'A rainbow finish over a low, wide coupe. Strong acceleration and road grip for long coastal bends.',
    rover: 'Light, calm and planted. The easiest way to get to know the island.',
    tourer: 'More pace, more weight. A smooth all-rounder that rewards measured steering.',
    sport: 'Fast on the straights, demanding in the bends. Brake early and give corners room.',
  };
  for (const b of document.querySelectorAll('[data-car]'))
    b.addEventListener('click', () => {
      selected = b.dataset.car;
      for (const card of document.querySelectorAll('[data-car]')) {
        const active = card === b;
        card.classList.toggle('selected', active);
        card.setAttribute('aria-pressed', String(active));
      }
      $('carDescription').textContent = descriptions[selected];
      if (ready) {
        sim.restart(selected, $('easyMode').checked);
        renderer.setCar(sim.car);
      }
    });
  $('start').addEventListener('click', begin);
  $('respawn').addEventListener('click', () => {
    $('endDialog').close();
    sim.respawn();
    renderer.setCar(sim.car);
    resume();
    updateHud();
    toast('Fresh ' + sim.car.name + ' · Island progress kept');
  });
  function lineUp() {
    if (mode !== 'drive') return;
    clearInput();
    const ramp = sim.lineUp();
    renderer.cameraReady = false;
    renderer.lastTracks = null;
    updateHud();
    $('scene').focus({ preventScroll: true });
    toast(ramp.name + ' · Accelerate straight ahead');
  }
  $('ramps').addEventListener('click', lineUp);
  $('again').addEventListener('click', begin);
  $('restart').addEventListener('click', begin);
  $('changeCar').addEventListener('click', menu);
  $('endCars').addEventListener('click', menu);
  $('pause').addEventListener('click', pause);
  $('resume').addEventListener('click', resume);
  $('help').addEventListener('click', help);
  $('menuHelp').addEventListener('click', help);
  $('closeHelp').addEventListener('click', closeHelp);
  for (const id of ['mapButton', 'minimapButton', 'pauseMap', 'wayfinding'])
    $(id).addEventListener('click', openMap);
  $('closeMap').addEventListener('click', closeMap);
  for (const [id, handler] of [
    ['pauseDialog', resume],
    ['helpDialog', closeHelp],
    ['mapDialog', closeMap],
    ['endDialog', () => {}],
  ])
    $(id).addEventListener('cancel', (e) => {
      e.preventDefault();
      handler();
    });
  $('welcome').addEventListener('click', async () => {
    if (!welcome.paused) {
      welcome.pause();
      $('welcome').textContent = '♪ Listen to the welcome';
      return;
    }
    $('audioCaption').hidden = false;
    try {
      welcome.currentTime = 0;
      await welcome.play();
      $('welcome').textContent = 'Ⅱ Stop welcome';
    } catch {
      toast('Welcome audio is unavailable. The transcript is shown below.');
    }
  });
  welcome.addEventListener('ended', () => {
    $('welcome').textContent = '♪ Listen to the welcome';
  });
  welcome.addEventListener('error', () => {
    if (!$('audioCaption').hidden)
      toast('Welcome audio is unavailable. You can read the transcript.');
  });
  $('sound').addEventListener('click', async () => {
    try {
      if (!audioContext) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) throw new Error('Audio unsupported');
        audioContext = new Context();
        oscillator = audioContext.createOscillator();
        engineGain = audioContext.createGain();
        const filter = audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 280;
        oscillator.type = 'triangle';
        oscillator.frequency.value = 35;
        engineGain.gain.value = 0;
        oscillator.connect(filter);
        filter.connect(engineGain);
        engineGain.connect(audioContext.destination);
        oscillator.start();
      }
      await audioContext.resume();
      soundEnabled = !soundEnabled;
      $('sound').textContent = soundEnabled ? 'Sound on' : 'Sound off';
      $('sound').setAttribute('aria-pressed', String(soundEnabled));
      if (!soundEnabled) silence();
    } catch {
      soundEnabled = false;
      toast('Sound is unavailable in this browser. Driving works without it.');
    }
  });
  const keyMap = {
    KeyW: 'forward',
    ArrowUp: 'forward',
    KeyS: 'reverse',
    ArrowDown: 'reverse',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'brake',
  };
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLButtonElement && (e.code === 'Space' || e.code === 'Enter')) return;
    if (e.repeat && ['KeyP', 'Escape', 'KeyM', 'KeyC', 'KeyJ'].includes(e.code)) return;
    if (mode === 'drive' && keyMap[e.code]) {
      e.preventDefault();
      held.add(keyMap[e.code]);
    }
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (mode === 'drive') {
        e.preventDefault();
        pause();
      } else if (mode === 'pause' && e.code === 'KeyP') {
        e.preventDefault();
        resume();
      }
    }
    if (e.code === 'KeyJ') lineUp();
    if (e.code === 'KeyM') {
      if (mode === 'drive') openMap();
      else if (mode === 'map') closeMap();
    }
    if (e.code === 'KeyC' && mode === 'drive') {
      wide = !wide;
      toast(wide ? 'Wide chase camera' : 'Close chase camera');
    }
  });
  window.addEventListener('keyup', (e) => {
    if (keyMap[e.code]) held.delete(keyMap[e.code]);
  });
  window.addEventListener('blur', () => {
    clearInput();
    welcome.pause();
    pause();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearInput();
      welcome.pause();
      pause();
    }
  });
  for (const b of document.querySelectorAll('[data-input]')) {
    b.addEventListener('pointerdown', (e) => {
      if (mode !== 'drive') return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      touch.set(e.pointerId, b.dataset.input);
      b.classList.add('pressed');
    });
    const release = (e) => {
      touch.delete(e.pointerId);
      b.classList.remove('pressed');
    };
    b.addEventListener('pointerup', release);
    b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function formatDistance(metres) {
    return metres < 1000 ? Math.floor(metres) + ' m' : (metres / 1000).toFixed(2) + ' km';
  }
  function updateRoute() {
    if (guidance === 'markers' && !sim.checkpoints.includes(destination)) {
      // Stay on the chosen marker until it moves, even if another comes closer.
      const distance = (p) => window.IslandNavigation.distance(sim.state, p);
      destination = [...sim.checkpoints].sort((a, b) => distance(a) - distance(b))[0];
    }
    route = destination ? navigatorMap.directions(sim.state, destination) : null;
    $('wayfinding').hidden = !route;
    if (!route) return;
    $('direction').textContent = route.arrow;
    $('waypoint').textContent =
      route.action + (route.metres ? ' in ' + formatDistance(route.metres) : '');
    $('wayDistance').textContent = destination.name + ' · ' + formatDistance(route.length);
  }
  function showDestinations() {
    $('visitCount').textContent = 'Scenic stops · ' + sim.visited.size + ' / ' + world.stops.length;
    const buttons = [];
    function option(name, value, target, note, visited = false) {
      const button = document.createElement('button');
      button.textContent = name;
      button.disabled = visited;
      const detail = document.createElement('small');
      detail.textContent = note;
      if (visited) detail.className = 'visited';
      button.append(detail);
      button.setAttribute('aria-pressed', String(value === guidance));
      button.addEventListener('click', () => {
        guidance = value;
        destination = target;
        updateRoute();
        drawMap($('bigMap'), true);
        for (const item of buttons) item.setAttribute('aria-pressed', String(item === button));
      });
      buttons.push(button);
    }
    world.stops.forEach((stop, i) => {
      const visited = sim.visited.has(stop);
      option(i + 1 + ' · ' + stop.name, stop, stop, visited ? '✓ Visited' : '', visited);
    });
    option('Gold markers', 'markers', null, '◆');
    option('Free drive', 'off', null, 'Guide off');
    $('destinations').replaceChildren(...buttons);
  }
  function drawMap(canvas, large = false) {
    const ctx = canvas.getContext('2d'),
      size = canvas.width;
    const centre = large ? { x: 0, z: 0 } : sim.state;
    const scale = size / (large ? world.size : 370 + Math.abs(sim.state.speed) * 4);
    const pos = (p) => [size / 2 + (p.x - centre.x) * scale, size / 2 + (p.z - centre.z) * scale];
    ctx.fillStyle = '#214c58';
    ctx.fillRect(0, 0, size, size);
    // The car faces +Z (down on the map) at heading zero.
    const rotation = large ? 0 : sim.state.heading - Math.PI;
    ctx.save();
    if (!large) {
      ctx.translate(size / 2, size / 2);
      ctx.rotate(rotation);
      ctx.translate(-size / 2, -size / 2);
      $('northArrow').style.transform = `rotate(${rotation}rad)`;
    }
    const span = world.size * scale;
    ctx.drawImage(mapImage, ...pos({ x: -world.size / 2, z: -world.size / 2 }), span, span);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (route) {
      ctx.beginPath();
      ctx.moveTo(...pos(sim.state));
      for (const point of route.points) ctx.lineTo(...pos(point));
      ctx.strokeStyle = '#26333c';
      ctx.lineWidth = large ? 12 : 8;
      ctx.stroke();
      ctx.strokeStyle = '#ffc247';
      ctx.lineWidth = large ? 7 : 4;
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px sans-serif';
    if (large) {
      ctx.fillStyle = '#ffefc9';
      ctx.fillText('N ↑', size - 45, 42);
    }
    for (const r of world.ramps) {
      ctx.save();
      ctx.translate(...pos(r));
      ctx.rotate(Math.atan2(r.dx, -r.dz));
      const radius = large ? 13 : 7;
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.lineTo(radius, radius);
      ctx.lineTo(0, radius * 0.55);
      ctx.lineTo(-radius, radius);
      ctx.closePath();
      ctx.strokeStyle = '#542514';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#ff7024';
      ctx.fill();
      ctx.restore();
    }
    world.stops.forEach((stop, i) => {
      const [x, y] = pos(stop);
      ctx.beginPath();
      ctx.arc(x, y, large ? 17 : 5, 0, Math.PI * 2);
      ctx.fillStyle = sim.visited.has(stop) ? '#17c696' : '#77f0ee';
      ctx.fill();
      ctx.lineWidth = destination === stop ? 5 : 2;
      ctx.strokeStyle = destination === stop ? '#ffc247' : '#16242b';
      ctx.stroke();
      if (large) {
        ctx.fillStyle = '#16242b';
        ctx.fillText(String(i + 1), x, y + 7);
        const sign = x > size * 0.72 ? -1 : 1;
        ctx.textAlign = sign > 0 ? 'left' : 'right';
        ctx.strokeStyle = '#203a3c';
        ctx.lineWidth = 5;
        ctx.strokeText(stop.name, x + sign * 23, y + 7);
        ctx.fillStyle = '#ffefc9';
        ctx.fillText(stop.name, x + sign * 23, y + 7);
        ctx.textAlign = 'center';
      }
    });
    for (const p of sim.checkpoints) {
      const [x, y] = pos(p);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4 - rotation);
      ctx.fillStyle = '#ffc247';
      ctx.strokeStyle = '#292e32';
      ctx.lineWidth = 2;
      const r = large ? 9 : 5;
      if (p === destination) {
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 3;
      }
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();
    }
    ctx.restore();
    const [x, y] = pos(sim.state);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(large ? -sim.state.heading : Math.PI);
    ctx.beginPath();
    const r = large ? 14 : 10;
    ctx.moveTo(0, r);
    ctx.lineTo(-r * 0.7, -r);
    ctx.lineTo(0, -r * 0.5);
    ctx.lineTo(r * 0.7, -r);
    ctx.closePath();
    ctx.strokeStyle = '#16242b';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }
  function updateHud() {
    const s = sim.state,
      kmh = Math.hypot(s.vx, s.vz) * 3.6;
    $('quality').textContent = sim.quality.toFixed(0);
    $('surface').textContent = s.airborne
      ? 'In flight'
      : s.ramp
        ? s.ramp.name
        : s.onRoad
          ? 'On the road'
          : 'Off-road';
    $('wear').value = s.damage;
    $('damage').textContent = s.damage + '%';
    $('flight').hidden = !s.airborne;
    if (s.airborne)
      $('flight').textContent =
        'AIR  ' + s.airTime.toFixed(1) + ' s   /   ' + formatDistance(s.jumpDistance);
    $('roadName').textContent = world.roadAt(s.x, s.z).name;
    $('speed').textContent = Math.round(kmh);
    $('gear').textContent = s.speed < -0.5 ? 'R' : kmh < 1 ? 'N' : 'D';
    $('speedBar').style.width = `${Math.min(100, (kmh / (sim.car.top * 3.6)) * 100)}%`;
    $('distance').textContent = (s.distance / 1000).toFixed(2) + ' km';
    $('time').textContent = time(s.elapsed);
    $('collected').textContent = s.collected;
    $('collisions').textContent = s.collisions;
    $('cleanRun').textContent = formatDistance(s.clean) + ' clean';
    $('stopCount').textContent = sim.visited.size + ' / ' + world.stops.length + ' STOPS';
    updateRoute();
    drawMap($('minimap'));
  }
  function frame(now) {
    if (failed) return;
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000 || 0, 0.1);
    last = now;
    const previousHeading = sim.state.heading;
    if (mode === 'drive') {
      sim.update(dt, input());
      for (const event of sim.drainEvents()) {
        renderer.effects.event(event, sim.state, renderer.car);
        if (event.type === 'collision') {
          if (event.broken) renderer.setBroken(event.object, true);
          thump(Math.min(1, event.speed / 35));
          toast(
            (event.broken ? 'Smashed ' + event.object.type : 'Impact') +
              ' · ' +
              event.damage +
              '% damage · −5 quality'
          );
        }
        if (event.type === 'landing') {
          thump(0.4);
          toast(
            (event.record ? 'New best! ' : 'Landed · ') +
              formatDistance(event.distance) +
              ' · ' +
              event.time.toFixed(1) +
              ' s in the air'
          );
        }
        if (soundEnabled && audioContext && ['clean', 'visit', 'checkpoint'].includes(event.type)) {
          playChime(event.type === 'visit');
        }
        if (event.type === 'clean') toast(formatDistance(event.metres) + ' of clean driving!');
        if (event.type === 'checkpoint') toast(event.name + ' · Discovery ' + sim.state.collected);
        if (event.type === 'visit') {
          if (destination === event.stop) {
            destination = null;
            guidance = 'markers';
          }
          toast(
            event.stop.name +
              (sim.visited.size === world.stops.length
                ? ' · All scenic stops visited!'
                : ' · Scenic stop ' + sim.visited.size + ' of ' + world.stops.length)
          );
        }
        if (event.type === 'water' || event.type === 'wreck') {
          $('recoveryTitle').textContent =
            event.type === 'water' ? 'Car in the water' : 'Car wrecked';
          $('toast').hidden = true;
          updateHud();
          mode = 'ended';
          clearInput();
          silence();
          stats('endStats');
          recoveryAt = now + 850;
        }
      }
      if (soundEnabled && engineGain) {
        oscillator.frequency.setTargetAtTime(
          30 + Math.abs(sim.state.speed) * 2,
          audioContext.currentTime,
          0.08
        );
        engineGain.gain.setTargetAtTime(
          mode === 'drive' ? 0.022 : 0,
          audioContext.currentTime,
          0.1
        );
      }
    }
    if (mode === 'ended' && now >= recoveryAt && !$('endDialog').open) {
      $('endDialog').showModal();
      $('respawn').focus();
    }
    renderer.render(
      sim,
      mode === 'drive' || mode === 'menu' || mode === 'ended' ? dt : 0,
      mode === 'menu' ? 'menu' : 'drive',
      wide,
      destination
    );
    uiClock += dt;
    if (mode === 'drive' && uiClock > 0.1) {
      updateHud();
      uiClock = 0;
    } else if (mode === 'drive' && sim.state.heading !== previousHeading) {
      drawMap($('minimap'));
    }
    if (now > toastUntil) $('toast').hidden = true;
  }
  async function boot() {
    try {
      if (!window.IslandWorld || !window.IslandSimulation) throw new Error('Missing simulation');
      const [{ IslandRenderer }, terrain, map] = await Promise.all([
        import('./renderer.mjs'),
        image('assets/images/terrain.png'),
        image('assets/images/island-map.svg'),
        image('assets/images/prism.webp'),
        ...['rover', 'tourer', 'sport', 'coast-poster'].map((name) =>
          image(`assets/images/${name}.svg`)
        ),
      ]);
      if (failed) return;
      world = window.IslandWorld.createWorld();
      navigatorMap = window.IslandNavigation.network(world);
      sim = new window.IslandSimulation.Simulation(world, Math.floor(Math.random() * 2147483647));
      mapImage = map;
      renderer = new IslandRenderer($('scene'), world, terrain);
      renderer.setCar(sim.car);
      updateCarSpeeds();
      ready = true;
      clearTimeout(timeout);
      $('loading').hidden = true;
      $('menu').hidden = false;
      $('start').disabled = false;
      $('start').textContent = 'Start your drive →';
      window.addEventListener('resize', () => renderer.resize());
      last = performance.now();
      requestAnimationFrame(frame);
    } catch {
      clearTimeout(timeout);
      fatal(
        'The island could not load. This game needs WebGL 2 and its complete local assets folder. Try a current browser with hardware acceleration enabled, then reload.'
      );
    }
  }
  boot();
})();
