const D = require('../../../multiplayer/emberwake/js/data');
const W = require('../../../multiplayer/emberwake/js/world');
const Chart = require('../../../multiplayer/emberwake/js/cartography');
const { Encounters } = require('../../../multiplayer/emberwake/js/actors');
const { Game, fresh } = require('../../../multiplayer/emberwake/js/game');
const seed = 741092;
const reach = (s = seed) => new W.World(s, {}, undefined, 'reach');

function walkable(w, x, y, z) {
  return w.solid(x, y - 1, z) && !w.solid(x, y, z) && !w.solid(x, y + 1, z);
}
test('the five climate districts share a large seeded continent, river and rim', () => {
  const w = reach(),
    other = reach(82),
    repeat = reach();
  expect(w.regions).toHaveLength(5);
  for (const site of w.regions) {
    expect(w.islandAt(site.x, 30, site.z)).toBe(site);
    const cx = Math.floor(site.x / 16),
      cz = Math.floor(site.z / 16);
    expect(w.generate(cx, cz)).toEqual(repeat.generate(cx, cz));
    expect(Buffer.copyBytesFrom(w.generate(cx, cz)).equals(Buffer.copyBytesFrom(other.generate(cx, cz)))).toBe(false);
  }
  // Count the contiguous dry area on a terrain sample grid. A submerged ford
  // or a coastal rock doesn't meaningfully split the playable continent.
  const dry = new Set();
  for (let z = -480; z <= 480; z += 8)
    for (let x = -480; x <= 480; x += 8) {
      if (w.surfaceHeight(x, z) >= D.C.sea) dry.add(x + ',' + z);
    }
  const reached = new Set(['0,0']),
    queue = [[0, 0]];
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i];
    for (const [dx, dz] of [
      [8, 0],
      [-8, 0],
      [0, 8],
      [0, -8]
    ]) {
      const coord = [x + dx, z + dz],
        k = coord.join(',');
      if (dry.has(k) && !reached.has(k)) {
        reached.add(k);
        queue.push(coord);
      }
    }
  }
  expect(reached.size * 64).toBeGreaterThan(420000);
  expect(reached.size / dry.size).toBeGreaterThan(0.96);
  expect(w.surfaceHeight(52 + 45 * Math.sin(270 / 61) + 11 * Math.sin(270 / 26), 270)).toBeLessThan(
    D.C.sea
  );
  expect(w.inBounds(543, 77, -543)).toBe(true);
  expect(w.inBounds(544, 77, 0)).toBe(false);
  expect(w.limits.warning).toBeLessThan(w.limits.danger);
  expect(w.limits.danger).toBeLessThan(w.limits.border);
});
test('all seventeen charts have protected keystones and reciprocal crossings up to the sealed Orrery arches', () => {
  const charts = Object.keys(W.realms.names).map(name => new W.World(seed, {}, undefined, name));
  for (const w of charts) {
    const p = w.gateArrival(),
      g = w.gates[0];
    expect(walkable(w, p.x, Math.floor(p.y), p.z)).toBe(true);
    expect(Math.hypot(p.x - g.x - 0.5, p.z - g.z - 0.5)).toBeLessThan(D.C.reach);
    for (const gate of w.gates) {
      const { x, y, z, future } = gate;
      expect(w.get(x, y, z)).toBe(future ? D.ids.dormantGate : D.ids.reachGate);
      for (const layer of [1, y, D.C.height - 1]) {
        expect(w.set(x + 8, layer, z, D.ids.brick)).toBe(false);
        expect(w.set(x, layer, z, 0)).toBe(false);
      }
      const inCourt = gate.guarded && !!(W.realms.afterglow[w.realm] || W.realms.understory[w.realm]);
      expect(w.set(x + 9, D.C.height - 1, z, D.ids.brick)).toBe(!inCourt && !['arena', 'hub'].includes(w.realm));
    }
  }
  const dormant = charts.flatMap(w => w.gates.filter(g => g.future).map(g => [w.realm, g.id, g.guarded]));
  expect(dormant).toEqual(['rime', 'wisp', 'cairn', 'silk', 'gale', 'rust', 'veil', 'thorn', 'void', 'devourer']
    .map(id => ['hub', id, undefined]));
  for (const w of charts) {
    for (const gate of w.gates.filter(g => g.destination)) {
      const next = charts.find(nextWorld => nextWorld.realm === gate.destination.realm);
      const arrival = next.gates.find(g => g.id === gate.destination.gate);
      expect(arrival.destination).toEqual({ realm: w.realm, gate: gate.id });
    }
  }
});
test('migration berths preserve a previous building and base, and stay stable after further edits', () => {
  const initial = new W.World(seed),
    target = initial.gates[0],
    treasure = initial.wayCaches[1];
  const ck = initial.chunkKey(target.x, target.z),
    index = initial.index(target.x, target.y, target.z);
  const edits = { [ck]: [[index, D.ids.royalRug]] },
    bases = [{ x: treasure.x, z: treasure.z }];
  const layout = W.realms.homeLayout(edits, bases);
  expect(W.realms.validHomeLayout(layout)).toBe(true);
  expect(
    W.realms.validHomeLayout([
      [0, 0],
      [0, 1],
      [0, 0],
      [0, 0]
    ])
  ).toBe(false);
  const migrated = new W.World(seed, edits, undefined, 'home', layout);
  expect(migrated.get(target.x, target.y, target.z)).toBe(D.ids.royalRug);
  expect(migrated.isSacred(target.x, target.z)).toBe(false);
  const moved = migrated.wayCaches[1];
  expect(Math.hypot(moved.x - bases[0].x, moved.z - bases[0].z)).toBeGreaterThan(76);
  expect(W.realms.homeClue(W.realms.caches.home[1], layout)).toContain(moved.x + ', ' + moved.z);
  const restored = new W.World(seed, migrated.serialize(), undefined, 'home', layout);
  expect(restored.wayCaches).toEqual(migrated.wayCaches);
  expect(restored.gates).toEqual(migrated.gates);
});
test('each personal home seal is reachable by swimming through a visible survey wreck', () => {
  const w = new W.World(seed);
  for (const cache of w.wayCaches) {
    const [x, y, z] = cache.chest;
    expect(w.waterAt(x, y, z)).toBe(true);
    expect(w.get(x, y, z)).toBe(D.ids.wayCoffer);
    expect(cache.loot).toEqual({ [cache.id]: 1 });
    expect(w.ray({ x: x + 0.5, y: y + 0.6, z: z + 4.5 }, { x: 0, y: 0, z: -1 })?.id).toBe(D.ids.wayCoffer);
    expect(w.top(cache.x + 3, cache.z)).toBeGreaterThan(D.C.sea + 2);
  }
});
function connectedVault(w, cave) {
  const [ex, , ez] = cave.entrance,
    [cx, cy, cz] = cave.chamber;
  const queue = [cave.entrance],
    seen = new Set([cave.entrance.join(',')]);
  for (let i = 0; i < queue.length; i++) {
    const [x, y, z] = queue[i];
    if (Math.abs(x - cx) <= 1 && Math.abs(z - cz) <= 1 && y === cy) return true;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ])
      for (const dy of [0, -1, 1]) {
        const p = [x + dx, y + dy, z + dz],
          k = p.join(',');
        if (
          p[0] < ex - 3 ||
          p[0] > cx + 5 ||
          p[2] < ez - 7 ||
          p[2] > ez + 24 ||
          seen.has(k) ||
          !walkable(w, ...p)
        )
          continue;
        seen.add(k);
        queue.push(p);
      }
  }
  return false;
}
test.each([1, 741092])(
  'all five mine passages have walkable entrances and traversable ramps, seed %d',
  (s) => {
    const w = reach(s);
    for (const c of w.networks) {
      expect(walkable(w, ...c.entrance)).toBe(true);
      expect(connectedVault(w, c)).toBe(true);
      expect(c.paths.length).toBeGreaterThan(1);
      const [x, y, z] = c.chamber;
      expect(w.get(x, y - 1, z + 1)).toBe(D.ids.opalSeam);
      expect(w.get(x + 1, y - 1, z + 1)).toBe(D.ids.cobaltSeam);
    }
    for (const cache of w.wayCaches) {
      expect(w.get(...cache.chest)).toBe(D.ids.wayCoffer);
      expect(Object.keys(cache.loot).every((id) => D.items[id])).toBe(true);
    }
  }
);
test('a Reach edit changes the Reach chart, survives chunk eviction and leaves the home chart independent', () => {
  const w = reach(),
    home = new W.World(seed),
    x = 481,
    z = 200,
    y = 30;
  const old = Chart.color(w, x, z),
    beforeHome = Chart.color(home, x, z);
  expect(w.set(x, y, z, D.ids.opalMosaic)).toBe(true);
  expect(Chart.color(w, x, z)).not.toEqual(old);
  w.unload(0, 0, 1);
  expect(w.chunks.size).toBe(0);
  const reloaded = new W.World(seed, w.serialize(), undefined, 'reach');
  expect(reloaded.mapColumn(x, z).h).toBe(y);
  expect(reloaded.chunks.size).toBe(0);
  expect(home.get(x, y, z)).toBe(0);
  expect(Chart.color(home, x, z)).toEqual(beforeHome);
});
test('exposed fumaroles damage within the plume, and capping or mining the vent cools it', () => {
  const w = reach();
  expect(w.survey.vents).toHaveLength(8);
  for (const v of w.survey.vents) {
    const { x, y, z } = v;
    expect(w.hazardAt(x + 0.5, y + 1, z + 0.5)?.damage).toBe(18);
    expect(w.hazardAt(x + 0.5, y + 6, z + 0.5)).toBeNull();
    expect(w.hazardAt(x + 4, y + 1, z)).toBeNull();
    w.set(x, y + 1, z, D.ids.brick);
    expect(w.hazardAt(x + 0.5, y + 2, z + 0.5)).toBeNull();
    w.set(x, y + 1, z, 0);
    w.set(x, y, z, 0);
    expect(w.hazardAt(x + 0.5, y + 1, z + 0.5)).toBeNull();
  }
});
test('wardens telegraph lethal hits, target the nearest visitor and award horn loot when defeated', () => {
  const w = reach(),
    region = w.regions.find((r) => r.id === 'reachCrown');
  const sailor = () => {
    const state = fresh(seed);
    state.realm = 'reach';
    const g = new Game(state, w);
    g.paused = false;
    return g;
  };
  const a = sailor(),
    b = sailor();
  Object.assign(a.state.player, { x: region.x, y: 60, z: region.z });
  const enc = new Encounters(a);
  enc.step(0.05);
  const actor = enc.actors.find((c) => c.alive);
  expect(actor.species.name).toBe('Cinder warden');
  expect(a.state.expedition.creatures[actor.id].health).toBe(10);
  Object.assign(b.state.player, { x: actor.x, y: actor.y + 0.01, z: actor.z, health: 19 });
  enc.step(0.05, [a, b]);
  expect(b.message).toContain('draws back');
  expect(b.state.player.health).toBe(19);
  a.state.time += 1;
  enc.step(0.05, [a, b]);
  expect(b.state.player.health).toBe(0);
  expect(a.state.player.health).toBe(100);
  // A survivor who strikes the same target receives a single drop.
  enc.target = () => actor;
  a.state.hotbar[0] = 'wardPike';
  a.state.inventory.wardPike = 1;
  a.state.selected = 0;
  expect(enc.hit()).toBe(true);
  expect(a.state.expedition.creatures[actor.id].health).toBe(3);
  a.state.time += 1;
  expect(enc.hit()).toBe(true);
  expect(a.state.inventory.wardenHorn).toBe(1);
  expect(a.state.expedition.creatures[actor.id].respawn).toBe(a.state.time + 300);
});
