const path = require('path');
const fs = require('fs');
const { JSDOM } = require('jsdom');
const { collection, expeditions, guide, finale, specimens } = require('../../games/fossil-quest/collection');
const { details, searchPrompt } = require('../../games/fossil-quest/details');
const { landscapes, route, distance, nextJunction } = require('../../games/fossil-quest/paths');
const { newGame, readSave, advance, available, randomSource } = require('../../games/fossil-quest/progress');
const { pipes, connected, rotate, trail, neighbors, blocks, puzzleNumber } = require('../../games/fossil-quest/puzzles');

const root = path.join(__dirname, '../../games/fossil-quest');
const source = file => fs.readFileSync(path.join(root, file), 'utf8');

describe('Fossil Quest', () => {
  test('is a self-contained English game with local reconstructions, clues and narration', () => {
    const html = source('index.html');
    expect(html).toContain('lang="en"');
    expect(html).toContain('/css/color-theme.css');
    expect(html).not.toMatch(/https?:|dinosaur-history|on(click|load)=/);
    expect(collection).toHaveLength(40);
    expect(expeditions).toHaveLength(8);
    expect(new Set(collection.map(d => d.id)).size).toBe(40);
    const clips = [guide.id, finale.id, 'ammonite', 'restore', 'brush', 'pairs', 'survey', 'pathfinder',
      'plumbing', 'sequence', 'mosaic', 'strata', ...expeditions.map(r => r.id)];
    for (const d of collection) {
      expect(d.pieces).toHaveLength(3);
      expect(d.pieces.every(i => specimens[i])).toBe(true);
      expect(d.clues.every(clue => d.story.includes(clue))).toBe(true);
      expect(new Set(d.choices).size).toBe(3);
      expect(d.period).toBe(d.age > 201 ? 'Triassic' : d.age > 143 ? 'Jurassic' : 'Cretaceous');
      expect(details[d.id]).toHaveLength(3);
      for (const [label, x, y] of details[d.id]) {
        expect(searchPrompt(d.id)).toContain(label);
        expect(x > 0 && x < 100 && y > 0 && y < 100).toBe(true);
      }
      clips.push(d.id, ...[0, 1, 2, 'spot', 'quiz'].map(n => d.id + '-' + n));
    }
    const audio = source('AUDIO.md');
    expect(clips).toHaveLength(260);
    for (const id of clips) {
      const file = 'audio/' + id + '.mp3';
      expect(audio).toContain(file);
      const bytes = fs.readFileSync(path.join(root, file));
      expect(bytes.length).toBeGreaterThan(3000);
      expect(bytes.toString('ascii', 0, 3)).toBe('ID3');
    }
    const art = [...collection.map(d => d.id), ...expeditions.map(r => r.map)];
    for (const id of [...art, ...art.map(id => id + '-small'), 'front', 'back', 'skull', 'dig',
      'shell', 'badges', 'specimens', 'earth', 'lab', 'finale']) {
      const bytes = fs.readFileSync(path.join(root, 'art', id + '.webp'));
      expect(bytes.toString('ascii', 8, 12)).toBe('WEBP');
    }
  });

  test.each(landscapes.map((map, i) => [i + 1, map]))('all digs in map %i connect to the lab', (_, map) => {
    const { sites, shells, trails, start, lab } = map;
    expect(sites).toHaveLength(15);
    expect(shells).toHaveLength(3);
    expect([[1, 0], [0, 1], [-1, 0], [0, -1]].some(direction => nextJunction(trails, start, direction))).toBe(true);
    let previous = start;
    for (const site of [...sites, lab]) {
      const walk = route(trails, previous, site);
      expect(distance(previous, walk[0])).toBeLessThan(0.01);
      expect(distance(walk.at(-1), site)).toBeLessThan(26);
      expect(route(trails, site, lab).at(-1)).toEqual(lab);
      previous = walk.at(-1);
    }
  });

  test('checks generated cable and trail solutions and balances all 120 field games', () => {
    const frequency = Array(8).fill(0);
    for (const d of collection) {
      const kinds = [0, 1, 2].map(stage => puzzleNumber(d.index, stage));
      expect(new Set(kinds).size).toBe(3);
      kinds.forEach((kind, stage) => {
        frequency[kind]++;
        const random = randomSource(737 + d.index * 1753 + stage * 7919);
        const level = Math.min(2, Math.floor(d.region / 3) + (stage === 2 ? 1 : 0));
        if (kind === 2) {
          const size = 4 + level;
          const links = pipes(size, random);
          expect(connected(links, size).size).toBe(size * size);
          expect(links.map(rotate).map(rotate).map(rotate).map(rotate)).toEqual(links);
        } else if (kind === 5) {
          const size = 5 + level;
          const solution = trail(size, random);
          expect(solution.length).toBeGreaterThan(15);
          expect(new Set(solution).size).toBe(solution.length);
          solution.slice(1).forEach((step, i) => expect(neighbors(solution[i], size)).toContain(step));
        }
      });
    }
    expect(frequency).toEqual(Array(8).fill(15));
    expect(blocks([true, true, false, true])).toBe('2 1');
    expect(blocks([false, false])).toBe('0');
  });

  test('progression requires three different steps and a lab reconstruction', () => {
    const save = newGame();
    expect(advance(save, 5, 0)).toBe(false);
    expect(advance(save, 0, 3)).toBe(false);
    for (const stage of [0, 1, 2, 3]) {
      expect(available(save, 1)).toBe(false);
      expect(advance(save, 0, stage)).toBe(true);
      expect(advance(save, 0, stage)).toBe(false);
    }
    expect(available(save, 1)).toBe(true);
    expect(advance(save, 5, 0)).toBe(true);
    expect(readSave(JSON.stringify(save))).toEqual(save);
    expect(advance(save, -1, 0)).toBe(false);
  });

  test('rejects corrupt, oversized, impossible and unexpected save values', () => {
    expect(readSave('{')).toEqual(newGame());
    expect(readSave(' '.repeat(1100) + JSON.stringify({ ...newGame(), muted: true }))).toEqual(newGame());
    for (const invalid of [
      { region: 1 }, { region: -1 }, { region: '0' }, { muted: '<script>' }, { stages: [] },
      { stars: Array(40).fill(7) }, { stages: Array(40).fill(6) }, { shells: Array(8).fill(8) }, { badges: Array(8).fill(true) },
      { stages: [...Array(39).fill(0), 3] }, { shells: Array(8).fill(1) }
    ]) expect(readSave(JSON.stringify({ ...newGame(), ...invalid }))).toEqual(newGame());
    expect(readSave(JSON.stringify({ ...newGame(), image: 'https://example.org' }))).toEqual(newGame());
  });

  test('works without browser storage and keeps unearned scenes closed', () => {
    const dom = new JSDOM(source('index.html'), { runScripts: 'outside-only', pretendToBeVisual: true });
    try {
      const { window } = dom;
      window.matchMedia = () => ({ matches: true });
      window.HTMLMediaElement.prototype.pause = jest.fn();
      const scripts = [...window.document.querySelectorAll('script[src]')].map(script => source(script.src));
      window.eval(scripts.join('\n') + '\nscene(collection[0]); ending(); travel(7);');
      expect(window.document.querySelector('dialog').open).toBe(false);
      expect(window.document.querySelector('#toast').textContent).toContain('Storage unavailable');
      expect(window.document.querySelector('#terrain').src).toBe('art/map.webp');
      expect(window.document.querySelectorAll('.dig')).toHaveLength(5);
      expect(window.document.querySelector('audio').src).toBe('');
    } finally {
      dom.window.close();
    }
  });
});
