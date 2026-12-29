const H = require('../../../multiplayer/emberwake/js/homestead');
const { createHash } = require('node:crypto');
const D = require('../../../multiplayer/emberwake/js/data');
const State = require('../../../services/emberwake/state');
const { Simulation } = require('../../../services/emberwake/simulation');
const highwater = require('./fixtures/highwater-v6.json');
const { beforeAfterglow } = require('./legacy');
const laterRealms = ['ash', 'frost', 'spire', 'ink', 'cap', 'bone', 'arena', 'hub', 'delta', 'ruin', 'treasury', 'hollow', ...Object.keys(D.orrery.routes)];

test('the Highwater checkpoint retains every original block ID and all eight edited realms', () => {
  // Synthetic checkpoint and ordered catalog fingerprint from f88e95db, before widening.
  const keys = D.blocks.slice(0, 256).map(block => block.key);
  expect(createHash('sha256').update(JSON.stringify(keys)).digest('hex'))
    .toBe('15ddcc991aa17f3b487e48c78d9045158daa8d1c39f8d86d8ad4c599046be9f5');
  const sea = new Simulation(State.decode(JSON.stringify(highwater)));
  for (const [name, { world }] of Object.entries(sea.realms)) {
    if (laterRealms.includes(name)) {
      expect(world.serialize()).toEqual({});
      continue;
    }
    expect(world.get(45, 1, 47)).toBe(0);
    expect(world.get(46, 79, 47)).toBe(D.ids.chair);
    expect(world.turnsAt(46, 79, 47)).toBe(3);
    expect(world.get(47, 79, 47)).toBe(D.ids.orchidLamp);
  }
  const saved = JSON.parse(sea.checkpoint());
  expect(saved.version).toBe(15);
  expect(saved.crew[0].data.homestead).toEqual(H.fresh());
  for (const realm of laterRealms) expect(saved[realm]).toEqual(State.initial(1)[realm]);
  expect(saved.crew[0].data.quest).toMatchObject({ godTide: false, sunMantle: false, eclipseRing: false });
  const { ash, frost, ...original } = beforeAfterglow(saved);
  delete original.crew[0].data.homestead;
  expect(original.eventSite).toEqual(State.initial(1).eventSite);
  expect(original.crew[0].data.eventProgress).toBeNull();
  expect(original.derby).toBeNull();
  delete original.derby;
  delete original.eventSite;
  delete original.crew[0].data.eventProgress;
  expect(original.crew[0].data.quest.starBreaker).toBe(false);
  delete original.crew[0].data.quest.starBreaker;
  expect({ ...original, version: 6 }).toEqual(highwater);
});

test('16-bit storage includes air and fits the final tile without accepting overflow', () => {
  const cells = D.createChunk();
  expect(cells).toBeInstanceOf(Uint16Array);
  expect(cells).toHaveLength(20480);
  cells[20479] = D.C.maxBlockId;
  expect(cells[20479]).toBe(65535);
  expect(D.atlasLayout(256)).toEqual({ columns: 8, width: 128, height: 512 });
  expect(D.atlasLayout(257)).toEqual({ columns: 8, width: 128, height: 528 });
  expect(D.atlasLayout(65536)).toEqual({ columns: 256, width: 4096, height: 4096 });
  expect(() => D.atlasLayout(65537)).toThrow(RangeError);
});

test('unregistered and out-of-range IDs cannot wrap into valid edits', () => {
  const sea = new Simulation(State.initial(74913));
  for (const id of [-1, 1.5, D.blocks.length, 65536]) {
    expect(sea.world.set(47, 79, 47, id)).toBe(false);
    const saved = structuredClone(highwater);
    saved.deep.edits['2,2'][0][1] = id;
    expect(() => State.decode(JSON.stringify(saved))).toThrow('Invalid Emberwake checkpoint');
  }
});

