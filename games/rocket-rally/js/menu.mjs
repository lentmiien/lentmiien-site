import { STAGES } from './stages.mjs';
import { COURSES, GEMS_PER_STAGE, MEDALS, TRAILS, gemCount, lapText, medal, totalGems, trailProgress } from './challenges.mjs';
import { CARS } from './cars.mjs';
import { POWERS, powerStats, statText, upgradeCost } from './powers.mjs';
import { availableStars, selected } from './progress.mjs';

const $ = id => document.getElementById(id);
const format = new Intl.NumberFormat('en-US').format;
const starCount = n => format(n) + (n === 1 ? ' star' : ' stars');

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function icon(id) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', '#' + id);
  svg.setAttribute('aria-hidden', 'true');
  svg.append(use);
  return svg;
}

// Match the driver's view of the map at the starting line (+Z up).
function drawCourse(course, track) {
  const ctx = $('courseMap').getContext('2d');
  const size = ctx.canvas.width;
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(-size / 296, -size / 296);
  ctx.drawImage(track, -148, -148, 296, 296);
  ctx.fillStyle = '#10173880';
  ctx.fillRect(-148, -148, 296, 296);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...course.gates.at(-1));
  for (const gate of course.gates) ctx.lineTo(...gate);
  ctx.strokeStyle = '#182044';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#fffce6';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const [i, [x, z]] of course.gates.entries()) {
    ctx.beginPath();
    ctx.arc(x, z, 9, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 ? '#ffd239' : '#9beeff';
    ctx.fill();
    ctx.strokeStyle = '#182044';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(13, -67);
  ctx.lineTo(0, -62);
  ctx.lineTo(-13, -67);
  ctx.closePath();
  ctx.fillStyle = '#ff7436';
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function setupMenu(progress, preview, sound, track) {
  function refresh() {
    const { points, car, stage, paint } = progress.data;
    const park = selected(STAGES, stage, points);
    $('stageName').textContent = park.name;
    $('carName').textContent = selected(CARS, car, points).name;
    $('carIcon').setAttribute('href', '#' + car + 'Icon');
    $('balance').textContent = starCount(availableStars(progress.data));
    $('gemTotal').textContent = totalGems(progress.data.records) + '/' + STAGES.length * GEMS_PER_STAGE;
    $('lifetime').textContent = format(points) + ' pts';
    for (const button of document.querySelectorAll('[data-paint]')) {
      button.setAttribute('aria-pressed', String(button.dataset.paint === paint));
    }
    preview(park, car, paint);
  }

  function choose(kind, id) {
    if (progress.choose(kind, id)) {
      sound.unlock();
      sound.play('paint');
    }
    $('picker').close();
    $('trails').close();
    refresh();
  }

  function picker(kind, options) {
    const { points } = progress.data;
    $('pickTitle').textContent = kind === 'stage' ? 'Pick a stage' : 'Pick a car';
    const next = options.find(o => o.unlock > points);
    const goal = next ? format(next.unlock - points) + ' to ' + next.name : 'All unlocked!';
    $('pickPoints').textContent = format(points) + ' pts · ' + goal;
    $('nextPrize').hidden = !next;
    if (next) {
      $('nextPrize').max = next.unlock;
      $('nextPrize').value = points;
    }
    $('choices').replaceChildren();
    for (const { id, name, unlock } of options) {
      const button = element('button');
      const title = element('span', name);
      if (kind === 'stage' && points >= unlock) {
        const { gems, lap } = progress.data.records[id];
        const details = element('small');
        details.append(icon('gemIcon'), gemCount(gems) + '/' + GEMS_PER_STAGE);
        if (lap) details.append(' · ' + MEDALS[medal(id, lap)]);
        title.append(details);
      }
      button.append(icon(id + 'Icon'), title);
      if (points < unlock) {
        button.disabled = true;
        const lock = element('small');
        lock.append(icon('lock'), format(unlock) + ' pts');
        button.append(lock);
      } else {
        const active = progress.data[kind] === id;
        button.setAttribute('aria-pressed', String(active));
        button.append(element('small', active ? '✓ Picked' : 'Pick'));
        button.addEventListener('click', () => choose(kind, id));
      }
      $('choices').append(button);
    }
    $('picker').showModal();
    $('picker').scrollTop = 0;
  }

  function shop() {
    const stars = availableStars(progress.data);
    $('wallet').textContent = starCount(stars) + ' to spend';
    $('levels').replaceChildren();
    for (const [key, power] of Object.entries(POWERS)) {
      const level = progress.data.levels[key];
      const cost = upgradeCost(level);
      const row = element('div');
      const info = element('div', power.name + ' · Lv ' + (level + 1));
      const stats = powerStats(key, level);
      const next = powerStats(key, level + 1);
      info.append(element('small', stats.description + ' · ' + statText(stats.duration) + 's'));
      info.append(element('small', '↑ ' + next.description + ' · ' + statText(next.duration) + 's'));
      const button = element('button');
      button.dataset.power = key;
      button.disabled = stars < cost;
      button.setAttribute('aria-label', power.name + ' upgrade for ' + starCount(cost));
      button.append('↑ ' + format(cost), icon('star'));
      button.addEventListener('click', () => {
        if (progress.upgrade(key)) {
          sound.unlock();
          sound.play('power');
        }
        shop();
        refresh();
        const next = $('levels').querySelector('[data-power="' + key + '"]');
        (next.disabled ? $('shop').querySelector('[data-close]') : next).focus({ preventScroll: true });
      });
      row.append($(key).firstElementChild.cloneNode(true), info, button);
      $('levels').append(row);
    }
  }

  $('prizes').addEventListener('click', () => {
    const { records, trail } = progress.data;
    $('swatches').replaceChildren();
    for (const option of TRAILS) {
      const { unlocked, label } = trailProgress(option, records);
      const button = element('button');
      const colours = element('span');
      colours.className = 'ribbon';
      for (const color of option.colors) {
        const stripe = element('span');
        stripe.style.backgroundColor = '#' + color.toString(16).padStart(6, '0');
        colours.append(stripe);
      }
      const title = element('span', option.name);
      title.append(element('small', label));
      button.append(colours, title);
      button.disabled = !unlocked;
      button.setAttribute('aria-pressed', String(option.id === trail));
      button.append(unlocked ? element('small', option.id === trail ? '✓ Picked' : 'Pick') : icon('lock'));
      button.addEventListener('click', () => choose('trail', option.id));
      $('swatches').append(button);
    }
    $('trails').showModal();
    $('trails').scrollTop = 0;
  });
  $('rings').addEventListener('click', () => {
    const { stage, records, points } = progress.data;
    const course = COURSES[stage];
    const { lap } = records[stage];
    $('raceStage').textContent = selected(STAGES, stage, points).name + ' · ' + course.gates.length + ' rings';
    $('silverTime').textContent = course.silver + 's';
    $('goldTime').textContent = course.gold + 's';
    $('personalBest').textContent = lap ? 'Best lap ' + lapText(lap) + ' · ' + MEDALS[medal(stage, lap)] : '';
    drawCourse(course, track());
    $('race').showModal();
    $('race').scrollTop = 0;
  });
  $('stage').addEventListener('click', () => picker('stage', STAGES));
  $('car').addEventListener('click', () => picker('car', CARS));
  $('upgrades').addEventListener('click', () => {
    shop();
    $('shop').showModal();
    $('shop').scrollTop = 0;
  });
  $('scores').addEventListener('click', () => {
    const { points, stars, runs, records } = progress.data;
    $('allPoints').textContent = format(points);
    $('allStars').textContent = format(stars);
    $('runs').textContent = format(runs);
    $('stageRecords').replaceChildren();
    $('challenges').replaceChildren();
    for (const { id, name } of STAGES) {
      const row = element('tr');
      row.append(element('th', name), element('td', format(records[id].points)), element('td', format(records[id].stars)));
      $('stageRecords').append(row);
      const { gems, lap } = records[id];
      const challenges = element('tr');
      challenges.append(element('th', name), element('td', gemCount(gems) + '/' + GEMS_PER_STAGE),
        element('td', lap ? lapText(lap) : '—'), element('td', MEDALS[medal(id, lap)] || '—'));
      $('challenges').append(challenges);
    }
    $('storageNote').textContent = progress.persistent ? 'Saved in this browser' : 'Saving is off. Progress lasts until you reload.';
    $('records').showModal();
    $('records').scrollTop = 0;
  });
  for (const button of document.querySelectorAll('[data-close]')) {
    button.addEventListener('click', () => button.closest('dialog').close());
  }
  for (const button of document.querySelectorAll('[data-paint]')) {
    button.style.backgroundColor = button.dataset.paint;
    button.addEventListener('click', () => choose('paint', button.dataset.paint));
  }
  return refresh;
}

export function showRun(game, progress) {
  const { records } = game;
  const stage = STAGES.find(s => s.id === game.stage);
  const record = progress.data.records[game.stage];
  $('runTitle').textContent = stage.name + ' · ' + $('clock').textContent + ' · ' +
    gemCount(record.gems) + '/' + GEMS_PER_STAGE + ' gems';
  $('raceSummary').hidden = !game.race;
  if (game.race) {
    const { last, laps, index, gates, time } = game.race;
    const best = record.lap ? 'Best ' + lapText(record.lap) + ' · ' + MEDALS[medal(game.stage, record.lap)] : '';
    $('raceSummary').textContent = 'Lap ' + (laps + 1) + ' · ' + index + '/' + gates.length + ' rings · ' + lapText(time) +
      (last ? '\nLast ' + lapText(last) + ' · ' + MEDALS[medal(game.stage, last)] : '') + (best ? '\n' + best : '');
  }
  $('total').textContent = format(game.score);
  $('totalStars').textContent = format(game.stars);
  $('recent').textContent = format(records.points);
  $('recentStars').textContent = format(records.stars);
  $('best').textContent = format(records.bestPoints);
  $('bestStars').textContent = format(records.bestStars);
  $('record').textContent = format(record.points);
  $('recordStars').textContent = format(record.stars);
  $('smashed').textContent = format(game.smashes);
  $('jumps').textContent = format(game.jumps);
  $('smashLabel').textContent = game.smashes === 1 ? 'smash' : 'smashes';
  $('jumpLabel').textContent = game.jumps === 1 ? 'jump' : 'jumps';
  const next = progress.nextPrize();
  $('milestone').hidden = !next;
  if (next) {
    $('milestoneName').textContent = format(next.unlock - progress.data.points) + ' more points for ' + next.name;
    $('milestoneBar').max = next.unlock;
    $('milestoneBar').value = progress.data.points;
  }
  $('unlocks').textContent = progress.unlocked().map(item => item.name + ' unlocked!').join(' ');
}
