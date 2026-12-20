import { $, icon, number } from './menu.mjs';
import { POWERS, gemCount } from './progress.mjs';
import { GOLD, SILVER, RINGS } from './flight.mjs';

function setText(node, text) {
  if (node.textContent !== String(text)) node.textContent = text;
}

export class Hud {
  constructor(audio) {
    this.audio = audio;
    this.bars = {};
    for (const [key, power] of Object.entries(POWERS)) {
      const bar = document.createElement('div');
      bar.className = 'plate';
      const label = document.createElement('span');
      label.textContent = power.name;
      bar.append(icon(key), label, document.createElement('strong'));
      this.bars[key] = bar;
      $('powers').append(bar);
    }
  }

  reset() {
    this.noticeEnd = 0;
    this.tip = null;
    $('reward').textContent = '';
  }

  notice(flight, text, seconds) {
    this.noticeEnd = flight.time + seconds;
    $('reward').textContent = text;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      $('reward').animate([{ scale: 0.65 }, { scale: 1.12 }, { scale: 1 }], 230);
    }
  }

  update(f) {
    for (const event of f.events) {
      const { type, earned, trick, combo } = event;
      const power = Object.hasOwn(POWERS, type);
      this.audio.play(power ? 'power' : trick ? 'trick' : type, combo);
      if (power) this.notice(f, POWERS[type].name + '!', 1.16);
      if (type === 'gem') this.notice(f, 'Gem! +' + number(earned), 1.1);
      if (type === 'ring') {
        if (trick && f.spins === GOLD) this.notice(f, 'Gold medal!', 1.25);
        else if (trick && f.spins === SILVER) this.notice(f, 'Silver medal!', 1.25);
        else this.notice(f, (trick ? 'Super spin! +' : 'Ring! +') + number(earned), 0.92);
      }
    }
    if (this.noticeEnd <= f.time) setText($('reward'), '');
    setText($('score'), number(f.score));
    setText($('stars'), f.stars);
    setText($('stageGems'), gemCount(f.gems) + '/7');
    setText($('combo'), f.combo > 1 ? f.combo + ' in a row!' : '');
    const goal = f.spins < SILVER ? SILVER : f.spins < GOLD ? GOLD : RINGS;
    $('mission').classList.toggle('silver', goal === SILVER);
    setText($('target'), f.spins + ' / ' + goal);
    $('meter').firstElementChild.style.width = (100 * f.spins / goal) + '%';
    $('route').style.setProperty('--distance', (100 * f.distance / f.length) + '%');
    for (const [key, bar] of Object.entries(this.bars)) {
      bar.hidden = !f.powers[key];
      setText(bar.lastElementChild, Math.ceil(f.powers[key]) + 's');
    }
    const gem = f.gemInReach;
    const go = f.spinReady;
    $('trick').classList.toggle('cooling', f.cooldown > 0);
    $('trick').classList.toggle('ready', go);
    const touch = matchMedia('(pointer: coarse)').matches;
    let tip = '';
    if (go) tip = touch ? 'Spin now!' : 'Space to spin!';
    else if (gem) tip = 'Fly ' + (gem.x ? gem.x > 0 ? 'right' : 'left' : gem.y > 0 ? 'up' : 'down');
    else if (f.time < 1.65) tip = 'Auto fly is on';
    else if (f.time > 6 && f.time < 9.3 && !f.roll) tip = touch ? 'Drag to steer' : 'Arrows to steer';
    else if (f.distance / f.length > 0.977) tip = 'Finish!';
    if (this.tip === tip) return;
    this.tip = tip;
    const banner = $('hint');
    banner.replaceChildren();
    banner.classList.toggle('go', go);
    banner.classList.toggle('seek', Boolean(gem));
    if (gem) {
      const arrow = icon('arrow');
      arrow.style.transform = 'rotate(' + (gem.x ? Math.sign(gem.x) * 90 : gem.y > 0 ? 0 : 180) + 'deg)';
      banner.append(icon('gem'), tip, arrow);
    } else if (go) banner.append(icon('spin'), tip);
    else banner.append(tip);
  }
}
