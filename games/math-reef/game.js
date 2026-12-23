'use strict';

const $ = selector => document.querySelector(selector);
const answers = [...$('#answers').children];
const feedback = $('#feedback');
const dialog = $('dialog');
const key = 'math-reef.v1';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let state;
try {
  state = Reef.load(localStorage.getItem(key));
} catch {
  state = Reef.load();
  $('#storage').hidden = false;
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    $('#storage').hidden = false;
  }
}

let audio;
function play(notes) {
  if (state.muted || !window.AudioContext) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') audio.resume();
  notes.forEach((frequency, i) => {
    const start = audio.currentTime + i * .09;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(.08, start + .02);
    gain.gain.exponentialRampToValueAtTime(.001, start + .34);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + .35);
  });
}

function element(tag, text, parent, className = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  parent.append(node);
  return node;
}
function animate(node, frames, duration) {
  if (!reduced.matches) node.animate(frames, { duration, easing: 'ease-out' });
}
function sendPearl(button, treasure) {
  if (reduced.matches) return;
  const destination = treasure ? $('#treasure img') : $('#pearls').children[state.solved % 10 - 1];
  const from = button.getBoundingClientRect();
  const to = destination.getBoundingClientRect();
  const dx = from.left + from.width / 2 - to.left - to.width / 2;
  const dy = from.top + from.height / 2 - to.top - to.height / 2;
  if (treasure) {
    animate(destination, [{ scale: 1 }, { scale: 1.5, rotate: '-12deg' }, { scale: 1 }], 840);
  } else {
    animate(destination, [
      { transform: `translate(${dx}px,${dy}px) scale(1.8)` },
      { transform: `translate(${dx * .65}px,${dy - 45}px) scale(2.1)` },
      { transform: 'translate(0,0) scale(1)' }
    ], 680);
  }
}

function burst(origin, big) {
  if (reduced.matches) return;
  const { x, y, width, height } = origin.getBoundingClientRect();
  const left = x + width / 2 - $('main').getBoundingClientRect().left;
  for (let i = 0; i < (big ? 65 : 30); i++) {
    const particle = element('b', ['★', '✦', '●', '✧'][i % 4], $('main'));
    Object.assign(particle.style, {
      position: 'absolute', pointerEvents: 'none', zIndex: 2,
      left: left + 'px',
      top: (y + height / 2) + 'px', fontSize: (12 + Math.random() * 26) + 'px',
      color: ['#fff585', '#7dffff', '#ff9ed5', 'white', '#ffbe38'][i % 5]
    });
    const angle = Math.random() * 2 * Math.PI;
    const distance = (big ? 420 : 250) * (.3 + Math.random());
    const dx = Math.sin(angle) * distance;
    const dy = Math.cos(angle) * distance - 95;
    const flight = particle.animate([
      { transform: 'scale(.1)' },
      { opacity: 1, offset: .55, transform: `translate(${dx * .85}px,${dy}px) rotate(120deg)` },
      { opacity: 0, transform: `translate(${dx}px,${dy + 100}px) rotate(270deg) scale(.2)` }
    ], 720 + Math.random() * 510);
    flight.onfinish = () => particle.remove();
  }
}

function refreshDay() {
  const day = Reef.today();
  if (state.day !== day) {
    state.day = day;
    state.daily = 0;
  }
}

function render() {
  refreshDay();
  $('#level').textContent = 'Level ' + Reef.level(state.xp);
  $('#xp').textContent = state.xp % 100 + ' / 100 XP';
  $('#profile i').style.width = state.xp % 100 + '%';
  $('#streak').textContent = state.streak;
  $('#combo').ariaLabel = state.streak + ' in a row. View records';
  $('#mode span').textContent = Reef.names[state.mode - 1] || 'Mixed math';
  $('#buddy img').src = 'assets/' + state.friend + '.webp';
  $('#buddy').ariaLabel = Reef.friends[state.friend] + '. Choose a reef buddy';
  $('#total').textContent = state.solved % 10 + ' / 10';
  [...$('#pearls').children].forEach((p, i) => p.classList.toggle('found', i < state.solved % 10));
  $('#sound').setAttribute('aria-pressed', String(!state.muted));
  $('#waves').setAttribute('d', state.muted ? 'M19 11L25 17M19 17L25 11' :
    'M19 10Q23 14 19 18M22 6Q30 14 22 22');
}

