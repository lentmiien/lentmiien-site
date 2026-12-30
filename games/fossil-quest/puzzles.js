function shuffled(items, random = Math.random) {
  const array = items.slice();
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Repeatable puzzles let players leave and retry the same board after a break.
function range(n) {
  return Array.from({ length: n }, (_, i) => i);
}

function neighbors(i, size) {
  return [i >= size ? i - size : -1, i % size < size - 1 ? i + 1 : -1,
    i < size * (size - 1) ? i + size : -1, i % size ? i - 1 : -1];
}

function pipes(size, random) {
  const links = Array(size * size).fill(0);
  const seen = new Set([0]);
  const stack = [0];
  while (stack.length) {
    const i = stack.at(-1);
    const options = neighbors(i, size);
    const next = shuffled(options, random).find(j => j >= 0 && !seen.has(j));
    if (next === undefined) {
      stack.pop();
    } else {
      const direction = options.indexOf(next);
      links[i] |= 1 << direction;
      links[next] |= 1 << ((direction + 2) % 4);
      seen.add(next);
      stack.push(next);
    }
  }
  return links;
}

function connected(links, size) {
  const active = new Set([0]);
  for (const i of active) {
    neighbors(i, size).forEach((j, direction) => {
      if (j >= 0 && (links[i] & (1 << direction)) && (links[j] & (1 << ((direction + 2) % 4)))) active.add(j);
    });
  }
  return active;
}

function rotate(mask) {
  return ((mask << 1) & 15) | (mask >> 3);
}

// Keep the longest of bounded walks. A snake provides a guaranteed fallback.
function trail(size, random) {
  let best = [];
  for (let attempt = 0; attempt < 70; attempt++) {
    const route = [Math.floor(random() * size * size)];
    while (route.length < size * size - 3) {
      const next = shuffled(neighbors(route.at(-1), size), random).find(j => j >= 0 && !route.includes(j));
      if (next === undefined) break;
      route.push(next);
    }
    if (route.length > best.length) best = route;
  }
  if (best.length >= size * size * 0.65) return best;
  return range(size * size - 3).map(i => Math.floor(i / size) % 2 ? i + size - 1 - 2 * (i % size) : i);
}

function blocks(bits) {
  const runs = bits.map(Number).join('').split(/0+/).filter(Boolean).map(s => s.length);
  return runs.join(' ') || '0';
}

function puzzleNumber(index, stage) {
  return (index + stage * 3) % 8;
}

function fieldPuzzle(dino) {
  const stage = save.stages[dino.index];
  if (stage >= 3) return;
  const kinds = [brush, pairs, plumbing, sequence, survey, pathfinder, strata, mosaic];
  puzzle(dino, stage, kinds[puzzleNumber(dino.index, stage)]);
}

function puzzle(dino, stage, build) {
  const labWork = stage === 3;
  const random = randomSource(737 + dino.index * 1753 + stage * 7919);
  const level = Math.min(2, Math.floor(dino.region / 3) + (stage === 2 ? 1 : 0));
  const piece = dino.pieces[stage];
  const title = labWork ? 'Research lab · Reconstruction' : 'Dig ' + (dino.index % 5 + 1) + ' · Fossil ' + (stage + 1) + ' of 3';
  const board = el('div', 'board');
  const message = el('p', 'feedback');
  message.setAttribute('role', 'status');
  const instruction = el('p', 'instruction');
  const tools = el('div', 'puzzle-tools');
  let done = false;
  let timer;

  function start(name, directions, columns, hint) {
    show(name, title, 'puzzle');
    readAloud(build.name);
    instruction.textContent = directions;
    content.append(instruction, board, message, tools);
    board.style.setProperty('--cols', columns);
    action('Hint', () => { if (!done) hint(); }, 'hint', false);
    action('Start over', () => puzzle(dino, stage, build), null, false);
    cleanup = () => { done = true; clearTimeout(timer); };
  }
  function finish() {
    if (done || !advance(save, dino.index, stage)) return;
    done = true;
    clearTimeout(timer);
    persist();
    refresh();
    if (labWork) {
      scene(dino);
    } else {
      found(dino, stage);
    }
  }
  function after(ms, callback) {
    clearTimeout(timer);
    timer = setTimeout(() => { if (!done) callback(); }, ms);
  }
  function cells(count, click) {
    return range(count).map(i => {
      const node = button('', () => { if (!done) click(i); }, null, 'cell');
      node.setAttribute('aria-label', 'Tile ' + (i + 1));
      board.append(node);
      return node;
    });
  }
  build({ start, board, message, tools, dino, piece, random, level, cells, finish, after });
}

function brush({ start, board, message, piece, random, level, cells, finish }) {
  const size = 5 + level;
  const depth = range(size * size).map(() => random() < 0.42 ? 2 : 1);
  const total = depth.reduce((a, b) => a + b);
  let left = total;
  start('Brush away the soil', 'Swipe or tap to brush. Brush darker patches twice until the fossil is clear.', size, () => {
    depth.map((n, i) => n ? i : -1).filter(i => i >= 0).slice(0, 5).forEach(sweep);
  });
  board.classList.add('brush');
  board.append(tile(piece));
  const nodes = cells(depth.length, sweep);
  function paint(i) {
    nodes[i].dataset.depth = depth[i];
    nodes[i].setAttribute('aria-label', 'Patch ' + (i + 1) + ', ' + depth[i] + ' layers');
    message.textContent = Math.round((total - left) / total * 100) + '% uncovered';
  }
  function sweep(i) {
    if (!depth[i]) return;
    depth[i]--;
    left--;
    paint(i);
    if (!left) finish();
  }
  nodes.forEach((node, i) => {
    node.style.backgroundPosition = (random() * 100) + '% ' + (random() * 100) + '%';
    paint(i);
  });
  let last = -1;
  function swipe(event) {
    const index = nodes.indexOf(document.elementFromPoint(event.clientX, event.clientY));
    if (index !== last && index >= 0) sweep(index);
    last = index;
  }
  board.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return;
    board.setPointerCapture(event.pointerId);
    last = -1;
    swipe(event);
  };
  board.onpointermove = event => { if (board.hasPointerCapture(event.pointerId)) swipe(event); };
  board.addEventListener('click', event => { if (event.detail) event.stopPropagation(); }, true);
}