test('wide catalog IDs survive live edits, chart sampling, replication, remeshing and reload', () => {
  jest.isolateModules(() => {
    // Extend only this module graph through the first atlas width change.
    const pack = require('../../../multiplayer/emberwake/js/descent-catalog');
    for (let id = pack.firstBlock + pack.blocks.length; id <= 2057; id++) {
      pack.blocks.push(['fixture' + id, 'Fixture', '#123456']);
    }
    const catalog = require('../../../multiplayer/emberwake/js/data');
    const { mesh } = require('../../../multiplayer/emberwake/js/mesher');
    const codec = require('../../../services/emberwake/state');
    const { Simulation } = require('../../../services/emberwake/simulation');
    const sea = new Simulation(codec.decode(JSON.stringify(highwater)));
    const ids = [catalog.ids.redPumice, catalog.ids.fixture2057];
    expect(ids).toEqual([256, 2057]);
    for (const { world, shared } of Object.values(sea.realms)) {
      if (['arena', 'hub', 'ruin', 'treasury', 'hollow'].includes(world.realm)) {
        for (const id of ids) expect(world.set(40, 79, 40, id)).toBe(false);
        continue;
      }
      ids.forEach((id, i) => {
        const x = 40 + i;
        expect(world.set(x, 79, 40, id)).toBe(true);
        shared.placed[x + ',79,40'] = id;
        expect(world.get(x, 79, 40)).toBe(id);
        expect(world.mapColumn(x, 40)).toMatchObject({ h: 79, color: i ? '#123456' : catalog.items.redPumice.color });
      });
      world.chunks.clear();
      expect(world.get(40, 79, 40)).toBe(256);
    }
    const delta = sea.takeDelta();
    const restored = new Simulation(codec.decode(sea.checkpoint()));
    for (const [name, { world, shared }] of Object.entries(restored.realms)) {
      if (['arena', 'hub', 'ruin', 'treasury', 'hollow'].includes(name)) {
        expect(delta[name].blocks).toEqual([]);
        expect(shared.placed).toEqual({});
        continue;
      }
      expect((name === 'home' ? delta : delta[name]).blocks)
        .toEqual([[40, 79, 40, 256, 256], [41, 79, 40, 2057, 2057]]);
      expect(world.get(40, 79, 40)).toBe(256);
      expect(world.get(41, 79, 40)).toBe(2057);
      expect(shared.placed['41,79,40']).toBe(2057);
      expect(world.get(47, 79, 47)).toBe(laterRealms.includes(name) ? 0 : 255);
    }
    const { uvs } = mesh(restored.world, 2, 2, 79);
    expect(catalog.atlas.columns).toBe(16);
    // Two adjacent cubes expose five faces each, before the old chair and lamp.
    const tiles = [[0, 16], [9, 128]];
    for (const [i, [column, row]] of tiles.entries()) {
      expect(uvs[i * 5 * 8]).toBeCloseTo((column * 16 + .5) / catalog.atlas.width, 6);
      expect(uvs[i * 5 * 8 + 1]).toBeCloseTo(1 - (row * 16 + 15.5) / catalog.atlas.height, 6);
    }
  });
});

test('the Orrery keeps the original Circuit IDs and gives each world its own permanent nine-block span', () => {
  expect(D.ids.pocketOrgan).toBe(565);
  const ids = ['rime', 'wisp', 'cairn', 'silk', 'gale', 'rust', 'veil', 'thorn', 'void'];
  const kinds = ['Ground', 'Rock', 'Stem', 'Leaf', 'Ore', 'Tile', 'Lamp', 'Portal', 'Trophy'];
  expect(D.blocks.slice(566, 647).map(b => b.key)).toEqual(ids.flatMap(id => kinds.map(kind => id + kind)));
  expect(D.blocks.slice(647, 654).map(b => b.key)).toEqual([
    'hollowRock', 'hollowFloor', 'hollowSeam', 'assayDesk', 'hollowPortal', 'gemheartLamp', 'opalineBasalt'
  ]);
});