let problem;
let bag = [];
let locked = false;
let retry = false;
let assisted = false;
let start;
let paused;
function trackPause() {
  if (dialog.open || document.hidden) {
    paused ??= performance.now();
  } else if (paused != null) {
    start += performance.now() - paused;
    paused = null;
  }
}
document.addEventListener('visibilitychange', trackPause);
dialog.addEventListener('close', trackPause);

function fitEquation() {
  const equation = $('#equation');
  equation.style.fontSize = '';
  if (equation.classList.contains('story')) return;
  const stacked = $('#buddy').getBoundingClientRect().bottom < equation.getBoundingClientRect().top;
  const available = $('main').clientWidth * (stacked ? .92 : .46);
  if (equation.scrollWidth > available) {
    equation.style.fontSize = parseFloat(getComputedStyle(equation).fontSize) * available / equation.scrollWidth + 'px';
  }
}
window.addEventListener('resize', fitEquation);
document.fonts.ready.then(fitEquation);

let turn = 0;
function present(q) {
  const equation = $('#equation');
  const { a, op, b } = q;
  const friend = Reef.friends[state.friend];
  const styles = ['classic', 'stack', 'story', 'classic', 'missing', 'story', 'stack', 'classic', 'missing'];
  const style = styles[turn++ % styles.length];
  equation.className = style;
  equation.replaceChildren();
  let parts = [a, Reef.signs[op], b, '=', '?'];
  if (style === 'missing') {
    // Solve the original operation by undoing its inverse.
    parts = ['?', Reef.signs[op ^ 1], b, '=', a];
  }
  if (style === 'story') {
    const stories = [
      [`${friend} has ${a} shells and finds ${b} more.`, 'How many shells now?'],
      [`${friend} has ${a} ${a === 1 ? 'pearl' : 'pearls'} and gives away ${b}.`, 'How many are left?'],
      [`${friend} finds ${b} bags with ${a} gems each.`, 'How many gems in all?'],
      [`${friend} shares ${a} pearls equally among ${b} crabs.`, 'How many does each get?']
    ];
    const story = element('div', '', equation);
    for (const line of stories[op]) element('div', line, story);
    parts = ['?'];
  }
  for (const part of parts) {
    const span = element('span', part, equation);
    if (part === '?') span.id = 'unknown';
  }
  fitEquation();
}

function next() {
  if (!bag.length) bag = Reef.shuffle([0, 1, 2, 3]);
  // Start with addition, then draw each operation once per shuffled set.
  if (!problem && !state.solved) bag = [...Reef.shuffle([1, 2, 3]), 0];
  const op = state.mode ? state.mode - 1 : bag.pop();
  let q = Reef.question(op, state.skills[op].level);
  if (q.op === problem?.op && q.a === problem.a && q.b === problem.b) {
    q = Reef.question(op, state.skills[op].level);
  }
  problem = q;
  retry = assisted = locked = false;
  feedback.replaceChildren();
  feedback.className = '';
  present(q);
  animate($('#equation'), [{ opacity: .25, scale: .9 }, { opacity: 1, scale: 1 }], 240);
  answers.forEach((button, i) => {
    button.disabled = false;
    button.className = '';
    const label = button.firstElementChild;
    label.textContent = q.choices[i];
    label.style.fontSize = Math.min(1, 3 / label.textContent.length) + 'em';
    button.ariaLabel = q.choices[i] + ', key ' + (i + 1);
  });
  start = performance.now();
  paused = null;
  trackPause();
  if (state.solved % 7 === 4) giveClue();
}

