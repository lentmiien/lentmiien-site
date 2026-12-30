function heading(text) {
  content.append(el('h3', '', text));
}

function stat(text) {
  content.append(el('p', 'summary', text));
}

function visit(dino) {
  if (!available(save, dino.region)) return;
  if (save.region !== dino.region) travel(dino.region);
  const stage = save.stages[dino.index];
  if (stage < 3) digAt(dino);
  else if (stage === 3) toLab();
  else scene(dino);
}

function found(dino, step) {
  const count = step + 1;
  const complete = count === 3;
  show(specimens[dino.pieces[step]], 'Fossil found · ' + count + ' of 3', 'discovery');
  readAloud(dino.id + '-' + step);
  content.append(tile(dino.pieces[step]), el('p', 'story', dino.clues[step]));
  stat(complete ? 'Set complete! Take your three finds to the research lab.' : 'Added to your backpack. Follow this trail to find the next clue.');
  action('Explore', dismiss, 'map', false);
  if (complete) action('Go to lab', toLab, 'lab');
  else action('Next fossil', () => digAt(dino));
}

function progressRow(dino, inLab = false) {
  const n = save.stages[dino.index];
  const row = button('', () => {
    if (inLab && n === 3) puzzle(dino, n, restore);
    else visit(dino);
  }, null, 'entry');
  const label = n >= 4 ? dino.name : 'Dig ' + (dino.index % 5 + 1);
  const description = n === 5 ? 'Replay story' : n === 4 ? 'Answer question' :
    n === 3 ? (inLab ? 'Rebuild scene' : 'Take to lab') : n + ' of 3 · Find next';
  const stack = el('span', 'stack');
  stack.append(el('strong', '', label), el('small', '', description));
  if (n >= 4) row.append(picture(dino.id + '-small'));
  else {
    const pieces = el('span', 'piece-row');
    dino.pieces.forEach((p, i) => pieces.append(i < n ? tile(p) : el('span', '', '?')));
    row.append(pieces);
  }
  row.append(stack, icon('next'));
  content.append(row);
}

function bag() {
  const carried = collection.filter(d => save.stages[d.index] > 0 && save.stages[d.index] <= 3);
  show('Backpack', 'Field collection');
  if (!carried.length) {
    content.append(picture('dig', 'A fossil in the soil'));
    stat('Your backpack is empty. Find three fossils on one trail, then bring them to the lab. Restored dinosaurs live in your timeline.');
    action('Explore', dismiss, 'map');
  } else {
    stat('Pick a set to continue your search or return it to the lab.');
    for (const region of expeditions) {
      const group = carried.filter(d => d.region === region.index);
      if (!group.length) continue;
      heading(region.name);
      group.forEach(d => progressRow(d));
    }
  }
  action('Timeline', timeline, 'book', false);
}

function lab() {
  const here = localDinosaurs();
  const count = here.filter(d => save.stages[d.index] >= 4).length;
  show('Research Lab', expeditions[save.region].name + ' · ' + count + ' of 5 restored', 'laboratory');
  const banner = picture('lab', 'A sunny fossil laboratory');
  banner.className = 'banner';
  content.append(banner);
  const ready = here.filter(d => save.stages[d.index] === 3);
  stat(ready.length ? 'Choose a complete set to rebuild its scene.' :
    count < 5 ? 'Each trail has three finds. Choose a dig to keep searching.' :
      'Answer each dinosaur’s question, then take the field challenge.');
  const priority = [4, 3, 2, 0, 1, 5];
  here.sort((a, b) => priority[save.stages[a.index]] - priority[save.stages[b.index]]).forEach(d => progressRow(d, true));
  if (here.every(d => save.stages[d.index] === 5)) {
    action(save.badges[save.region] ? 'Play challenge again' : 'Field challenge', () => challenge(), 'medal');
  }
  action('Expeditions', atlas, 'map', false);
}

