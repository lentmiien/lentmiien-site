const fs = require('fs');
const vm = require('vm');
const path = require('path');
const express = require('express');
const gzip = require('express-static-gzip');
const { guardStaticMedia } = require('../../services/gptImageStorageService');
const story = require('../../games/lentmanc_game_v2/js/story');
const chapters = require('../../games/lentmanc_game_v2/js/chapters');
const dialogue = require('../../games/lentmanc_game_v2/js/dialogue');
const journey = require('../../games/lentmanc_game_v2/js/journey');
const field = require('../../games/lentmanc_game_v2/js/field');

const root = path.resolve(__dirname, '../..');
const game = path.join(root, 'games/lentmanc_game_v2');
const play = (state, ...events) =>
  events.reduce((current, event) => journey.commit(current, event.split('/')), state);
const fork = play(journey.fresh(), 'copper', 'bell', 'fox/yes', 'ridge/help', 'home', 'bram/sit');

function villages(route, clues = true) {
  return route === 'green'
    ? play(
        fork,
        'cael/who/how/go/green',
        'reed',
        ...(clues ? ['gauge', 'mira/tide'] : ['mira/bank']),
        'secondAsh',
        'rope',
        'marker'
      )
    : play(
        fork,
        'cael/go/ash',
        'mill',
        ...(clues ? ['sluice', 'nell/water'] : ['nell/rope']),
        'secondGreen',
        'silt',
        'owen'
      );
}