function pairs({ start, board, message, piece, random, level, cells, finish, after }) {
  const count = [8, 10, 12][level];
  const types = [piece, ...shuffled(range(16).filter(i => i !== piece), random).slice(0, count - 1)];
  const deck = shuffled([...types, ...types], random);
  let first = -1;
  let busy = false;
  const matched = new Set();
  start('Match the fossils', 'Turn over two stones. Find all the matching pairs. Take as many turns as you like.', level === 1 ? 5 : level === 2 ? 6 : 4, () => {
    if (busy) return;
    if (first < 0) turn(deck.findIndex((_, i) => !matched.has(i)));
    turn(deck.findIndex((type, j) => j !== first && type === deck[first]));
  });
  board.classList.add('pairs');
  const nodes = cells(deck.length, turn);
  function hide(i) {
    nodes[i].replaceChildren(icon('shell'));
    nodes[i].setAttribute('aria-label', 'Flip stone ' + (i + 1));
  }
  function turn(i) {
    if (busy || i === first || matched.has(i)) return;
    nodes[i].replaceChildren(tile(deck[i]));
    nodes[i].setAttribute('aria-label', specimens[deck[i]]);
    if (first < 0) {
      first = i;
    } else if (deck[i] === deck[first]) {
      for (const j of [first, i]) {
        nodes[j].disabled = true;
        matched.add(j);
      }
      first = -1;
      message.textContent = matched.size / 2 + ' of ' + count + ' pairs found';
      if (matched.size === deck.length) finish();
    } else {
      busy = true;
      after(850, () => { hide(i); hide(first); first = -1; busy = false; });
    }
  }
  nodes.forEach((_, i) => hide(i));
  message.textContent = count + ' pairs to find';
}