function scene(dino) {
  if (save.stages[dino.index] < 4) return;
  show(dino.name, dino.period + ' · About ' + dino.age + ' million years ago', 'scene');
  const image = button('', () => {
    panel.classList.toggle('expanded');
    image.setAttribute('aria-pressed', panel.classList.contains('expanded'));
  }, null, 'artwork');
  image.setAttribute('aria-label', 'Expand or shrink illustration');
  image.append(picture(dino.id, dino.name + ' in its reconstructed habitat'), icon('zoom'));
  const location = el('div', 'location', dino.place + ' · Artist’s reconstruction');
  location.prepend(icon('pin'));
  content.append(image, location);
  narration(dino);
  const scale = el('div', 'ages');
  scale.setAttribute('aria-label', 'Dinosaur periods from 252 to 66 million years ago');
  for (const period of ['Triassic', 'Jurassic', 'Cretaceous']) {
    scale.append(el('span', period, period));
  }
  const pointer = icon('pin');
  pointer.style.left = (252 - dino.age) * 100 / 186 + '%';
  scale.append(pointer);
  content.append(scale);
  action('Timeline', timeline, 'book', false);
  action(save.stars[dino.index] === 7 ? 'Replay hunt' : 'Spot it', () => spot(dino), 'star', false);
  action(save.stages[dino.index] === 5 ? 'Quiz again' : 'Quiz', () => question(dino), 'help');
}

function ask(prompt, options, success, hint, random) {
  const block = el('div', 'answers');
  const feedback = el('p', 'feedback');
  feedback.setAttribute('role', 'status');
  heading(prompt);
  for (const choice of shuffled(options, random)) {
    const item = button(choice, () => {
      if (choice === options[0]) return success();
      item.disabled = true;
      feedback.textContent = 'Try again. ' + hint;
    });
    block.append(item);
  }
  content.append(block, feedback);
}

function question(dino) {
  show(dino.name, 'Dinosaur detective');
  readAloud(dino.id + '-quiz');
  const image = picture(dino.id);
  image.className = 'banner';
  content.append(image);
  ask(dino.question, dino.choices, () => {
    if (save.stages[dino.index] === 4) advance(save, dino.index, 4);
    persist();
    refresh();
    show('That’s right!', dino.name, 'discovery');
    content.append(el('p', 'story', dino.question), el('h3', 'correct', dino.choices[0]));
    const count = save.stages.filter(n => n >= 4).length;
    stat(count + ' of 40 dinosaurs restored');
    const here = localDinosaurs();
    if (count === 40) action('See the ending', ending, 'star');
    if (here.every(d => save.stages[d.index] === 5)) {
      action('Field challenge', () => challenge(), 'medal');
    } else if (here.every(d => save.stages[d.index] >= 4)) {
      action('Back to lab', toLab, 'lab');
    } else action('Keep exploring', dismiss, 'compass');
    if (dino.region < 7 && available(save, dino.region + 1)) {
      stat('Expedition open · ' + expeditions[dino.region + 1].name);
    }
    action('Expeditions', atlas, 'map', false);
  }, 'Look back at the picture or listen to the story.', randomSource(8733 + dino.index * 127));
  action('Story', () => scene(dino), 'back', false);
}

function challenge(round = 0, group = shuffled(localDinosaurs())) {
  if (round === group.length) {
    save.badges[save.region] = true;
    persist();
    refresh();
    show('Field badge earned!', expeditions[save.region].name, 'discovery');
    content.append(badge(save.region));
    stat('You matched all five clues. You have ' + save.badges.filter(Boolean).length + ' of 8 field badges.');
    if (save.stages.every(n => n >= 4)) action('Ending', ending, 'star');
    action('Expeditions', atlas, 'map');
    return;
  }
  const d = group[round];
  show('Who am I?', 'Field challenge · ' + (round + 1) + ' of 5');
  readAloud(...d.clues.map((_, i) => d.id + '-' + i));
  const note = el('p', 'story', d.clues.join(' '));
  content.append(note);
  ask('Which dinosaur fits these clues?', [d.name, ...shuffled(group.filter(item => item !== d)).slice(0, 2).map(item => item.name)],
    () => challenge(round + 1, group), 'Fossil location · ' + d.place + '. About ' + d.age + ' million years ago.');
}

function shellCount(region) {
  return [1, 2, 4].filter(bit => save.shells[region] & bit).length;
}

function collectShell(index) {
  stopWalk();
  const region = save.region;
  save.shells[region] |= 1 << index;
  persist();
  refresh();
  if (save.shells[region] === 7) return fieldNote(region);
  show('Golden ammonite', 'Secret find · ' + shellCount(region) + ' of 3', 'discovery');
  readAloud('ammonite');
  content.append(tile(11));
  stat('Ammonites were sea animals with coiled shells. Find all three golden shells hidden on this map to hear a field note.');
  action('Keep looking', dismiss, 'compass');
}

