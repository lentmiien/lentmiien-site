import { PAINTS, STAGES, PLANES, TRAILS, COSTS, POWERS, MEDALS, balance, gems, gemCount, unlocked } from './progress.mjs';
import { SILVER, GOLD, RINGS } from './flight.mjs';

export const $ = id => document.getElementById(id);
export const number = value => value.toLocaleString('en-US');

export function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + id);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

function element(tag, className, ...items) {
  const node = document.createElement(tag);
  node.className = className;
  node.append(...items);
  return node;
}

const line = (...items) => element('div', 'line', ...items);
const gold = text => element('strong', '', text);
const info = text => element('small', '', text);
const detail = (title, text) => element('div', 'detail', title, info(text));
const row = (art, title, text) => element('div', 'row', icon(art), detail(title, text));

function stats(...values) {
  return element('div', 'stats', ...values.map(([key, n]) =>
    element('div', '', gold(number(n)), info(key))));
}

function button(label, run, className = '') {
  const btn = element('button', className, label);
  btn.onclick = run;
  return btn;
}

export function setupMenu(progress, audio, redraw, play, resume) {
  const data = progress.data;
  const panel = $('panel');
  const body = $('contents');
  const actions = $('actions');
  const close = () => panel.close();
  let cancel;

  function open(title, onCancel = close) {
    cancel = onCancel;
    $('heading').textContent = title;
    body.replaceChildren();
    actions.replaceChildren();
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }

  $('close').onclick = () => cancel();
  panel.oncancel = event => {
    event.preventDefault();
    cancel();
  };

  function choose(key, id) {
    data[key] = id;
    progress.save();
    audio.play('select');
    close();
    refresh();
  }

  const colors = ['Cherry', 'Honey', 'Mint', 'Ocean', 'Grape', 'Berry'];
  PAINTS.forEach((paint, index) => {
    const btn = button(icon('check'), () => choose('paint', paint), 'paint');
    btn.style.setProperty('--color', paint);
    btn.setAttribute('aria-label', colors[index]);
    $('paints').append(btn);
  });

  function refresh() {
    const stage = STAGES.find(s => s.id === data.stage);
    $('islandArt').setAttribute('href', '#' + stage.id);
    $('destination').textContent = stage.name;
    $('bank').textContent = number(balance(data));
    $('gems').textContent = gems(data);
    [...$('paints').children].forEach((btn, i) => btn.setAttribute('aria-pressed', PAINTS[i] === data.paint));
    redraw();
  }

  function goal(item) {
    if (item.gems) return item.gems + ' gems';
    if (item.gold) return item.gold === 1 ? '1 gold medal' : 'Gold on all 3';
    return number(item.points) + ' pts';
  }

  function option(key, item, art, title, className) {
    const available = unlocked(item, data);
    const btn = button(art, () => choose(key, item.id), className);
    btn.disabled = !available;
    btn.setAttribute('aria-pressed', data[key] === item.id);
    btn.append(title);
    if (className === 'choice') {
      btn.append(info(available ? data[key] === item.id ? 'Equipped' : 'Choose' : goal(item)));
    } else if (!available || item.id === data.stage) btn.append(icon(available ? 'check' : 'lock'));
    return btn;
  }

  $('islands').onclick = () => {
    open('Choose an island');
    for (const stage of STAGES) {
      const r = data.records[stage.id];
      const status = unlocked(stage, data) ? gemCount(r.gems) + '/7 gems · ' + MEDALS[r.medal] : goal(stage);
      body.append(option('stage', stage, icon(stage.id), detail(stage.name, status), 'row'));
    }
    body.append(line('Lifetime score', gold(number(data.points))));
  };

  $('hangar').onclick = () => {
    open('Hangar');
    const planes = element('div', 'choices');
    const trails = element('div', 'choices');
    for (const plane of PLANES) {
      planes.append(option('plane', plane, icon(plane.id), plane.name, 'choice'));
    }
    for (const trail of TRAILS) {
      const sample = document.createElement('i');
      sample.style.background = 'linear-gradient(' + trail.colors.join(',') + ')';
      trails.append(option('trail', trail, sample, trail.name, 'choice'));
    }
    body.append(planes, element('h3', '', 'Wing trails'), trails,
      line(gold(number(data.points)), 'pts', icon('gem'), gems(data) + '/21'));
  };

  function shop() {
    open('Upgrades');
    body.append(line(icon('star'), gold(number(balance(data))), 'stars to spend'));
    for (const [key, power] of Object.entries(POWERS)) {
      const level = data.levels[key], cost = COSTS[level];
      const duration = power.duration + level * 2;
      const text = cost ? duration + 's → ' + (duration + 2) + 's' : duration + 's';
      const entry = row(key, power.name, 'Level ' + (level + 1) + ' · ' + text);
      const buy = button(cost ? icon('star') : 'Max', () => {
        if (progress.upgrade(key)) {
          audio.play('gem');
          refresh();
          shop();
        }
      }, cost && balance(data) >= cost ? 'primary' : '');
      buy.disabled = !cost || balance(data) < cost;
      if (cost) buy.append(String(cost));
      buy.setAttribute('aria-label', cost ? 'Upgrade ' + power.name + ' for ' + cost + ' stars' : power.name + ' maxed');
      entry.append(buy);
      body.append(entry);
    }
    body.append(info('Upgrades last for every flight on this browser.'));
  }
  $('upgrades').onclick = shop;

  $('records').onclick = () => {
    open('Flight log');
    body.append(stats(['Points', data.points], ['Stars earned', data.stars], ['Finishes', data.flights]));
    for (const stage of STAGES) {
      const r = data.records[stage.id];
      const text = unlocked(stage, data) ? MEDALS[r.medal] + ' · ' + r.spins + (r.spins === 1 ? ' spin · ' : ' spins · ') +
        gemCount(r.gems) + '/7 gems' : 'Unlock at ' + goal(stage);
      const entry = row(stage.id, stage.name, text);
      entry.append(gold(number(r.best)));
      body.append(entry);
    }
    body.append(info(progress.persistent ? 'Best scores and prizes are saved in this browser.' :
      'Storage is unavailable. Progress lasts until you reload.'));
  };

  $('help').onclick = () => {
    open('How to play');
    body.append(
      row('plane', 'Just press Fly!', 'Your plane follows the rings all the way to the finish.'),
      row('gem', 'Steer for gems', 'Drag anywhere or use the arrows or WASD. Follow the gem arrow, then let go.'),
      row('spin', 'Spin through a ring', 'Tap Spin or press Space when it lights up. Spins also pop nearby balloons.'),
      row('cup', 'Win a medal', 'Finish for bronze. Spin through ' + SILVER + ' rings for silver or ' + GOLD + ' for gold.'),
      row('gift', 'Collect power-ups', 'Rockets speed you up, magnets pull in stars and balloons, and a crown doubles points.'),
      row('star', 'Keep your prizes', 'Spend stars on upgrades. Points, gems and gold medals unlock planes, islands and trails.'),
    );
    actions.append(button('Got it', close, 'primary'));
  };

  function flightPanel(flight) {
    const done = flight.finished;
    const home = () => {
      close();
      refresh();
    };
    open(done ? 'Great flying!' : 'Paused', done ? home : resume);
    if (done) {
      const award = line(icon('medal'), MEDALS[flight.medal] + ' medal');
      award.dataset.medal = flight.medal;
      award.classList.add('win');
      body.append(award);
    }
    body.append(
      stats(['Points', flight.score], ['Stars', flight.stars], ['Balloons', flight.pops]),
      line(icon('ring'), flight.hoops + '/' + RINGS, icon('spin'), flight.spins + (flight.spins === 1 ? ' spin' : ' spins'),
        icon('gem'), gemCount(flight.gems) + '/7'),
    );
    const prizes = progress.prizes();
    if (prizes.length) {
      const prize = line(icon('gift'), 'Unlocked ' + prizes.map(item => item.name).join(' · '));
      prize.classList.add('prize');
      body.append(prize);
    }
    if (!done) {
      body.append(row('plane', 'Steer or relax', 'Drag or use arrow keys. Release to follow the rings.'),
        row('spin', 'Spin through rings', 'Tap Spin or press Space when the button glows.'));
    }
    if (flight.spins < GOLD) {
      const silver = flight.spins < SILVER;
      body.append(line('Spin through', gold((silver ? SILVER : GOLD) + ' rings'), silver ? 'for silver' : 'for gold'));
    }
    if (!progress.persistent) body.append(info('Progress is in memory until you reload.'));
    actions.append(button(done ? 'Home' : 'End flight', home),
      button(done ? 'Fly again' : 'Resume', done ? play : resume, 'primary'));
  }

  $('play').onclick = play;
  return { refresh, flightPanel };
}