describe('Story guidance and optional deliveries', () => {
  const summary = (state) =>
    chapters
      .recap(state.facts)
      .map((entry) => entry.text)
      .join(' ');

  test('the opening explains Aren’s errand and updates in any gathering order without revealing later events', () => {
    const start = journey.fresh();
    const guide = chapters.guide(start.facts);
    expect(guide).toMatchObject({ number: 1, place: 'Birchwood', speaker: 'aren' });
    expect(guide.reason).toContain('courier');
    expect(guide.main.map((p) => p.id)).toEqual(['copper', 'bell', 'fox']);
    expect(guide.optional.map((p) => p.id)).toEqual(['sigil']);
    expect(guide.reason + summary(start)).not.toMatch(/fire|died|warden|Edric|Veyra|queen/i);
    const partial = play(start, 'fox/stay', 'sigil', 'bell');
    expect(chapters.guide(partial.facts).objective).toContain('2/3');
    expect(chapters.guide(partial.facts).main.map((p) => p.id)).toEqual(['copper']);
    expect(chapters.guide(partial.facts).optional).toEqual([]);
    expect(chapters.guide(play(partial, 'copper').facts).main[0].id).toBe('ridge');
    const arriving = play(partial, 'copper', 'ridge/watch');
    expect(summary(arriving)).not.toMatch(/died|warden|Veyra/);
    expect(summary(play(arriving, 'home'))).toContain('Nessa and Tomas');
  });

  test.each(['green', 'ash'])('chapter order, losses and the running gate count follow the %s road', (route) => {
    const second = route === 'green' ? 'ash' : 'green';
    const start = villages(route, false);
    expect(chapters.route(start.facts)).toEqual(['wood', 'willow', route, second]);
    expect(chapters.guide(start.facts)).toMatchObject({ number: 4, title: 'What the water left' });
    expect(summary(start)).toContain('only warn ' + story.places[route][0]);
    expect(summary(start)).toContain(story.places[second][0] + ' too late');
    expect(summary(start)).not.toMatch(/moonleaf|Elara|eclipse|airship/);
    const ending = play(
      start,
      'fire/listen',
      'west',
      'king/shield',
      'palm',
      'lucen/desk',
      'desk',
      'truth/seal',
      'mara/fuel',
      'anchor',
      'eclipse/divert/follow',
      'leaf',
      'keeper',
      'mercy/face'
    );
    let state = journey.fresh();
    const counts = [];
    for (const event of ending.events) {
      const current = chapters.guide(state.facts);
      expect(current.main.map((p) => p.id)).toContain(event[0]);
      expect(current.reason.length).toBeGreaterThan(20);
      expect(fs.existsSync(path.join(game, 'assets', current.speaker + '.webp'))).toBe(true);
      expect(current.optional.every((p) => p.optional && p.hint && !p.done && !p.locked)).toBe(true);
      state = journey.commit(state, event);
      counts.push(story.crystals(state.facts));
      const restored = journey.restore(journey.encode(state));
      expect(chapters.recap(restored.facts)).toEqual(chapters.recap(state.facts));
      expect(chapters.guide(restored.facts).objective).toBe(chapters.guide(state.facts).objective);
    }
    expect([...new Set(counts)]).toEqual([0, 2, 3, 4, 5, 6, 7]);
    expect(chapters.guide(state.facts)).toMatchObject({
      label: 'Coda',
      main: [],
      optional: [],
      objective: 'The Open Sky',
    });
    expect(chapters.recap(state.facts).map((entry) => entry.zone)).toEqual(chapters.route(state.facts));
  });

  test('the letter, shelter directions and courier signal have independent, reversible consequences', () => {
    const village = play(fork, 'dispatch', 'cael/go/green', 'reed', 'mira/bank', 'secondAsh');
    expect(summary(village)).toContain('Kit, for his sister Ada');
    const withNote = play(village, 'refuge', 'rope', 'marker');
    const city = play(withNote, 'fire/tell', 'west', 'king/shield', 'palm');
    expect(chapters.guide(city.facts).optional[0].hint).toContain('Deliver Kit');
    const sent = play(city, 'ada/camp');
    expect(sent.facts).toMatchObject({ dispatch: true, relief: true, ada: true });
    expect(chapters.guide(sent.facts).objective).toBe(chapters.guide(city.facts).objective);
    expect(sent.history.at(-1).lines.some((line) => line.text.includes('backwards K'))).toBe(true);
    expect(story.epilogue(sent.facts)).toContain('quarry above Ashfinger');
    expect(story.epilogue(play(city, 'ada/home').facts)).toContain('bread hedgehogs');
    const ordinary = play(villages('green'), 'fire/tell', 'west', 'king/shield', 'palm');
    expect(() => play(ordinary, 'ada/camp')).toThrow('Unavailable reply');
    expect(summary(ordinary)).not.toContain('Kit');
    expect(
      play(ordinary, 'ada/home')
        .history.at(-1)
        .lines.some((line) => line.text.includes('backwards K'))
    ).toBe(false);
    const ready = play(sent, 'lucen/vault', 'vault', 'truth/open', 'mara/fuel', 'chime');
    expect(() => play(ready, 'eclipse/signal/follow')).toThrow('Unavailable reply');
    const beyond = play(ready, 'beacon', 'eclipse/signal/follow');
    expect(summary(beyond)).toContain('answering light');
    const end = play(beyond, 'outbox', 'leaf', 'keeper', 'mercy/honest');
    expect(summary(end)).toContain('a bag of letters');
    expect(story.epilogue(end.facts)).toContain('He remembers');
    expect(journey.restore(journey.encode(end))).toEqual(end);
    const rewound = end.events.slice(0, city.events.length).reduce(journey.commit, journey.fresh());
    expect(rewound).toEqual(city);
    expect(summary(rewound)).not.toMatch(/answering light|cart of bread|moonleaf/);
    expect(chapters.guide(rewound.facts).optional.map((p) => p.id)).toEqual(['ada']);
    expect(story.crystals(play(ready, 'beacon', 'eclipse/signal/tune').facts)).toBe(7);
  });

  test.each([
    ['desk', 'letter', 'cost'],
    ['vault', 'cost', 'letter'],
  ])('the final audience remembers the evidence from the %s and whether it made the flight', (room, kept, other) => {
    const city = play(villages('green', false), 'fire/tell', 'west', 'king/shield', 'palm');
    const dock = play(city, 'lucen/' + room, room, 'truth/open');
    const ship = dialogue.open(story.scenes.mara, dock.facts);
    while (!ship.read().options.length) ship.advance();
    expect(ship.read().options.find((opt) => opt.id === 'barge').locked).toMatch(/stayed with her brother/);
    for (const cargo of ['fuel', 'proof']) {
      const ready = play(dock, 'mara/' + cargo, 'chime');
      const { options } = dialogue.open(story.scenes.eclipse, ready.facts).advance();
      expect(options.map((opt) => opt.id)).toEqual([kept, 'divert']);
      if (cargo === 'fuel') expect(options[0].locked).toMatch(/left the .* in Crown City/);
      else expect(options[0].locked).toBeNull();
      expect(() => play(ready, 'eclipse/' + other + '/follow')).toThrow('Unavailable reply');
    }
  });

  test('an old save still works without detours, and visiting a clue late does not undo a rescue', () => {
    const oldSave = JSON.stringify({
      version: 1,
      position: [0, 18, 0],
      events: [
        ['bell'],
        ['copper'],
        ['fox', 'stay'],
        ['ridge', 'watch'],
        ['home'],
        ['bram', 'road'],
        ['cael', 'go', 'ash'],
        ['mill'],
        ['nell', 'rope'],
      ],
    });
    const saved = journey.restore(oldSave);
    expect(saved.facts.saved).toBe('Ashfinger');
    expect(chapters.guide(saved.facts).optional[0].hint).not.toMatch(/free the millers/);
    const late = play(saved, 'sluice');
    expect(chapters.guide(late.facts).objective).toBe(chapters.guide(saved.facts).objective);
    expect(summary(late)).toContain('leave the seed');
    expect(() => play(late, 'nell/water')).toThrow();
    const severed = play(
      late,
      'secondGreen',
      'silt',
      'refuge',
      'owen',
      'fire/listen',
      'west',
      'king/shield',
      'palm',
      'lucen/desk',
      'desk',
      'truth/seal',
      'mara/proof',
      'anchor',
      'eclipse/letter/break'
    );
    expect(story.crystals(severed.facts)).toBe(0);
    expect(chapters.route(severed.facts)).not.toContain('veyra');
    expect(summary(severed)).toContain('nineteen reached the lime kiln');
    const owen = severed.history.find((entry) => entry.id === 'owen');
    expect(owen.lines.map((line) => line.text).join(' ')).toContain('We found her message');
  });
});