function fieldNote(index) {
  const region = expeditions[index];
  show(region.title, region.name + ' · Field note', 'scene');
  const image = picture(region.map);
  image.className = 'banner';
  content.append(image);
  narration(region);
  action('Expeditions', atlas, 'map', false);
  action('Explore', dismiss, 'compass');
}

function ending() {
  if (save.stages.some(n => n < 4)) return;
  show(finale.title, 'Expedition complete · 40 dinosaurs', 'scene');
  content.append(picture('finale', 'A kingfisher overlooking a waterfall'));
  narration(finale);
  stat(save.stars.filter(n => n === 7).length + ' of 40 picture stars · ' + save.badges.filter(Boolean).length + ' of 8 field badges · ' + expeditions.filter(r => save.shells[r.index] === 7).length + ' of 8 field notes');
  action('Timeline', timeline, 'book', false);
  action('Expeditions', atlas, 'map');
}

function atlas() {
  show('Expeditions', 'Choose a map', 'atlas');
  stat('Restore one dinosaur to open the next map. Find three hidden golden shells on a map to unlock its field note.');
  const grid = el('div', 'regions');
  content.append(grid);
  for (const region of expeditions) {
    const i = region.index;
    const open = available(save, i);
    const group = save.stages.slice(i * 5, i * 5 + 5);
    const card = el('div', 'region');
    const enter = button('', () => travel(i));
    enter.disabled = !open;
    enter.append(picture(region.map + '-small'), el('strong', '', (i + 1) + '. ' + region.name));
    const stats = el('span', '', open ? group.filter(n => n >= 4).length + '/5 dinos · ' + shellCount(i) + '/3 shells' : 'Restore one in ' + expeditions[i - 1].name);
    stats.prepend(icon(!open ? 'lock' : save.badges[i] ? 'medal' : 'pin'));
    enter.append(stats);
    if (save.badges[i]) enter.append(badge(i));
    if (save.region === i) enter.classList.add('current');
    card.append(enter);
    if (save.shells[i] === 7) card.append(button('Field note', () => fieldNote(i), 'sound'));
    grid.append(card);
  }
  if (save.stages.every(n => n >= 4)) action('Ending', ending, 'star');
  action('Timeline', timeline, 'book', false);
}

function timeline() {
  show('Dinosaur timeline', save.stages.filter(n => n >= 4).length + ' of 40 restored', 'timeline');
  stat(save.stars.filter(n => n === 7).length + ' of 40 picture stars · Choose Spot it in a restored scene to earn a star.');
  stat('Oldest first. Bigger numbers mean longer ago. Each date shows one moment in a dinosaur’s history.');
  const nav = el('div', 'periods');
  content.append(nav);
  for (const [period, dates] of [['Triassic', '252–201'], ['Jurassic', '201–143'], ['Cretaceous', '143–66']]) {
    const section = el('section', period);
    const heading = el('h3', '', period);
    heading.append(el('small', '', dates + ' million years ago'));
    section.append(heading);
    const jump = button(period, () => { content.scrollTop += section.getBoundingClientRect().top - content.getBoundingClientRect().top - nav.offsetHeight; });
    nav.append(jump);
    const dinos = collection.filter(d => d.period === period).sort((a, b) => b.age - a.age);
    for (const d of dinos) {
      const row = button('', () => visit(d), null, 'entry');
      const n = save.stages[d.index];
      const open = available(save, d.region);
      const info = el('span', 'stack');
      const state = n >= 4 ? d.place : expeditions[d.region].name + (open ? ' · ' + n + '/3 finds' : ' · Locked');
      info.append(el('strong', '', d.name), el('small', '', state));
      row.append(el('b', '', d.age), n >= 4 ? picture(d.id + '-small') : icon(open ? 'compass' : 'lock'), info, icon(n >= 4 ? 'play' : 'next'));
      if (save.stars[d.index] === 7) {
        const star = icon('star');
        star.classList.add('award');
        star.setAttribute('aria-label', 'Picture hunt complete');
        star.removeAttribute('aria-hidden');
        row.insertBefore(star, row.lastChild);
      }
      row.disabled = !open;
      section.append(row);
    }
    content.append(section);
  }
  heading('66 million years ago → Today');
  stat('An asteroid struck Earth. All non-bird dinosaurs died out. Birds are the dinosaurs that survived.');
  if (save.stages.every(n => n >= 4)) action('Ending', ending, 'star');
  action('Expeditions', atlas, 'map', false);
}

