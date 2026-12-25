import './field.js';
import { animalHeight } from './wildlife.js';
import { fieldMap } from './map.js';
import { lootBox } from './loot.js';
import { hotbar, fullScreen } from './actions.js';
import { gearMenu } from './gear.js';
import { trainingMenu } from './skills.js';
import { roomMenu } from './storage.js';
import { marketMenu } from './trade.js';
import { el, text } from './menu.js';

const { distance, clamp } = globalThis.BellwardField;
const senses = { passive: 'Peaceful', sight: 'Sight', sound: 'Sound', territory: 'Territorial' };
function assessment(target, { me, party }, { creatures, rewardRadius, levels }, rules) {
  const { name } = target;
  const definition = creatures[name];
  const { level } = me;
  const gap = definition.level - level;
  const threat = gap >= 3 ? 'Overwhelming' : gap > 0 ? 'Dangerous' : gap <= -3 ? 'Familiar' : 'Even';
  const range = definition.notice + ' m';
  const cue = {
    passive: 'Fights only if attacked.',
    sight: 'Sees ahead for ' + range + '. Approach from behind or use cover.',
    sound: 'Hears running within ' + range + '. Walk quietly.',
    territory: 'Defends its glade within ' + range + '. When it rears, move beyond the gold ring.'
  }[definition.sense];
  const report = name + ' · ' + threat + ' for your level. ' + cue + ' Drops ' + definition.loot.join(', ') + '.';
  // This is a preview. Actual membership is measured again at the kill.
  const local = party.filter((p) => p.zone === me.zone && distance(p, target) <= rewardRadius);
  const highest = Math.max(0, ...local.map((p) => p.level));
  const share = rules.share(definition.xp, definition.level, highest, local.length);
  const names = local.map((p) => (p.id === me.id ? 'you' : '#' + p.id));
  const inside = local.some((p) => p.id === me.id);
  const amount = inside ? Math.min(share, levels.at(-1) - me.xp[me.job]) : 0;
  const reason = !inside
    ? ' Move closer.'
    : me.level === levels.length
      ? ' Job at level cap.'
      : highest > definition.level
        ? ' Highest nearby job · Lv. ' + highest + '.'
        : '';
  return (
    report +
    ' In EXP and loot range now (' +
    rewardRadius +
    ' m) · ' +
    (names.join(', ') || 'nobody') +
    '. Your share now · ' +
    amount +
    ' EXP.' +
    reason
  );
}
const roles = {
  Sela: 'Bell keeper',
  Orrin: 'Jobs',
  Vey: 'Forge',
  Pell: 'Kite maker',
  Miri: 'Mail sorter',
  Toll: 'Tower keeper',
  Iven: 'Lift rigger',
  Fen: 'Salt cutter',
  Una: 'Lamp keeper',
  Rill: 'Pile driver',
  Anet: 'Trail listener'
};
const setting = (id) => el(id).checked;
const coordinates = (x, y) => 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) translate(-50%,-100%)';

function meter(id, value, max) {
  el(id).max = max;
  el(id).value = value;
}
function line(id, value) {
  const label = el(id).firstElementChild;
  if (label.textContent !== value) label.textContent = value;
}
function stairNote(p) {
  return (
    {
      started: 'Pin the counterweight by Fen in the south.',
      secured: 'Test the cradle lift in the northwest.',
      done: 'Complete · Ride the northwest lift to the Salt vane in the Downs.'
    }[p.stair] ||
    (p.zone === 'stair' ? 'Meet Iven by the east bridge.' : 'Cross the west bridge in Linnet Downs. Meet Iven.')
  );
}

function mereNote(p) {
  if (!p.mere)
    return p.zone === 'mere' ? 'Meet Una by the south road.' : 'Follow the road north out of Stillwood. Meet Una.';
  if (p.mere.done && p.stair === 'done' && p.survey?.returned)
    return 'Complete · The river runs uphill. Ask Toll how this fits with the wind at Salt Stair.';
  if (p.mere.done) return 'Complete · Both lamps show the river running uphill.';
  if (!p.mere.oil) return 'Help defeat a Wax eel in Glassmere. Stay within 12 m for oil.';
  if (p.mere.east && p.mere.north) return 'Return to Una by the south road.';
  if (p.mere.east) return 'Light the north lamp.';
  if (p.mere.north) return 'Light the east lamp.';
  return 'Light the east and north lamps in either order.';
}

