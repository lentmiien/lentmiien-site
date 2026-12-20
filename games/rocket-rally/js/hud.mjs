import { COURSES, GATE_REACH, GEMS_PER_STAGE, gemCount, lapText } from './challenges.mjs';
import { POWERS, GOALS } from './game.mjs';

const $ = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US');
const goalIcons = { smash: 'star', jump: 'arrow', score: 'star', gift: 'gift', ball: 'ball' };

function drawRadar(ctx, game, track) {
  const c = game.car;
  const half = ctx.canvas.width / 2;
  ctx.fillStyle = '#187599';
  ctx.fillRect(0, 0, half * 2, half * 2);
  ctx.save();
  ctx.translate(half, half);
  ctx.rotate(c.heading + Math.PI);
  const scale = half / (72 + Math.abs(c.speed) * 0.55);
  ctx.scale(scale, scale);
  ctx.translate(-c.x, -c.z);
  ctx.beginPath();
  ctx.arc(0, 0, 147, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(track, -148, -148, 296, 296);
  ctx.fillStyle = '#101d4754';
  ctx.fillRect(-148, -148, 296, 296);
  for (const r of game.ramps) {
    ctx.save();
    ctx.translate(r.x, r.z);
    ctx.rotate(-r.heading);
    ctx.fillStyle = '#ffda34';
    ctx.beginPath();
    ctx.moveTo(0, 13);
    ctx.lineTo(-5, 1);
    ctx.lineTo(5, 1);
    ctx.fill();
    ctx.restore();
  }
  for (const t of game.targets) {
    if (!t.active || Math.abs(t.x - c.x) > 100 || Math.abs(t.z - c.z) > 100) continue;
    const focus = game.goal.type === t.type;
    ctx.fillStyle = t.power ? POWERS[t.power].color : '#fffce2';
    ctx.beginPath();
    ctx.arc(t.x, t.z, focus ? 4.4 : t.power ? 3.6 : 1.35, 0, Math.PI * 2);
    if (t.power || focus) {
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = focus ? '#ffdf3b' : '#202044';
      ctx.stroke();
    }
    ctx.fill();
  }
  for (const [i, [x, z]] of COURSES[game.stage].gems.entries()) {
    if (game.gems & (1 << i)) continue;
    ctx.beginPath();
    ctx.moveTo(x, z - 8);
    ctx.lineTo(x - 6, z);
    ctx.lineTo(x, z + 8);
    ctx.lineTo(x + 6, z);
    ctx.closePath();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#003e50';
    ctx.stroke();
    ctx.fillStyle = '#00ffb4';
    ctx.fill();
  }
  if (game.race) {
    const { index, gates } = game.race;
    for (const offset of [1, 0]) {
      const [x, z] = gates[(index + offset) % gates.length];
      ctx.beginPath();
      ctx.arc(x, z, GATE_REACH, 0, 2 * Math.PI);
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#172044';
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = offset ? '#9beeff' : '#ffd239';
      ctx.stroke();
    }
  }
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#131844';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(half, half - 22);
  ctx.lineTo(half - 15, half + 15);
  ctx.lineTo(half, half + 10);
  ctx.lineTo(half + 15, half + 15);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
}

export class Hud {
  constructor() {
    this.map = $('radar').getContext('2d');
    this.labels = Array.from({ length: 2 }, () => {
      const label = document.createElement('span');
      label.hidden = true;
      $('points').append(label);
      return { label, life: 0 };
    });
    for (const [key, power] of Object.entries(POWERS)) {
      $(key).style.setProperty('--tint', 'color-mix(in srgb, ' + power.color + ' 38%, var(--panel))');
    }
    this.reset();
  }

  reset(trail = 'rainbow') {
    this.trail = trail;
    this.highlightUntil = 0;
    this.next = this.cheerUntil = this.radarTime = 0;
    this.lastGoal = null;
    for (const item of this.labels) {
      item.life = 0;
      item.label.hidden = true;
    }
    $('cheer').hidden = true;
  }

  points(points) {
    // Combine a magnet sweep or a big landing into one readable number.
    let item = this.labels[this.next];
    if (item.life < 0.54) {
      this.next = 1 - this.next;
      item = this.labels[this.next];
      item.total = 0;
    }
    item.total += points;
    item.life = 0.81;
    item.offset = this.next ? -3.2 : 3.2;
    item.label.textContent = '+' + number.format(item.total);
    item.label.hidden = false;
  }

  show(game, text, seconds) {
    this.cheerUntil = game.elapsed + seconds;
    $('cheer').textContent = text;
    $('cheer').hidden = false;
  }

  update(game, events, dt, track) {
    const goal = game.goal;
    if (this.lastGoal !== goal) {
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const use = document.createElementNS(icon.namespaceURI, 'use');
      use.setAttribute('href', '#' + goalIcons[goal.type]);
      icon.append(use);
      $('goal').replaceChildren(icon, goal.name);
      $('meter').max = goal.total;
      this.lastGoal = goal;
    }
    if (this.radarTime <= game.elapsed || events.length) {
      drawRadar(this.map, game, track);
      this.radarTime = game.elapsed + 0.06;
      $('gemCount').textContent = gemCount(game.gems) + '/' + GEMS_PER_STAGE;
      $('ringGuide').hidden = !game.race;
      if (game.race) {
        const { target, index, gates, time } = game.race;
        const angle = Math.atan2(target[0] - game.car.x, target[1] - game.car.z);
        $('direction').style.transform = 'rotate(' + (game.car.heading - angle) + 'rad)';
        $('gateNo').textContent = 'Ring ' + (index + 1) + '/' + gates.length;
        $('lapTimer').textContent = lapText(time);
      }
      $('count').textContent = game.progress + ' / ' + goal.total;
      $('meter').value = game.progress;
      $('speed').textContent = Math.round(Math.abs(game.car.speed) * 3.6);
      const seconds = Math.floor(game.elapsed);
      $('clock').textContent = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      $('liveBest').textContent = number.format(game.records.bestPoints);
      $('liveStars').textContent = number.format(game.records.bestStars);
      $('score').textContent = number.format(game.score);
      $('stars').textContent = game.rainbow ? game.stars : game.stars + '/' + GOALS.length;
      $('stars').classList.toggle('unlocked', game.rainbow);
      $('combo').textContent = game.combo > 1 ? game.combo + '× combo!' : '';
      for (const [power, time] of Object.entries(game.powers)) {
        const badge = $(power);
        badge.hidden = time <= 0;
        if (time > 0) {
          badge.style.setProperty('--power', time / game.powerStats[power].duration * 100 + '%');
          badge.querySelector('b').textContent = Math.ceil(time) + 's';
        }
      }
    }
    let points = 0;
    for (const e of events) {
      if (e.points) points += e.points;
      if (e.type === 'power' && game.elapsed >= this.cheerUntil) {
        this.show(game, POWERS[e.power].name + '!', 1.2);
      }
      if (e.type === 'gem') {
        this.show(game, 'Gem found! ' + gemCount(game.gems) + '/' + GEMS_PER_STAGE, 1.7);
        this.highlightUntil = this.cheerUntil;
      }
      if (e.type === 'lap') {
        this.show(game, e.medal + '! ' + lapText(e.time), 2.8);
        this.highlightUntil = this.cheerUntil;
      }
      if (e.type === 'star' && game.elapsed >= this.highlightUntil) {
        const fullSet = e.stars % GOALS.length === 0;
        const message = e.stars === GOALS.length && this.trail === 'rainbow' ? 'Rainbow trail!' :
          fullSet ? 'Superstar! +500' : 'Star earned! +500';
        this.show(game, message, 1.75);
      }
    }
    if (points && game.elapsed >= this.highlightUntil) this.points(points);
    if (game.elapsed >= this.cheerUntil) $('cheer').hidden = true;
    for (const item of this.labels) {
      if (item.life <= 0) continue;
      item.life -= dt;
      const t = 1 - item.life / 0.81;
      item.label.hidden = item.life <= 0;
      item.label.style.opacity = Math.min(1, item.life * 3.4);
      item.label.style.transform = 'translate(-50%, -50%) translate(' + item.offset * (0.8 + t * 0.47) +
        'em, ' + (-t * 3.3) + 'em) rotate(' + item.offset * 2 + 'deg)';
    }
  }
}