describe('Across the Hand', () => {
  test('branches are transactional, topics are single-use, and logs include the selected reply', () => {
    const session = dialogue.open(story.scenes.cael, fork.facts, 'courier');
    for (let i = 0; i < 4; i++) session.advance();
    session.advance('who');
    expect(fork.facts.suspicious).toBeUndefined();
    expect(() => session.result()).toThrow();
    session.advance();
    session.advance();
    expect(session.read().options.map((o) => o.id)).toEqual(['how', 'go']);
    expect(() => session.advance('who')).toThrow();
    session.advance('go');
    session.advance('ash');
    session.advance();
    const result = session.result();
    expect(result.facts).toMatchObject({ first: 'ash', suspicious: true });
    expect(result.lastReply).toBe('Get the mill families out of Ashfinger.');
    expect(result.transcript).toContainEqual({ speaker: 'courier', text: 'Which side of the door are you from?' });
    expect(dialogue.replay(story.scenes.cael, fork.facts, result.selections, 'courier')).toEqual(result);
  });

  test('rejects duplicate, dead and looping reply graphs without freezing', () => {
    const option = { id: 'ask', label: 'Ask', next: 'start' };
    const line = { speaker: 'guide', text: 'Where to?' };
    expect(() => dialogue.validate({ start: [{ ...line, options: [option, option] }] })).toThrow();
    expect(() => dialogue.validate({ start: [{ ...line, next: 'missing' }] })).toThrow();
    expect(() =>
      dialogue.open({ start: [{ ...line, options: [{ ...option, when: () => false }] }] }).read()
    ).toThrow();
    expect(() => dialogue.replay({ start: [{ ...line, next: 'start' }] }, {}, [])).toThrow();
  });

  test('late arrival, missing clues and locked routes cannot be bypassed by replay', () => {
    const start = play(fork, 'cael/go/green');
    expect(() => play(start, 'mill')).toThrow();
    expect(() => play(start, 'reed', 'mira/tide')).toThrow();
    expect(() => play(start, 'reed', 'secondAsh')).toThrow();
    expect(() => play(villages('ash'), 'mira/bank')).toThrow();
    expect(() => play(fork, 'cael/go/ash', 'mill', 'nell/water')).toThrow();
    expect(villages('green').facts).toMatchObject({ saved: 'Greenwake', crew: true, marker: true });
    expect(villages('ash').facts).toMatchObject({ saved: 'Ashfinger', clear: true, owen: true });
    expect(villages('green', false).facts.crew).toBeUndefined();
  });

  test.each(['ash', 'green'])('both allegiances and all endings after visiting %s first', (route) => {
    const start = play(villages(route), 'fire/listen', 'west', 'vents', 'king/steam', 'palm');
    for (const key of ['desk', 'vault']) {
      const city = play(start, 'lucen/' + key, key);
      expect(() => play(city, key === 'desk' ? 'vault' : 'desk')).toThrow();
      for (const oath of ['seal', 'open']) {
        const court = play(city, 'truth/' + oath);
        if (route === 'ash') expect(() => play(court, 'mara/barge')).toThrow();
        const frost = play(court, route === 'green' ? 'mara/barge' : 'mara/proof');
        const seal = oath === 'seal';
        expect(() => play(frost, seal ? 'chime' : 'anchor')).toThrow();
        const ready = play(frost, seal ? 'anchor' : 'chime');
        const prefix = 'eclipse/' + (key === 'desk' ? 'letter' : 'cost') + '/';
        expect(() => play(ready, prefix + (seal ? 'tune' : 'break'))).toThrow();
        const home = play(ready, prefix + (seal ? 'break' : 'tune'));
        expect(home.facts.ending).toBe(seal ? 'severed' : 'crown');
        const crossing = play(ready, prefix + 'follow');
        expect(crossing.facts.zone).toBe('veyra');
        expect(() => play(crossing, 'mercy/face')).toThrow();
        const accord = play(crossing, 'leaf', 'keeper', 'mercy/honest');
        expect(accord.facts.ending).toBe('open');
        expect(journey.restore(journey.encode(accord))).toEqual(accord);
        expect(() => play(accord, 'leaf')).toThrow();
      }
    }
  });

  test('minimum clue path works and choices still have consequences', () => {
    const state = play(
      journey.fresh(),
      'bell',
      'fox/stay',
      'copper',
      'ridge/watch',
      'home',
      'bram/road',
      'cael/go/ash',
      'mill',
      'nell/rope',
      'secondGreen',
      'silt',
      'owen',
      'fire/tell',
      'west',
      'king/shield',
      'palm',
      'lucen/vault',
      'vault',
      'truth/open',
      'mara/fuel',
      'chime'
    );
    expect(() => play(state, 'eclipse/cost/tune')).toThrow();
    const final = play(state, 'eclipse/divert/follow', 'leaf', 'keeper', 'mercy/face');
    expect(story.epilogue(final.facts)).toContain('seed from Crown City');
    expect(journey.restore(journey.encode(final))).toEqual(final);
  });

  test('every objective can be reached on foot, with closed wings physically inaccessible', () => {
    for (const zone of Object.keys(story.places)) {
      for (const left of [true, false]) {
        const f = { zone, first: left ? 'green' : 'ash', key: left ? 'desk' : 'vault', oath: left ? 'seal' : 'open' };
        const area = field.build(f);
        expect(area.free(0, 18)).toBe(true);
        for (const p of area.sites) {
          const blocked = area.gates.some((g) => g.point.id === p.id && p.locked);
          const path = field.route(area, 0, 18, p.x, p.z);
          if (blocked) expect(path).toBeNull();
          else {
            expect(path).not.toBeNull();
            const [x, z] = path.at(-1);
            expect(Math.hypot(p.x - x, p.z - z)).toBeLessThan(2);
            expect(area.free(x, z)).toBe(true);
          }
        }
      }
    }
  });

  test('the direct shortcut grazes a fence but the smoothed sigil route stays clear', () => {
    const area = field.build(journey.fresh().facts);
    expect(area.clear(0, 17, -10, 4.5)).toBe(false);
    let x = 0,
      z = 18;
    for (const [a, b] of field.route(area, x, z, -10, 3, 1.55)) {
      const steps = Math.ceil(Math.hypot(a - x, b - z) / 0.02);
      for (let i = 1; i <= steps; i++) {
        expect(area.free(x + ((a - x) * i) / steps, z + ((b - z) * i) / steps)).toBe(true);
      }
      x = a;
      z = b;
    }
    expect(Math.hypot(x + 10, z - 3)).toBeLessThan(1.56);
  });

  test('bad saves and forged dialogue never become state or markup', () => {
    const good = JSON.parse(journey.encode(fork));
    for (const value of [
      null,
      '',
      'oops',
      'x'.repeat(8193),
      ...[
        {},
        { ...good, position: [0, 999, 0] },
        { ...good, events: [['__proto__']] },
        { ...good, events: [['copper', 'foo']] },
        { ...good, events: [['copper'], ['copper']] },
        { ...good, events: [['fox', '<script>']] },
        { ...good, events: [['mercy', 'honest']] },
        { ...good, events: Array(65).fill(['bell']) },
        { ...good, facts: { ending: 'open' } },
        { ...good, version: 0 },
      ].map((v) => JSON.stringify(v)),
    ]) {
      expect(journey.restore(value)).toEqual(journey.fresh());
    }
    const ui = fs.readFileSync(path.join(game, 'js/main.js'), 'utf8');
    expect(ui).not.toMatch(/innerHTML|insertAdjacentHTML|document\.write|eval\(/);
  });

  test('every graph target, speaker, portrait and voice caption is local and valid', () => {
    for (const graph of Object.values(story.scenes)) {
      expect(graph.start.length).toBeGreaterThan(0);
      for (const line of Object.values(graph).flat()) {
        expect(story.cast[line.speaker]).toBeDefined();
        if (line.next) expect(graph[line.next]).toBeDefined();
        if (line.voice) {
          expect(fs.existsSync(path.join(game, 'assets', line.voice + '.mp3'))).toBe(true);
          const transcript = path.join(game, '../lentmanc_game/assets/audio/en/transcripts', line.voice + '.txt');
          expect(fs.readFileSync(transcript, 'utf8').trim()).toEqual(line.text);
        }
        const choices = line.options || [];
        expect(new Set(choices.map((o) => o.id)).size).toBe(choices.length);
        for (const option of choices) {
          expect(graph[option.next]).toBeDefined();
          if (option.source) expect(story.scenes[option.source]).toBeDefined();
        }
      }
    }
    for (const name of ['aren', 'bram', 'cael', 'mira', 'mara', 'elara', 'edric', 'lucen']) {
      expect(fs.existsSync(path.join(game, 'assets', name + '.webp'))).toBe(true);
    }
    for (const [key, [, image, text]] of Object.entries(story.endings)) {
      expect(fs.existsSync(path.join(game, 'assets', 'ending-' + image + '.webp'))).toBe(true);
      const transcript = path.join(
        game,
        '../lentmanc_game/assets/audio/en/transcripts',
        'narrator_ending_' + key + '.txt'
      );
      expect(fs.readFileSync(transcript, 'utf8').trim()).toEqual(text);
    }
  });
});

describe('Great Adventure II public delivery', () => {
  let server, url;
  beforeAll(async () => {
    const app = express();
    app.set('views', path.join(root, 'views'));
    app.set('view engine', 'pug');
    app.locals.loggedIn = false;
    const source = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
    const start = source.indexOf('const gamesDirectory =');
    vm.runInNewContext(source.slice(start, source.indexOf('// -----------------', start)), {
      fs,
      path,
      __dirname: root,
      app,
      imageSafeStaticGzip: (dir, options) => guardStaticMedia(dir, gzip(dir, options)),
    });
    server = await new Promise((resolve) => {
      const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
    });
    url = 'http://127.0.0.1:' + server.address().port;
  });
  afterAll(() => new Promise((resolve) => server.close(resolve)));
  test('separate listings, relative module base and anonymous static resources', async () => {
    const listing = await (await fetch(url + '/games')).text();
    for (const gameName of ['lentmanc_game', 'lentmanc_game_v2'])
      expect(listing).toContain('href="/games/' + gameName + '/"');
    for (const route of ['/lentmanc_game_v2', '/games/lentmanc_game_v2']) {
      const result = await fetch(url + route);
      expect(result.url).toBe(url + route + '/');
      expect(result.headers.get('set-cookie')).toBeNull();
      expect(await result.text()).toContain('The Great Adventure II');
      const module = await fetch(url + route + '/js/main.js', { method: 'HEAD' });
      expect(module.status).toBe(200);
      expect(module.headers.get('content-type')).toContain('javascript');
    }
  });
  test.each(['courier.glb', 'traveller.glb', 'sky.webp', 'aren.webp', 'aren_intro_mushrooms.mp3'])(
    'local asset %s is available without a session',
    async (name) => {
      const result = await fetch(url + '/games/lentmanc_game_v2/assets/' + name, { method: 'HEAD' });
      expect(result.status).toBe(200);
      expect(result.headers.get('set-cookie')).toBeNull();
      expect(Number(result.headers.get('content-length'))).toBeGreaterThan(0);
    }
  );
  test('no writes, dotfiles or private paths', async () => {
    const base = url + '/games/lentmanc_game_v2/';
    expect((await fetch(base + 'index.html', { method: 'POST' })).status).toBe(404);
    for (const path of ['.env', '..%2f..%2fpackage.json', 'assets/..%2f..%2fprivate_data/anything.webp']) {
      expect((await fetch(base + path)).status).toBe(404);
    }
  });
});