function plumbing({ start, board, message, random, level, cells, finish }) {
  const size = level + 4;
  const answer = pipes(size, random);
  const links = answer.map(mask => range(Math.floor(random() * 4)).reduce(rotate, mask));
  if (connected(links, size).size === links.length) links[0] = rotate(links[0]);
  start('Power the scanner', 'Tap a cable to turn it. Connect every tile to the star in the top left. Connected tiles glow.', size, () => {
    const i = answer.findIndex((mask, i) => links[i] !== mask);
    links[i] = answer[i];
    nodes[i].classList.add('hinted');
    update();
  });
  board.classList.add('pipes');
  const nodes = cells(links.length, i => {
    nodes[i].classList.remove('hinted');
    links[i] = rotate(links[i]);
    update();
  });
  function update() {
    const active = connected(links, size);
    nodes.forEach((node, i) => {
      node.replaceChildren();
      const directions = [];
      for (let d = 0; d < 4; d++) {
        if (!(links[i] & (1 << d))) continue;
        const wire = el('i');
        wire.style.transform = 'rotate(' + 90 * d + 'deg)';
        node.append(wire);
        directions.push(['up', 'right', 'down', 'left'][d]);
      }
      node.append(i ? el('b') : icon('star'));
      node.classList.toggle('lit', active.has(i));
      node.setAttribute('aria-label', (active.has(i) ? 'Powered ' : 'Unpowered ') + directions.join(' and '));
    });
    message.textContent = active.size + ' of ' + links.length + ' powered';
    if (active.size === links.length) finish();
  }
  update();
}

function sequence({ start, board, message, tools, random, level, cells, finish, after }) {
  const size = level === 2 ? 4 : 3;
  const steps = shuffled(range(size * size), random).slice(0, 6 + level);
  let length = 3;
  let cursor = 0;
  let showing = false;
  start('Remember the tracks', 'Watch the tracks, then tap them in the same order. Each round adds one more step.', size, () => {
    if (!showing) tap(steps[cursor]);
  });
  board.classList.add('sequence');
  const nodes = cells(size * size, tap);
  const replay = button('Show again', demonstrate, 'play');
  tools.append(replay);
  function clear() {
    nodes.forEach((node, i) => {
      node.replaceChildren();
      node.classList.remove('lit');
      node.setAttribute('aria-label', 'Track ' + (i + 1));
    });
  }
  function light(i, n) {
    nodes[i].classList.add('lit');
    nodes[i].append(tile(6), el('b', '', n));
    nodes[i].setAttribute('aria-label', 'Track ' + (i + 1) + ', step ' + n);
  }
  function demonstrate() {
    showing = replay.disabled = true;
    clear();
    cursor = 0;
    message.textContent = 'Watch ' + length + ' tracks…';
    function step() {
      if (cursor < length) {
        light(steps[cursor], cursor + 1);
        cursor++;
        after(570, step);
      } else {
        showing = replay.disabled = false;
        clear();
        cursor = 0;
        message.textContent = 'Your turn · 0 of ' + length;
      }
    }
    after(520, step);
  }
  function tap(i) {
    if (showing) return;
    if (i !== steps[cursor]) {
      message.textContent = 'Try another track, or watch again.';
      return;
    }
    light(i, ++cursor);
    message.textContent = cursor + ' of ' + length + ' tracks';
    if (cursor < length) return;
    if (length === steps.length) return finish();
    showing = replay.disabled = true;
    length++;
    after(500, demonstrate);
  }
  demonstrate();
}