// Demonstrate an equivalent, simpler calculation without revealing the result.
function strategy({ op, a, b, answer }) {
  if (op === 0 && Math.abs(a - b) === 1 && a < 100) {
    const n = Math.min(a, b);
    return ['Near doubles', `Double ${n} to get ${2 * n}, then add 1`];
  }
  if ((op === 0 && Math.min(a, b) <= 5) || (op === 1 && b <= 5)) {
    const hops = op === 0 ? Math.min(a, b) : b;
    const first = op === 0 ? Math.max(a, b) : a;
    const direction = op === 0 ? 1 : -1;
    const steps = Array.from({ length: hops }, (_, i) => first + direction * i);
    return [`Count ${op === 0 ? 'up' : 'back'} ${hops} from ${first}`, ...steps, '?'];
  }
  if (op === 0) {
    const gap = 10 - a % 10;
    if (gap < b) return ['Make a ten', `${a} + ${gap} = ${a + gap}, then add ${b - gap}`];
    return ['Make a ten', `Move ${10 - b} from ${a} to ${b}. Try ${a - (10 - b)} + 10`];
  }
  if (op === 1) {
    if (b % 10 >= 8 && a >= b + 10 - b % 10) {
      const extra = 10 - b % 10;
      return ['Round up', `Subtract ${b + extra}, then add ${extra} back`];
    }
    if (a % 10 && b > a % 10) {
      return ['Stop at a ten', `${a} − ${a % 10} = ${a - a % 10}, then take away ${b - a % 10}`];
    }
    if (b > 10 && b % 10) return ['Round both up', `${a + 10 - b % 10} − ${b + 10 - b % 10} has the same gap`];
    return ['Think of addition', `${b} + ? = ${a}`];
  }
  if (op === 2) {
    if (b === 9) return ['Nine groups', `Make 10 groups (${10 * a}), then take away ${a}`];
    if (b === 5) return ['Five is half of ten', `Multiply by 10, then halve ${a * 10}`];
    if (b === 4) return ['Double twice', `Double ${a} to get ${2 * a}, then double again`];
    if (b === 2) return ['Double it', `${a} × 2 means ${a} + ${a}`];
    const part = b > 10 ? Math.floor((b - 1) / 10) * 10 : b > 5 ? 5 : 2;
    return ['Split the groups', `${a} × ${part} = ${a * part}, then add ${a} × ${b - part}`];
  }
  if (b === 4) return ['Halve twice', `Half of ${a} is ${a / 2}. Halve that too!`];
  if (b === 5) return ['Divide by five', `Double ${a} to get ${2 * a}, then divide by 10`];
  if (a % 10 === 0 && b % 10 === 0) {
    return ['Cancel a zero', `Divide both numbers by 10. Try ${a / 10} ÷ ${b / 10}`];
  }
  if (answer > 10) {
    const groups = answer > 100 ? 100 : 10;
    return ['Split the groups', `${groups} + (${a - groups * b} ÷ ${b}) gives the same answer`];
  }
  return ['Think of multiplication', `${b} × ? = ${a}`];
}

function giveClue() {
  if (locked) return;
  assisted = true;
  feedback.className = 'tip';
  feedback.replaceChildren();
  const [instruction, ...steps] = strategy(problem);
  element('span', (retry ? 'Try again! ' : '') + instruction, feedback);
  const demo = element('span', '', feedback, 'demo');
  steps.forEach((step, i) => {
    const hop = element('span', i ? ' → ' + step : step, demo);
    hop.style.animationDelay = (.45 + i * .45) + 's';
  });
  animate($('#hint'), [{ rotate: '-20deg' }, { rotate: '20deg' }, { rotate: '0deg' }], 560);
}

function showTip() {
  if (locked || dialog.open) return;
  assisted = true;
  const { frames, width, height } = buildLesson(problem);
  const { a, b, op } = problem;
  const expression = `${a} ${Reef.signs[op]} ${b}`;
  if ($('#equation').classList.contains('story')) {
    const reasons = [
      'Finding more means adding to the shells you have.',
      'Giving pearls away means subtracting from the starting amount.',
      'Each bag has the same number of gems. Multiply to count all the bags.',
      'Each crab gets the same share. Divide the pearls by the number of crabs.'
    ];
    frames.unshift({ ...frames[0], text: reasons[op] });
  }
  if ($('#equation').classList.contains('missing')) {
    frames.unshift({ ...frames[0], text: `Undo the ${Reef.names[op ^ 1].toLowerCase()} to find the missing number. Work out ${expression}.` });
  }
  const [method, ...steps] = strategy(problem);
  const shortcut = steps.join(' → ');
  frames.splice(1, 0, { ...frames[0], text: method + '. ' + shortcut, shortcut: true });
  panel(expression);
  dialog.classList.add('lesson');
  const paper = element('div', '', content, 'paper');
  const grid = element('div', '', paper, 'work');
  grid.setAttribute('aria-hidden', 'true');
  grid.style.setProperty('--columns', width);
  grid.style.setProperty('--rows', height);
  const caption = element('div', '', content, 'caption');
  caption.setAttribute('aria-live', 'polite');
  const counter = element('small', '', caption);
  const explanation = element('div', '', caption);
  const controls = element('div', '', content, 'controls');
  const back = element('button', 'Back', controls);
  const playButton = element('button', '', controls);
  const forward = element('button', 'Next', controls);
  action('Try it myself', () => dialog.close(), true);
  let index = 0;
  let playing = !reduced.matches;
  let timer;

  function draw() {
    clearTimeout(timer);
    const frame = frames[index];
    grid.replaceChildren();
    frame.rows.forEach((row, r) => {
      row.cells.forEach((digit, c) => {
        const cell = element('span', digit, grid);
        cell.style.gridArea = (r + 1) + ' / ' + (width - c);
        if (row.notes) cell.classList.add('note');
        if (op === 1 && r === 1 && frame.rows[0].cells[c] !== '') cell.classList.add('traded');
        if (row.line && (!row.count || (c >= row.offset && c < row.offset + row.count))) cell.classList.add('underline');
        if (c < row.bracket) cell.classList.add('overline');
        if (c === row.bracket - 1) cell.classList.add('bracket');
        if (frame.active.includes(c)) cell.classList.add('active');
        if (row.result) cell.classList.add('result');
        if (digit !== '' && frames[index - 1]?.rows[r]?.cells[c] !== digit) {
          animate(cell, [{ opacity: 0, translate: '0 -.45em' }, { opacity: 1, translate: '0' }], 420);
        }
      });
    });
    counter.textContent = 'Step ' + (index + 1) + ' of ' + frames.length + (frame.shortcut ? ' · Mental math' : '');
    explanation.textContent = frame.text;
    back.disabled = index === 0;
    forward.disabled = index === frames.length - 1;
    if (forward.disabled) playing = false;
    playButton.textContent = forward.disabled ? 'Replay' : playing ? 'Pause' : 'Play';
    if (playing) timer = setTimeout(() => {
      index++;
      draw();
    }, Math.max(2900, frame.text.length * 65));
  }

  function step(delta) {
    playing = false;
    index += delta;
    draw();
  }
  back.onclick = () => step(-1);
  forward.onclick = () => step(1);
  playButton.onclick = () => {
    if (forward.disabled) index = 0;
    playing = !playing;
    draw();
  };
  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    dialog.classList.remove('lesson');
  }, { once: true });
  draw();
}