function objective(catalog, p) {
  return catalog.story[p.stage][0] + (p.stage === 1 ? ' · ' + p.hares + '/2' : '');
}

export function hud(catalog, scene, command, pendingVote, shortcut, switchSet) {
  const rules = globalThis.BellwardTraining(catalog);
  const bar = hotbar(catalog, shortcut, switchSet);
  const storage = roomMenu(catalog, rules, command);
  const training = trainingMenu(catalog, rules, command, open);
  const pages = {
    ...gearMenu(catalog, rules, command),
    market: marketMenu(catalog, rules, command),
    'skills-page': training['skills-page'],
    'actions-page': training['actions-page'],
    'storage-page': storage.storage
  };
  fullScreen(notify);
  const dialog = el('kit');
  const loot = lootBox(command, notify, pendingVote);
  const survey = fieldMap(el('map'), catalog);
  const vanes = Object.values(catalog.zones).flatMap((z) => z.sites.filter((s) => s.kind === 'vane'));
  const history = [],
    labels = new Map(),
    numbers = [];
  let state,
    site,
    closed,
    considered,
    menu = 'kit-page',
    expires = 0,
    lastMap = 0,
    inventoryKey;
  let raise = 0,
    lastCard;
  const camera = scene.camera;
  const hide = () => dialog.close();
  el('close').onclick = hide;
  el('assess').onclick = () =>
    notify(
      considered
        ? assessment(considered, state, catalog, rules)
        : 'Choose a nearby creature with T or click it to assess it.'
    );
  el('still').checked = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el('adaptive').onchange = el('lightweight').onchange = () => {
    el('adaptive').disabled = setting('lightweight');
    scene.quality(setting('lightweight'), setting('adaptive'));
  };
  scene.reduceMotion(setting('still'));
  el('still').onchange = () => scene.reduceMotion(setting('still'));
  for (const button of document.querySelectorAll('[data-panel]'))
    button.onclick = () => open(button.dataset.panel);
  for (const button of el('commands').querySelectorAll('[data-action]'))
    button.onclick = () => command(button.dataset.action);
  for (const button of el('guide-jump').querySelectorAll('button')) {
    button.onclick = () => {
      const section = el(button.dataset.jump);
      section.focus({ preventScroll: true });
      section.scrollIntoView({ block: 'start' });
    };
  }

  function open(page, slot) {
    if (!state) return;
    if (page === 'actions-page') training.enter(slot);
    el('kit-status').hidden = true;
    menu = page;
    for (const section of dialog.querySelectorAll('section')) section.hidden = section.id !== page;
    for (const button of el('pages').querySelectorAll('[data-panel]')) {
      button.setAttribute('aria-pressed', String(button.dataset.panel === page));
    }
    inventoryKey = null;
    if (page === 'map-page') lastMap = -Infinity;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    refreshMenu();
    if (page === 'loot-page') loot.review();
  }

  function refreshMenu() {
    if (!dialog.open) return;
    const { me: p, party } = state;
    text('purse', p.marks + ' marks · Market');
    el('purse').setAttribute('aria-pressed', String(menu === 'market'));
    if (pages[menu]) {
      // A minute can expire with the pack or forge still open. Refresh costs
      // and totals on an actual inventory change without losing keyboard focus.
      const key = JSON.stringify([
        p.bag,
        p.marks,
        p.trade,
        p.job,
        p.xp,
        p.look,
        p.kit,
        p.pin,
        p.zone,
        site?.name,
        p.storage,
        p.storedGear,
        p.expired,
        p.extra?.total,
        p.extra?.rows?.map((row) => [row.item, row.count]),
        p.survey?.returned,
        p.thread,
        p.fighting,
        menu === 'stats-page' && [p.hp, p.effects]
      ]);
      if (key === inventoryKey) return;
      inventoryKey = key;
      const focus = document.activeElement?.dataset.choice;
      pages[menu](p, site);
      if (focus)
        Array.from(el(menu).querySelectorAll('button'))
          .find((b) => b.dataset.choice === focus)
          ?.focus({ preventScroll: true });
    } else if (menu === 'map-page' && performance.now() - lastMap > 240) {
      lastMap = performance.now();
      const field = catalog.zones[p.zone];
      el('vane-key').hidden = !p.survey || !field.sites.some((s) => s.kind === 'vane');
      el('works-key').hidden = !field.sites.some((s) => s.kind === 'mechanism');
      text('map-title', field.name);
      text('map-position', field.description + ' · North up');
      if (el('routes').dataset.field !== p.zone) {
        el('routes').dataset.field = p.zone;
        el('routes').replaceChildren(
          ...field.sites
            .filter((s) => ['trail', 'inn', 'exit', 'chest'].includes(s.kind))
            .map((s) => {
              const route = document.createElement('li');
              const title = document.createElement('strong');
              title.textContent = s.name;
              const guide = {
                inn: ' · Bell & Reed, south of Sela',
                chest: ' · Personal storage',
                exit: ' · Back outside'
              };
              route.append(
                title,
                guide[s.kind] || (s.to ? ' · Open road' : ' · Closed in this build. ' + s.reason)
              );
              return route;
            })
        );
      }
      survey(state, camera.yaw);
    } else if (menu === 'journal') {
      text(
        'objective',
        objective(catalog, p) +
          (p.thread === 'active'
            ? p.bag.silk
              ? ' · Bring silk to Pell'
              : ' · Find a strand of moth silk for Pell'
            : p.thread === 'done'
              ? ' · Pell’s kite repaired'
              : '')
      );
      text('stair-note', stairNote(p));
      text('mere-note', mereNote(p));
      const journalKey = JSON.stringify(p.survey ?? null);
      if (inventoryKey !== journalKey) {
        inventoryKey = journalKey;
        const record = p.survey;
        const done = record?.heard.length === vanes.length;
        text(
          'survey-status',
          !record
            ? 'Ask Toll about the bell’s shadow near Larkspire’s tower.'
            : record.returned
              ? 'Complete · Toll gave you leather and a larger pack.'
              : done
                ? 'Return to Toll by the tower in Larkspire.'
                : 'Use the brass vanes marked on the map. ' + record.heard.length + '/' + vanes.length + ' heard.'
        );
        const notes = record
          ? vanes.map((s) => {
              const item = document.createElement('li');
              const heard = record.heard.includes(s.id);
              const name = document.createElement('strong');
              name.textContent = (heard ? '✓ ' : '') + s.name;
              item.append(name, ' · ' + (heard ? s.line : s.clue));
              return item;
            })
          : [];
        el('survey-notes').replaceChildren(...notes);
      }
      text(
        'roster',
        party
          .map(
            (a) =>
              (a.id === p.id ? 'You · ' : '') +
              '#' +
              a.id +
              ' · ' +
              a.job +
              ' Lv. ' +
              a.level +
              ' · ' +
              a.hp +
              ' HP · ' +
              catalog.zones[a.zone].name
          )
          .join('\n')
      );
    }
  }

  function notify(message) {
    if (!message) return;
    text('message', message);
    if (dialog.open) {
      text('kit-status', message);
      el('kit-status').hidden = false;
    }
    el('message').hidden = false;
    expires = performance.now() + Math.max(4700, Math.min(11000, message.length * 94));
    if (history[0] === message) return;
    history.unshift(message);
    if (history.length > 12) history.pop();
    el('history').replaceChildren(
      ...history.map((note) => {
        const row = document.createElement('li');
        row.textContent = note;
        return row;
      })
    );
  }

  function update(next, near, target, inRange, replay, locked) {
    if (!state || next.me.message !== state.me.message || replay) notify(next.me.message);
    loot.update(next);
    state = next;
    considered = target;
    site = near;
    const { me: p, party, enemies } = state;
    const zone = catalog.zones[p.zone];
    bar(p, locked);
    storage.update(p);
    const barrier = zone.sites.find((s) => s.reason && distance(p, s) < 5.5);
    if (barrier && barrier !== closed && !replay)
      notify(barrier.reason + ' ' + barrier.name + ' is closed in this build.');
    closed = barrier;
    const danger = enemies.find((e) => e.focus === p.id) || enemies.find((e) => e.watch === p.id);
    const warning = enemies.find((e) => e.pulse && distance(p, e) <= 12);
    el('alert').hidden = !danger && !warning;
    if (warning) {
      text(
        'alert',
        distance(p, warning) <= warning.pulse.radius
          ? warning.name + ' · step outside the gold ring'
          : 'Outside the ring · wait for the bell'
      );
    } else if (danger) {
      const sense = catalog.creatures[danger.name].sense;
      text(
        'alert',
        danger.name +
          (danger.watch === p.id
            ? sense === 'sound'
              ? ' hears you · walk quietly'
              : sense === 'territory'
                ? ' stirs · leave the glade'
                : ' sees you · find cover'
            : danger.phase === 'strike'
              ? ' is attacking you'
              : ' is chasing you')
      );
    }
    text('place', zone.name);
    let task = objective(catalog, p);
    if (p.zone === 'stair') task = p.stair === 'done' ? 'Cradle lift running · Northwest' : stairNote(p);
    if (p.zone === 'mere')
      task = p.mere?.done
        ? 'Both shore lamps lit'
        : p.mere && !p.mere.oil
          ? 'Defeat a Wax eel for lamp oil'
          : mereNote(p);
    text('quest', task);
    text('job', p.job);
    text('level', 'Lv. ' + p.level);
    text('weapon', catalog.equipment[p.kit.outfit.weapon].name);
    text('party', 'Company ' + party.length + '/8');
    text('stats', p.hp + ' / ' + p.maxHp);
    const { earned, needed } = rules.progress(p.xp[p.job]);
    text('xp', needed ? earned + ' / ' + needed : 'Max');
    meter('health', p.hp, p.maxHp);
    meter('experience', needed ? earned : 1, needed || 1);
    line(
      'interact',
      !site
        ? p.zone === 'room'
          ? 'Storage'
          : 'Use'
        : site.kind === 'node'
          ? 'Gather ' + site.name
          : site.kind === 'vane'
            ? 'Sound vane'
            : p.trade
              ? 'Trade · ' + site.name
              : site.name
    );
    line(
      'attack',
      p.target !== null
        ? target && target.id !== p.target
          ? 'Retarget'
          : 'Disengage'
        : inRange
          ? 'Strike'
          : 'Attack'
    );
    text('turn-label', locked ? 'Release' : 'Lock on');
    el('turn').setAttribute('aria-pressed', String(locked));
    el('foe').classList.toggle('locked', locked);
    const suggest =
      (site || p.zone === 'room') && !danger && p.target === null
        ? 'interact'
        : inRange || p.target !== null
          ? 'attack'
          : null;
    for (const key of ['interact', 'attack']) el(key).classList.toggle('suggest', key === suggest);
    el('foe').hidden = !target;
    el('foe').dataset.target = target?.key || '';
    if (target) {
      const def = catalog.creatures[target.name];
      const mood =
        target.phase === 'notice'
          ? 'Alert'
          : target.focus
            ? 'Fighting ' + (target.focus === p.id ? 'you' : '#' + target.focus)
            : senses[def.sense];
      text('enemy-name', target.name);
      text('resonance', target.opening ? 'Resonance · ' + target.opening + 's' : '');
      el('resonance').hidden = !target.opening;
      text('enemy-level', 'Lv. ' + def.level);
      meter('enemy-health', target.hp, def.hp);
      const metres = distance(p, target).toFixed(1) + ' m';
      text(
        'range',
        target.pulse
          ? 'Braced ' +
              Math.ceil(target.pulse.ms / 1000) +
              's · ' +
              metres +
              ' · ring ' +
              target.pulse.radius +
              ' m'
          : mood + ' · ' + metres + (inRange ? ' · in reach' : ' · reach ' + p.reach + ' m')
      );
      el('foe').classList.toggle('alert', !!target.watch || !!target.focus);
    }
    refreshMenu();
  }

  function report(event, data, height, delay) {
    if (setting('still') || numbers.length > 10) return;
    const node = document.createElement('span');
    const heal = event.action === 'drink' || event.action === 'heal';
    node.textContent = (heal ? '+' : '−') + event.amount;
    node.className = 'number' + (heal ? ' heal' : typeof event.source === 'string' ? ' hurt' : '');
    el('labels').append(node);
    const overlap = numbers.filter((n) => n.data.key === data.key && n.data.id === data.id).length;
    numbers.push({
      node,
      data,
      height,
      side: overlap % 2 === 0 ? 1 : -1,
      birth: performance.now() + delay * 1000
    });
  }

  function frame(target, walk, now) {
    const { me, people, party } = state;
    if (document.body.classList.contains('clear-view')) return;
    const bearing = Math.round((camera.yaw * 4) / Math.PI);
    text('north', ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][(bearing + 8) % 8]);
    el('needle').style.transform = 'rotate(' + -camera.yaw + 'rad)';
    el('pace').hidden = !walk;
    if (now > expires) el('message').hidden = el('kit-status').hidden = true;
    const notices = el('notices').getBoundingClientRect();
    if (target) {
      const point = scene.project(target, animalHeight[target.name] + (target.name === 'Tuft hare' ? 0.21 : 0.12));
      const card = el('foe');
      const heroSpot = scene.project(me, 1.07);
      const crown = scene.project(me, 1.91);
      const obscured =
        point &&
        heroSpot &&
        crown &&
        point.y > crown.y - 12 &&
        Math.abs(point.x - heroSpot.x) < Math.max(35, 0.58 * (heroSpot.y - crown.y));
      const locked = card.classList.contains('locked');
      if (!point) {
        const angle = Math.atan2(target.x - me.x, me.z - target.z) - camera.yaw;
        const side = Math.sin(angle);
        text('turn-direction', Math.cos(angle) < -0.85 ? 'Behind you' : side > 0 ? 'Right ↗' : '↖ Left');
      } else text('turn-direction', locked ? '◆ Locked' : obscured ? '↻' : '◇ Free');
      const w = card.offsetWidth / 2;
      let x = point ? point.x : innerWidth / 2;
      if (heroSpot && point && innerWidth > 680) {
        const gap = Math.min(0.286 * innerWidth, w + innerHeight * 0.31);
        if (point.x >= heroSpot.x) x = Math.max(x, Math.min(heroSpot.x + gap, x + w * 1.08));
        else x = Math.min(x, heroSpot.x - w - 62);
      }
      // Give both rearing antlers and outstretched wings room beside the card.
      if (
        point &&
        (target.name === 'Mill kite' || target.name === 'Hollow Hart') &&
        point.y < innerHeight * 0.39
      ) {
        const offset = w + Math.min(130, innerHeight * 0.129);
        x = point.x + (point.x + offset + w < innerWidth - 6 ? offset : -offset);
      }
      x = clamp(x, w + 6, innerWidth - w - 6);
      const below = x + w > notices.left && x - w < notices.right && notices.height ? notices.bottom + 8 : 0;
      // Leave the field commands reachable even with loot and storage
      // warnings open, especially with a two-row bar and touch input.
      let bottom = innerHeight - 12;
      for (const id of ['hotbar', 'overflow-warning', 'pace', 'stick', 'touch', 'character', 'commands']) {
        const rect = el(id).getBoundingClientRect();
        if (rect.height && x + w >= rect.left && x - w <= rect.right) bottom = Math.min(bottom, rect.top - 8);
      }
      const limit = Math.min(bottom, Math.max(79, below) + card.offsetHeight);
      let y = point
        ? clamp(point.y, limit, bottom)
        : clamp(innerHeight - (innerWidth < 760 ? 203 : 151), limit, bottom);
      // An archer often sees a companion between the lens and the target.
      // Leave room for their name and attack. Ease back as they move away.
      let lift = obscured && innerWidth <= 680 ? Math.max(0, y - crown.y + 8) : 0;
      if (point && innerHeight > 490)
        for (const ally of party) {
          if (ally.id === me.id || ally.zone !== me.zone || ally.x === undefined) continue;
          const head = scene.project(ally, 2.04);
          if (!head || head.y > y + 19 || Math.abs(head.x - x) > w + 38) continue;
          const foot = scene.project(ally, 0);
          if (foot && foot.y < y - card.offsetHeight - 6) continue;
          lift = Math.max(lift, Math.min(y - head.y + 25, y - limit, innerHeight * 0.24));
        }
      const elapsed = lastCard?.key === target.key ? (now - lastCard.at) / 1000 : 1;
      lastCard = { key: target.key, at: now };
      raise = setting('still') ? lift : lift + (raise - lift) * Math.exp(-elapsed * (lift > raise ? 22 : 9));
      y = Math.max(limit, y - raise);
      const lead = el('leader');
      lead.hidden = !point || point.y - y < 27;
      if (!lead.hidden) {
        const dx = point.x - x,
          dy = point.y - y;
        lead.style.height = Math.round(Math.hypot(dx, dy)) + 'px';
        lead.style.transform = 'rotate(' + Math.atan2(-dx, dy) + 'rad)';
      }
      card.style.transform = coordinates(x, y);
    }
    for (const label of labels.values()) label.hidden = true;
    const placed = [];
    function mark(o, caption, height, kind) {
      const point = scene.project(o, height);
      if (!point || point.y < 89 || point.y > innerHeight - 40) return;
      // In a short landscape viewport the dialogue can cover the speaker's
      // nameplate. Suppress the duplicate label while that line is visible.
      const halfWidth = caption.length * 4.5 + 3;
      let y = point.y;
      // Residents and fittings take priority. Stack from the previous
      // label's top edge so a sloping bank doesn't waste a whole row.
      if (kind === 'friend') {
        const overlaps = (tag) =>
          Math.abs(point.x - tag.x) < halfWidth + tag.halfWidth && Math.abs(y - tag.y) < 23;
        for (let hit = placed.find(overlaps); hit; hit = placed.find(overlaps)) {
          y = hit.y - 24;
          if (y < 89 || point.y - y > 72) return;
        }
      }
      if (
        notices.height &&
        y > notices.top - 3 &&
        y < notices.bottom + 24 &&
        point.x + halfWidth > notices.left &&
        point.x - halfWidth < notices.right
      )
        return;
      const key = o.name || o.id;
      if (!labels.has(key)) {
        const span = document.createElement('span');
        labels.set(key, span);
        el('labels').append(span);
      }
      const label = labels.get(key);
      label.className = 'marker ' + kind;
      label.hidden = false;
      if (label.textContent !== caption) label.textContent = caption;
      placed.push({ x: point.x, y, halfWidth });
      label.style.transform = coordinates(point.x, y);
    }
    for (const person of people)
      if (distance(person, me) < 10) {
        const chosen = site?.name === person.name;
        const merchant = catalog.merchants[person.name];
        const title = merchant ? (chosen ? merchant.role : 'Shop') : chosen && roles[person.name];
        mark(person, person.name + (title ? ' · ' + title : ''), 1.96, chosen ? 'active' : '');
      }
    for (const door of catalog.zones[me.zone].sites) {
      if (!['inn', 'chest', 'exit'].includes(door.kind) || distance(door, me) > 18) continue;
      mark(
        door,
        door.name + (door.kind === 'inn' ? ' · Bell & Reed' : ''),
        door.kind === 'chest' ? 1.5 : 2.55,
        door === site ? 'active' : ''
      );
    }
    if (site?.kind === 'node') mark(site, 'Gather ' + site.name, 1.47, 'active');
    for (const s of catalog.zones[me.zone].sites) {
      if (!['trail', 'mechanism'].includes(s.kind) || distance(me, s) > 13) continue;
      mark(s, s.name, s.kind === 'trail' ? 2.1 : 3.1, site === s ? 'active' : '');
    }
    for (const vane of vanes) {
      if (!catalog.zones[me.zone].sites.includes(vane) || distance(me, vane) > 9) continue;
      const heard = me.survey?.heard.includes(vane.id);
      const post = catalog.zones[me.zone].solids.find((s) => s.id === vane.id);
      mark(post, (heard ? '✓ ' : '') + vane.name, 2.41, site?.id === vane.id ? 'active' : '');
    }
    for (const member of party)
      if (member.id !== me.id && member.x !== undefined && me.zone === member.zone && distance(me, member) < 18) {
        mark(member, '#' + member.id + ' ' + member.job, 2.01, 'friend');
      }
    for (let i = numbers.length - 1; i >= 0; i--) {
      const { node, data, height, side, birth } = numbers[i];
      const age = (now - birth) / 830;
      if (age >= 1) {
        numbers.splice(i, 1);
        node.remove();
        continue;
      }
      const point = scene.project(data, height * 0.49);
      node.hidden = age < 0 || !point;
      if (node.hidden) continue;
      node.style.transform = coordinates(point.x + (48 + age * 20) * side, point.y - age * 29);
      node.style.opacity = String(Math.min(1, (1 - age) * 3));
    }
  }
  return { frame, open, update, report, notify };
}