function survey({ start, board, message, tools, random, level, cells, finish }) {
  const size = level + 4;
  const answer = range(size * size).map(() => random() < 0.55);
  answer[0] = true;
  const bits = answer.map(() => false);
  const lines = range(size * 2).map(i => range(size).map(j => i < size ? i * size + j : j * size + i - size));
  const targets = lines.map(line => blocks(line.map(i => answer[i])));
  const labels = targets.map(t => el('b', '', t));
  start('Scan the rock', 'Tap squares to mark buried rock. Numbers show groups in each row and column. “2 1” means two together, a gap, then one. Match every line.', size + 1, () => {
    const i = bits.findIndex((bit, i) => bit !== answer[i]);
    set(i);
    nodes[i].classList.add('hinted');
  });
  board.classList.add('survey');
  let cross = false;
  const mode = button('Mark empty', () => {
    cross = !cross;
    mode.setAttribute('aria-pressed', cross);
    mode.textContent = cross ? 'Back to marking rock' : 'Mark empty';
  });
  tools.append(mode);
  const nodes = cells(bits.length, i => {
    nodes[i].classList.remove('hinted');
    if (cross && !bits[i]) {
      nodes[i].textContent = nodes[i].textContent ? '' : '×';
      return;
    }
    set(i);
  });
  board.replaceChildren(el('span'), ...labels.slice(size));
  range(size).forEach(i => board.append(labels[i], ...nodes.slice(i * size, (i + 1) * size)));
  function set(i) {
    bits[i] = !bits[i];
    nodes[i].textContent = '';
    nodes[i].classList.toggle('lit', bits[i]);
    nodes[i].setAttribute('aria-pressed', bits[i]);
    update();
  }
  function update() {
    let matches = 0;
    lines.forEach((line, i) => {
      const correct = blocks(line.map(j => bits[j])) === targets[i];
      labels[i].classList.toggle('correct', correct);
      if (correct) matches++;
    });
    message.textContent = matches + ' of ' + lines.length + ' lines match';
    if (matches === lines.length) finish();
  }
  update();
}

function pathfinder({ start, board, message, tools, random, level, cells, finish }) {
  const size = 5 + level;
  const solution = trail(size, random);
  let path = [solution[0]];
  start('Lay a safe trail', 'Start at the pin. Visit every open tile once, moving up, down or sideways. Tap a visited tile to go back.', size, () => {
    const wrong = path.findIndex((n, i) => solution[i] !== n);
    if (wrong >= 0) path = path.slice(0, wrong);
    path.push(solution[path.length]);
    update();
  });
  board.classList.add('trail');
  const nodes = cells(size * size, i => {
    if (path.includes(i)) path = path.slice(0, path.indexOf(i) + 1);
    else if (neighbors(path.at(-1), size).includes(i)) path.push(i);
    else {
      message.textContent = 'Step to a square next to the pin.';
      return;
    }
    update();
  });
  const undo = button('One step back', () => { if (path.length > 1) path.pop(); update(); }, 'back');
  tools.append(undo);
  function update() {
    const possible = neighbors(path.at(-1), size).filter(i => solution.includes(i) && !path.includes(i));
    nodes.forEach((node, i) => {
      const visited = path.indexOf(i);
      node.disabled = !solution.includes(i);
      node.classList.toggle('lit', visited >= 0);
      node.classList.toggle('option', possible.includes(i));
      node.replaceChildren();
      if (visited >= 0) node.append(i === path.at(-1) ? icon('pin') : String(visited + 1));
    });
    undo.disabled = path.length < 2;
    message.textContent = possible.length ? path.length + ' of ' + solution.length + ' visited' : 'Dead end. Go back or use a hint.';
    if (path.length === solution.length) finish();
  }
  update();
}