function answer(index) {
  const button = answers[index];
  if (locked || dialog.open || button.disabled) return;
  const correct = problem.choices[index] === problem.answer;
  const reward = retry ? null : Reef.score(state, problem.op, correct,
    (performance.now() - start) / 1000, assisted);
  save();
  render();
  if (!correct) {
    retry = true;
    button.disabled = true;
    button.className = 'dim';
    animate(button, [{ translate: '0' }, { translate: '-7px' }, { translate: '7px' }, { translate: '0' }], 300);
    giveClue();
    return;
  }
  locked = true;
  feedback.className = '';
  button.className = 'win';
  const big = reward?.bonus || reward?.treasure || reward?.levelUp || reward?.quest;
  const praise = ['Great job!', 'Fin-tastic!', 'You got it!', 'Brilliant!'][state.solved % 4];
  feedback.textContent = reward ? (reward.bonus ? state.streak + ' in a row!' : praise) + '  +' + reward.xp + ' XP' : 'You got it!';
  const bubble = $('#unknown');
  bubble.className = 'solved';
  bubble.replaceChildren();
  const result = element('span', problem.answer, bubble);
  result.style.fontSize = Math.min(.85, 1.65 / result.textContent.length) + 'em';
  animate(bubble, [{ scale: .7 }, { scale: 1.2 }, { scale: 1 }], 420);
  burst(button, big);
  if (reward) sendPearl(button, reward.treasure);
  play(big ? [523, 659, 784, 1047, 1319] : [659, 784, 1047]);
  animate($('#buddy'), [{ transform: 'scale(1)' }, { transform: 'scale(1.25) rotate(15deg)' },
    { transform: big ? 'rotate(360deg)' : 'scale(1)' }], 720);
  animate(feedback, [{ scale: .6 }, { scale: 1.15 }, { scale: 1 }], 340);
  setTimeout(() => {
    if (reward?.treasure || reward?.levelUp || reward?.quest) celebrate(reward);
    next();
  }, big ? 1250 : 950);
}

