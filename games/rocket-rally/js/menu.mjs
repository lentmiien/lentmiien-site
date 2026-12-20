import { STAGES } from './stages.mjs';
import { CARS } from './cars.mjs';
import { POWERS, COSTS, powerStats } from './powers.mjs';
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

export function setupMenu(progress, preview, sound) {
  function refresh() {
    const { points, car, stage, paint } = progress.data;
    const park = selected(STAGES, stage, points);
    $('stageName').textContent = park.name;
    $('carName').textContent = selected(CARS, car, points).name;
    $('carIcon').setAttribute('href', '#' + car + 'Icon');
    $('balance').textContent = starCount(availableStars(progress.data));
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
    refresh();
  }

  function picker(kind, options) {
    const { points } = progress.data;
    $('pickTitle').textContent = kind === 'stage' ? 'Pick a stage' : 'Pick a car';
    $('pickPoints').textContent = format(points) + ' total points';
    $('choices').replaceChildren();
    for (const { id, name, unlock } of options) {
      const button = element('button');
      button.append(icon(id + 'Icon'), name);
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
  }

  function shop() {
    const stars = availableStars(progress.data);
    $('wallet').textContent = starCount(stars) + ' to spend';
    $('levels').replaceChildren();
    for (const [key, power] of Object.entries(POWERS)) {
      const level = progress.data.levels[key];
      const cost = COSTS[level];
      const row = element('div');
      const info = element('div', power.name + ' · Lv ' + (level + 1));
      const stats = powerStats(key, level);
      info.append(element('small', stats.description + ' · ' + stats.duration + 's'));
      if (cost) {
        const next = powerStats(key, level + 1);
        info.append(element('small', '↑ ' + next.description + ' · ' + next.duration + 's'));
      }
      const button = element('button');
      button.dataset.power = key;
      button.disabled = !cost || stars < cost;
      button.setAttribute('aria-label', power.name + (cost ? ' upgrade for ' + starCount(cost) : ' at max level'));
      if (cost) button.append('↑ ' + cost, icon('star'));
      else button.textContent = 'Max!';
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
    for (const { id, name } of STAGES) {
      const row = element('tr');
      row.append(element('th', name), element('td', format(records[id].points)), element('td', format(records[id].stars)));
      $('stageRecords').append(row);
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
  $('runTitle').textContent = stage.name + ' · ' + $('clock').textContent;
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
  $('unlocks').textContent = progress.unlocked().map(item => item.name + ' unlocked!').join(' ');
}
