import './field.js';
import { makeScene } from './scene.js';
import { controls } from './controls.js';
import { animalHeight } from './wildlife.js';
import { hud } from './hud.js';
import { fieldSound } from './sound.js';
import { connection, request } from './connection.js';

const { interaction, distance, clearLine, targetRange } = globalThis.BellwardField;
const el = (id) => document.getElementById(id);
const MAX_QUEUED = 4;
const POLL_MS = 125;
const csrf = document.querySelector('[name="csrf-token"]').content;
const wait = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

let stopped = false,
  sound;
function fail(message) {
  if (stopped) return;
  stopped = true;
  sound?.stop();
  document.body.classList.remove('clear-view');
  el('kit').close();
  el('connection').hidden = true;
  el('hud').hidden = true;
  el('loading').hidden = false;
  el('retry').hidden = false;
  el('load-status').textContent = message;
}
el('retry').onclick = () => location.reload();
el('world').addEventListener('webglcontextlost', () => fail('The graphics context closed. Reconnect to resume.'));

function residents(state, zone) {
  return [...zone.sites.filter((s) => s.kind !== 'npc'), ...state.people.map((p) => ({ ...p, kind: 'npc' }))];
}

async function start() {
  const link = connection();
  let catalog;
  while (!catalog && !stopped) {
    const result = await request('catalog');
    if (stopped) return;
    if (result.fatal) return fail(result.fatal);
    if (result.retry) await wait(link.retry(result));
    else {
      catalog = result.data;
      link.success();
    }
  }
  if (stopped) return;
  const scene = await makeScene(el('world'), catalog);
  let state,
    selected = null,
    pinned = null,
    locked = false,
    prior = 0;
  const queue = [];
  function pendingVote(id) {
    return queue.find((entry) => entry.drop === id)?.action || (queue.length >= MAX_QUEUED ? 'busy' : null);
  }
  const ui = hud(catalog, scene, command, pendingVote, shortcut, switchSet);
  sound = fieldSound(ui.notify);
  const input = controls(scene.camera, {
    open: ui.open,
    command,
    point,
    cycle,
    clear: () => choose(null),
    face,
    shortcut,
    switchSet,
    focus: () =>
      locked &&
      selected && {
        me: state.me,
        target: selected,
        space: catalog.creatures[selected.name].space
      }
  });

  function switchSet(delta) {
    if (!state) return;
    const current = queue.findLast((e) => e.action === 'selectSet')?.set ?? state.me.kit.index;
    command('selectSet', { set: (current + delta + catalog.actionSets) % catalog.actionSets });
  }

  function shortcut(slot) {
    if (!state) return;
    const { kit } = state.me;
    const index = queue.findLast((e) => e.action === 'selectSet')?.set ?? kit.index;
    const key = kit.sets[index][slot];
    if (!key) return ui.open('actions-page', slot);
    if (key === 'target') return cycle();
    if (key === 'lock') return face();
    if (key === 'assess') return el('assess').click();
    const page = { map: 'map-page', journal: 'journal', gear: 'kit-page', stats: 'stats-page', loot: 'loot-page' }[
      key
    ];
    if (page) return ui.open(page);
    command(key);
  }

  function command(action, data = {}) {
    if (stopped || !state || link.retrying) return;
    if (queue.length >= MAX_QUEUED) return ui.notify('Wait for the previous actions.');
    const entry = { action, ...data };
    if (entry.drop && queue.some((e) => e.drop === entry.drop)) return;
    const { me } = state;
    if (action === 'use' && me.trade) ui.open('market');
    if (entry.ticket && queue.some((e) => e.ticket === entry.ticket)) return;
    if (selected && (action === 'attack' || Object.hasOwn(me.cooldowns, action))) entry.target = selected.key;
    if (action === 'use' && me.zone === 'room' && interaction(me, catalog.zones.room.sites)?.kind !== 'exit') {
      return ui.open('storage-page');
    }
    queue.push(entry);
    if (entry.drop) refresh();
  }

  function discardLocalActions() {
    // Votes refer to a specific drop across fields. Keep an explicit choice
    // even if the player backgrounds the tab before the next send.
    for (let i = queue.length - 1; i >= 0; i--) if (!queue[i].drop) queue.splice(i, 1);
  }

  function candidates() {
    const { me, enemies } = state;
    const zone = catalog.zones[me.zone];
    return enemies
      .filter((e) => e.phase !== 'return' && distance(e, me) <= targetRange && clearLine(zone, me, e))
      .sort((a, b) => distance(me, a) - distance(me, b));
  }

  function point(x, y) {
    if (!state) return;
    let best = null,
      d = 55;
    for (const e of candidates()) {
      const p = scene.project(e, animalHeight[e.name] * 0.66);
      if (!p) continue;
      const r = Math.hypot(x - p.x, y - p.y);
      if (r < d) {
        d = r;
        best = e;
      }
    }
    choose(best?.key);
  }

  function cycle(delta = 1) {
    if (!state) return;
    const possible = candidates();
    if (!possible.length) return ui.notify('No creature in sight within 24 m.');
    // Once a target is chosen, order by stable spawn number. Two moving
    // creatures changing places must not trap a player cycling through them.
    if (!selected) return choose(possible[0].key);
    possible.sort((a, b) => a.id - b.id);
    const i = possible.findIndex((e) => e.key === selected.key);
    choose(possible[(i + delta + possible.length) % possible.length].key);
  }

  function face() {
    if (!state) return;
    if (locked) {
      locked = false;
      return refresh();
    }
    const target = selected || candidates()[0];
    if (!target) return ui.notify('No creature in sight within 24 m.');
    locked = true;
    choose(target.key);
  }

  function choose(key) {
    if (!state) return;
    if (!key) locked = false;
    pinned = key;
    refresh();
  }

  function refresh(replay = false) {
    const { me, enemies } = state;
    const zone = catalog.zones[me.zone];
    const near = interaction(me, residents(state, zone));
    const possible = candidates();
    const specific =
      enemies.find((e) => e.key === pinned && e.id === me.target) || possible.find((e) => e.key === pinned);
    if (!specific) {
      pinned = null;
      locked = false;
    }
    const direct = possible.find((e) => e.focus === me.id || e.watch === me.id);
    const attack = enemies.find((e) => e.id === me.target);
    selected =
      specific || attack || direct || (near?.kind !== 'npc' ? possible.find((e) => distance(me, e) <= 12) : null);
    const inRange = selected && distance(me, selected) <= me.reach && clearLine(zone, me, selected);
    ui.update(state, near, selected, inRange, replay, locked);
  }

  function draw(time) {
    if (stopped) return;
    if (state) {
      const dt = Math.min(0.14, Math.max(0.001, (time - prior) / 1000));
      prior = time;
      input.rotate(dt);
      const motion = link.retrying ? { x: 0, z: 0, walk: false } : input.motion();
      const foot = scene.frame(state, motion, selected, dt, time, locked);
      sound.frame(foot, scene.camera.yaw, motion.walk);
      ui.frame(selected, motion.walk, time);
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);

  // One in-flight poll. Never resend an action with an uncertain outcome.
  const trips = [];
  let paced = 0,
    interruptedAction = false;
  while (!stopped) {
    if (document.hidden) {
      discardLocalActions();
      if (!queue.length) {
        trips.length = 0;
        await wait(350);
        continue;
      }
    }
    // A decision stays in the queue until the server acknowledges it, even
    // while the previous snapshot is being displayed and on a paced retry.
    const next = queue[0] || { action: '' };
    const sentAt = performance.now();
    const motion = document.hidden || link.retrying ? { x: 0, z: 0 } : input.motion();
    const response = await request('play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, 'X-Bellward-Epoch': catalog.epoch },
      body: JSON.stringify({ ...motion, ...next })
    });
    if (stopped) return;
    if (response.status === 429 && !response.delay && !link.retrying && ++paced <= 2) {
      trips.length = 0;
      await wait(180);
      continue;
    }
    paced = 0;
    if (response.retry) {
      // The server may have acted before its reply was interrupted. Drop
      // even queued votes and trades, then read back the authoritative state.
      if (next.action || queue.length) interruptedAction = true;
      queue.length = 0;
      trips.length = 0;
      input.release();
      await wait(link.retry(response));
      continue;
    }
    if (response.status === 404 && next.drop) {
      queue.shift();
      ui.notify('That item is no longer in the loot box.');
      // A delayed vote may only just have reached the server.
      trips.length = 0;
      await wait(POLL_MS);
      continue;
    }
    if (response.fatal) return fail(response.fatal);
    const trip = performance.now() - sentAt;
    const update = response.data;
    if (link.retrying) input.release();
    link.success(trip);
    if (next.action && queue[0] === next) queue.shift();
    if (update.me.restarted) {
      queue.length = 0;
      input.release();
      el('kit').close();
      locked = false;
      pinned = null;
    }
    if (state && state.me.zone !== update.me.zone) {
      pinned = null;
      locked = false;
      if (state.me.zone === 'court' || update.me.zone === 'court') {
        el('kit').close();
        scene.camera.reset(update.me.zone === 'court' ? 0 : Math.PI);
        if (update.me.zone === 'court') scene.camera.turn(0, -0.17);
      }
      if (state.me.zone === 'room' || update.me.zone === 'room') {
        el('kit').close();
        scene.camera.reset(update.me.zone === 'room' || update.me.zone === 'rookfast' ? 0 : Math.PI);
      }
      discardLocalActions();
    }
    if (next.action === 'attack') {
      const foe = update.enemies.find((e) => e.id === update.me.target);
      if (!foe) locked = false;
      else if (!next.target || next.target === foe.key) {
        pinned = foe.key;
        locked = true;
      }
    }
    state = update;
    sound.receive(state);
    scene.receive(state, ui.report, sound.cue);
    refresh(!!next.action && !next.drop);
    if (interruptedAction) {
      ui.notify('Reconnected. Check the latest result in your kit before repeating an action.');
      interruptedAction = false;
    }
    el('loading').hidden = true;
    el('hud').hidden = false;
    // Offset sustained transit time. A short burst of expensive joins or
    // rendering work must not make a local client race the server's pace.
    trips.push(trip);
    if (trips.length > 6) trips.shift();
    const credit = trips.length === 6 ? Math.min(...trips) : 0;
    await wait(Math.max(8, POLL_MS - credit));
  }
}

start().catch(() => fail('Could not display the world. Check game assets and WebGL 2 support, then reconnect.'));