const content = $('#content');
function panel(title) {
  $('#title').textContent = title;
  content.replaceChildren();
  if (!dialog.open) dialog.showModal();
  trackPause();
}
function action(label, handler, primary = false) {
  const button = element('button', label, content, primary ? 'primary' : '');
  button.onclick = handler;
  return button;
}
function select(mode) {
  state.mode = mode;
  dialog.close();
  save();
  render();
  next();
}
function modes() {
  panel('Choose your dive');
  ['Mixed math', ...Reef.names].forEach((name, i) => {
    const label = i ? Reef.signs[i - 1] + '   ' + name : name;
    const button = action(label, () => select(i));
    button.setAttribute('aria-pressed', String(state.mode === i));
  });
  element('p', 'Each skill grows separately as you play.', content);
}
function progress() {
  panel('Your progress');
  element('p', `Level ${Reef.level(state.xp)}  ·  ${state.xp} XP`, content);
  element('small', `${state.solved} solved first try   ·   Best streak ${state.best}`, content);
  state.skills.forEach((skill, i) => {
    const label = element('div', '', content, 'bar');
    element('span', Reef.signs[i] + '  ' + Reef.names[i], label);
    element('small', skill.wins + ' solved · Lv ' + Math.floor(skill.level) + '/' + Reef.max, label);
    const track = element('div', '', content, 'track');
    element('i', '', track).style.width = (100 * skill.level / Reef.max) + '%';
  });
  element('p', 'Get 5 in a row for 10 extra XP. Every 100 XP earns a new level!', content);
  action('Choose a skill', modes, true);
}
function daily() {
  refreshDay();
  panel('Daily quest');
  const op = state.day % 4;
  element('p', `Solve 5 ${Reef.names[op].toLowerCase()} problems on your first try for 50 bonus XP.`, content);
  element('p', state.daily + ' / 5', content);
  if (state.daily === 5) element('p', 'Complete! Come back tomorrow for a new quest.', content);
  else action('Play ' + Reef.names[op].toLowerCase(), () => select(op + 1), true);
}
function equip(i) {
  state.friend = i;
  save();
  render();
  dialog.close();
  play([523, 784]);
}
function collection() {
  panel('Reef buddies');
  element('p', 'First try earns a pearl. Every 10 pearls open a chest worth 25 extra XP!', content);
  const chests = Math.floor(state.solved / 10);
  element('p', (Reef.unlocked(state.solved) + 1) + ' of ' + Reef.friends.length + ' buddies', content);
  element('small', `${chests} ${chests === 1 ? 'chest' : 'chests'} opened  ·  ${state.solved % 10} / 10 pearls`, content);
  const grid = element('div', '', content, 'collection');
  Reef.friends.forEach((name, i) => {
    const button = element('button', '', grid);
    button.disabled = i > Reef.unlocked(state.solved);
    button.setAttribute('aria-pressed', String(i === state.friend));
    element('img', '', button).src = 'assets/' + i + '.webp';
    element('span', button.disabled ? 'Chest ' + i : name, button);
    button.onclick = () => equip(i);
  });
}
function celebrate(reward) {
  panel(reward.treasure ? 'Treasure found!' : reward.quest ? 'Quest complete!' : 'Level up!');
  const prize = state.solved / 10;
  const found = reward.treasure && prize < Reef.friends.length;
  const image = element('img', '', content, 'prize');
  image.src = reward.treasure && !found ? 'assets/chest.webp' :
    'assets/' + (found ? prize : state.friend) + '.webp';
  if (reward.levelUp) element('p', 'You reached level ' + Reef.level(state.xp) + '!', content);
  if (reward.treasure) element('p', '10 pearls!  +25 XP', content);
  if (reward.quest) element('p', 'Daily quest complete!  +50 XP', content);
  if (found) action('Swim with ' + Reef.friends[prize], () => equip(prize), true);
  action('Keep playing', () => dialog.close(), !found);
}

$('#close').onclick = () => dialog.close();
$('#sound').onclick = () => {
  state.muted = !state.muted;
  save();
  render();
  play([523, 784]);
};
for (const [selector, open] of Object.entries({
  '#mode': modes, '#profile': progress, '#stats': progress, '#combo': progress,
  '#buddy': collection, '#treasure': collection, '#daily': daily, '#hint': showTip
})) {
  $(selector).onclick = () => { if (!locked) open(); };
}
answers.forEach((button, i) => { button.onclick = () => answer(i); });
document.addEventListener('keydown', event => {
  if (event.repeat || event.ctrlKey || event.altKey || event.metaKey || dialog.open) return;
  if (/^[1-4]$/.test(event.key)) answer(Number(event.key) - 1);
  if (event.key.toLowerCase() === 'h') showTip();
});
for (let i = 0; i < 10; i++) element('i', '', $('#pearls'));
for (let i = 0; i < 18; i++) {
  const bubble = element('i', '', $('#water'));
  const size = 6 + Math.random() * 24;
  Object.assign(bubble.style, {
    left: (i % 2 ? 75 : 0) + Math.random() * 22 + '%',
    width: size + 'px', height: size + 'px', animationDelay: -Math.random() * 16 + 's'
  });
}
render();
next();