function help() {
  show('How to play', 'Fossil Quest');
  narration(guide);
  for (const [title, description] of [
    ['Move around', 'Tap a path to walk. Drag to look around. Use arrow keys and Enter to choose a spot, or steer along paths with W, A, S, D and press E nearby. The compass button below the map follows your next clue.'],
    ['Dig and rebuild', 'Find three fossils from one dig. Each puzzle has a Hint button. Pick a full set in the lab to rebuild a picture. Tap two pieces to swap them.'],
    ['Explore all eight maps', 'Select the map name, then Expeditions to travel. Restore one dinosaur per map to open the next. Answer all five questions on a map to try its badge challenge. Look for three golden spiral shells on each map for a bonus story.'],
    ['Real bones, imagined places', 'The maps are made up. The fossil tiles are symbols. Real fossils give clues about ancient life. The pictures show one possibility. Colors, movements and some body parts are guesses. Dates are rounded and may change with new finds.'],
    ['Your progress', temporary ? 'Storage is unavailable. Progress lasts for this visit.' : 'This browser saves each finished puzzle, story and award. Finish a puzzle before closing it to keep the result.']
  ]) {
    heading(title);
    stat(description);
  }
  content.append(button('Reset progress', reset, null, 'reset'));
  action('Back to map', dismiss, 'map');
}

function reset() {
  show('Start from scratch?', 'Reset progress');
  stat('This will erase every fossil, story unlock, shell and badge in this browser. You cannot undo it.');
  action('Keep playing', dismiss, 'back');
  action('Erase progress', () => { save = newGame(); audioIcon(); travel(0); }, null, false);
}

for (const [id, open] of Object.entries({ bag, timeline, help, maps: overview, home: toLab })) {
  $('#' + id).onclick = () => {
    stopWalk();
    mission();
    open();
  };
}
travel(save.region);

function badge(i) {
  const medal = el('span', 'badge');
  medal.setAttribute('role', 'img');
  medal.setAttribute('aria-label', expeditions[i].name + ' badge');
  medal.style.backgroundPosition = (i % 4) * 100 / 3 + '% ' + Math.floor(i / 4) * 100 + '%';
  return medal;
}

function overview() {
  const region = expeditions[save.region];
  show(region.name, 'Field map · ' + region.period, 'atlas');
  stat('Tap a numbered dig or the lab to walk there. Back in the field, drag to look for golden shells.');
  const map = el('div', 'overview');
  map.append(picture(region.map));
  content.append(map);
  const pins = [];
  function pin(node, point) {
    pins.push({ node, point });
    map.append(node);
  }
  function arrange() {
    const width = map.clientWidth;
    const height = width * 2 / 3;
    const placed = [];
    for (const { node, point } of pins) {
      const x = point[0] * width / 768;
      const y = point[1] * height / 512;
      const gap = node.offsetWidth + 4;
      let spot = [x, y];
      // Try nearby positions in expanding rings so close digs stay tappable on phones.
      for (let i = 0; i < 160 && placed.some(p => Math.max(Math.abs(p[0] - spot[0]), Math.abs(p[1] - spot[1])) < gap); i++) {
        const radius = (1 + Math.floor(i / 16)) * 6;
        const angle = i * Math.PI / 8;
        spot = [clamp(x + Math.cos(angle) * radius, gap / 2, width - gap / 2),
          clamp(y + Math.sin(angle) * radius, gap / 2, height - gap / 2)];
      }
      place(node, spot);
      if (node.tagName === 'BUTTON') placed.push(spot);
    }
  }
  const you = picture('front', 'You are here');
  you.className = 'here';
  pin(you, position);
  for (const { point, click, label, node } of points) {
    if (node.classList.contains('shell')) continue;
    const mark = button(label.startsWith('Dig') ? label.split(' ')[1] : '', click, label.startsWith('Dig') ? null : 'lab');
    mark.setAttribute('aria-label', label);
    pin(mark, point);
  }
  const observer = new ResizeObserver(arrange);
  observer.observe(map);
  cleanup = () => observer.disconnect();
  arrange();
  const shells = shellCount(save.region);
  if (shells < 3) {
    const hint = button('Shell hint · ' + shells + ' of 3 found', () => {
      const hidden = points.find(p => p.node.classList.contains('shell'));
      const reveal = button('', () => {
        dismiss();
        lookAt(hidden.point);
        hidden.node.focus({ preventScroll: true });
      }, null, 'reveal');
      reveal.append(picture('shell', 'Show this shell on the map'));
      pin(reveal, hidden.point);
      arrange();
      hint.disabled = true;
      hint.textContent = 'Tap the shell to look nearby';
    }, 'hint');
    content.append(hint);
  } else content.append(button('Play field note', () => fieldNote(save.region), 'sound'));
  action('Expeditions', atlas, 'map');
  action('Back', dismiss, 'back', false);
}