function strata({ start, board, message, random, level, cells, finish }) {
  const size = level + 5;
  let round = 1;
  let next, order, nodes;
  start('Sort the rock layers', 'Collect samples from oldest to youngest. A bigger number of millions of years ago means older.', 1, () => pick(order[next]));
  board.classList.add('strata');
  function deal() {
    board.replaceChildren();
    next = 0;
    const ages = shuffled(range(186).map(i => i + 66), random).slice(0, size);
    const fossils = shuffled(range(16), random);
    order = range(size).sort((a, b) => ages[b] - ages[a]);
    nodes = cells(size, pick);
    nodes.forEach((node, i) => {
      node.append(tile(fossils[i]), el('strong', '', ages[i]), 'million years ago');
    });
    message.textContent = 'Round ' + round + ' of 4 · Find the oldest';
  }
  function pick(i) {
    if (order[next] !== i) {
      message.textContent = 'Look for the largest number left.';
      return;
    }
    nodes[i].disabled = true;
    nodes[i].append(icon('check'));
    next++;
    message.textContent = 'Round ' + round + ' of 4 · ' + next + ' of ' + size + ' collected';
    if (next === size) {
      if (round === 4) finish();
      else { round++; deal(); }
    }
  }
  deal();
}

function mosaic({ start, board, message, piece, random, level, cells, finish }) {
  const size = level + 3;
  const turns = range(size * size).map(() => Math.floor(random() * 4));
  turns[0] = 1;
  start('Repair the slab', 'Turn each piece until the fossil fits together. An upright piece locks in place.', size, () => {
    const i = turns.findIndex(n => n);
    turns[i] = 0;
    update();
  });
  board.classList.add('mosaic');
  const nodes = cells(turns.length, i => {
    turns[i] = (turns[i] + 1) % 4;
    update();
  });
  nodes.forEach((node, i) => {
    const stone = tile(piece);
    stone.style.width = stone.style.height = size * 100 + '%';
    stone.style.left = -(i % size) * 100 + '%';
    stone.style.top = -Math.floor(i / size) * 100 + '%';
    node.append(stone);
  });
  function update() {
    nodes.forEach((node, i) => {
      node.style.transform = 'rotate(' + 90 * turns[i] + 'deg)';
      node.disabled = !turns[i];
    });
    const left = turns.filter(Boolean).length;
    message.textContent = left + ' pieces still need turning';
    if (!left) finish();
  }
  update();
}

function restore({ start, board, message, tools, dino, random, level, cells, finish }) {
  const cols = 4 + level;
  const rows = cols - 1;
  const order = shuffled(range(cols * rows), random);
  let selected = -1;
  start('Rebuild the scene', 'Tap two picture pieces to swap them. Pieces lock when they reach the right spot.', cols, () => {
    const i = order.findIndex((value, i) => value !== i);
    swap(i, order.indexOf(i));
  });
  board.classList.add('restore');
  const nodes = cells(order.length, i => {
    if (selected < 0) {
      selected = i;
      nodes[i].classList.add('chosen');
      message.textContent = 'Now tap another loose piece.';
    } else {
      swap(selected, i);
    }
  });
  const preview = picture(dino.id, 'Reference picture');
  preview.hidden = true;
  tools.append(button('Peek at picture', () => {
    preview.hidden = !preview.hidden;
    board.classList.toggle('peeking', !preview.hidden);
  }, 'zoom'));
  board.append(preview);
  function swap(a, b) {
    [order[a], order[b]] = [order[b], order[a]];
    selected = -1;
    preview.hidden = true;
    board.classList.remove('peeking');
    update();
  }
  function update() {
    nodes.forEach((node, i) => {
      const piece = order[i];
      node.style.backgroundImage = 'url("art/' + dino.id + '.webp")';
      node.style.backgroundSize = cols * 100 + '% ' + rows * 100 + '%';
      node.style.backgroundPosition = (piece % cols) * 100 / (cols - 1) + '% ' + Math.floor(piece / cols) * 100 / (rows - 1) + '%';
      node.classList.remove('chosen');
      node.disabled = i === piece;
      node.setAttribute('aria-label', 'Position ' + (i + 1) + ', piece ' + (piece + 1));
    });
    const loose = order.filter((p, i) => p !== i).length;
    message.textContent = order.length - loose + ' of ' + order.length + ' pieces in place';
    if (!loose) finish();
  }
  update();
}

if (typeof module !== 'undefined') module.exports = { neighbors, pipes, connected, rotate, trail, blocks, puzzleNumber };