function spot(dino) {
  if (save.stages[dino.index] < 4) return;
  show('Spot it', dino.name + ' · Picture hunt', 'hunt');
  const targets = details[dino.id];
  const image = button('', choose, null, 'search');
  image.append(picture(dino.id, dino.name));
  image.setAttribute('aria-label', 'Use arrow keys to move the pointer and Enter to select a detail');
  const reticle = el('span', 'reticle');
  image.append(reticle);
  const checklist = el('div', 'checklist');
  const status = el('p', 'feedback');
  status.setAttribute('role', 'status');
  const prompt = el('p', 'instruction', 'Tap three details in the picture.');
  content.append(prompt, image, checklist, status);
  let marks = save.stars[dino.index] === 7 ? 0 : save.stars[dino.index];
  let x = 50;
  let y = 50;
  function move() {
    reticle.style.left = x + '%';
    reticle.style.top = y + '%';
  }
  move();
  image.onkeydown = event => {
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    x = clamp(x + 4 * ((event.key === 'ArrowRight') - (event.key === 'ArrowLeft')), 2, 98);
    y = clamp(y + 5 * ((event.key === 'ArrowDown') - (event.key === 'ArrowUp')), 2, 98);
    move();
  };
  function marker(i, kind) {
    const [, cx, cy] = targets[i];
    const circle = el('span', kind);
    circle.style.left = cx + '%';
    circle.style.top = cy + '%';
    circle.append(icon(kind === 'match' ? 'check' : 'hint'));
    image.append(circle);
  }
  function update() {
    checklist.replaceChildren();
    image.querySelectorAll('.match,.suggestion').forEach(node => node.remove());
    targets.forEach(([label], i) => {
      const hit = marks & (1 << i);
      const item = el('span', hit ? 'correct' : '', label);
      item.prepend(icon('check'));
      if (hit) {
        marker(i, 'match');
      }
      checklist.append(item);
    });
    if (marks === 7) {
      image.disabled = true;
      status.textContent = 'Picture star earned! ' + save.stars.filter(n => n === 7).length + ' of 40 stars';
      actions.replaceChildren();
      action('Timeline', timeline, 'book', false);
      action('Quiz', () => question(dino), 'help');
    }
  }
  function choose(event) {
    const bounds = image.getBoundingClientRect();
    if (event.detail) {
      x = (event.clientX - bounds.left) / bounds.width * 100;
      y = (event.clientY - bounds.top) / bounds.height * 100;
      move();
    }
    const index = targets.findIndex(([, cx, cy, rx = 7, ry = 11], i) =>
      !(marks & (1 << i)) && Math.hypot((x - cx) / Math.max(rx, 2400 / bounds.width),
        (y - cy) / Math.max(ry, 2400 / bounds.height)) <= 1);
    if (index < 0) {
      status.textContent = 'Keep looking. Try a hint if you need one.';
      return;
    }
    status.textContent = 'You found ' + targets[index][0] + '!';
    marks |= 1 << index;
    save.stars[dino.index] |= marks;
    persist();
    update();
  }
  readAloud(dino.id + '-spot');
  action('Story', () => scene(dino), 'back', false);
  action('Hint', () => {
    const index = targets.findIndex((_, i) => !(marks & (1 << i)));
    image.querySelector('.suggestion')?.remove();
    marker(index, 'suggestion');
    [, x, y] = targets[index];
    move();
    status.textContent = 'Look for ' + targets[index][0] + ' here.';
    image.focus({ preventScroll: true });
  }, 'hint');
  update();
}
