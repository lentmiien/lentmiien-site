const { World } = require('../../../services/bellward/world');
const { zones } = require('../../../services/bellward/catalog');
const { createEnemy, senses, updateEnemy, residents, TICK_MS } = require('../../../services/bellward/actors');
const {
  direction,
  distance,
  clearLine,
  free,
  walk,
  ground,
  pathX,
  woodland,
  perimeter,
  inside
} = require('../../../multiplayer/bellward/js/field');

const court = {
  outline: [
    [-20, -20],
    [20, -20],
    [20, 20],
    [-20, 20]
  ],
  solids: []
};
const trunk = { x: 0, z: 2, radius: 0.35, height: 4 };
const withCover = { ...court, solids: [trunk] };
const visitor = { id: 1, job: 'Bulwark', xp: { Bulwark: 0 }, x: 0, z: 4, loudUntil: 0, safeUntil: 0 };
function stationary(field = 'downs', id = 3) {
  const e = createEnemy(field, id);
  return Object.assign(e, { x: 0, z: 0, angle: 0, home: { ...e.home, x: 0, z: 0, angle: 0 }, wait: Infinity });
}

test.each(Object.keys(zones))('the %s perimeter faces out and leaves trail openings clear', (field) => {
  const zone = zones[field],
    rim = perimeter(zone);
  const routes = zone.sites.filter((s) => s.kind === 'trail');
  expect(rim.length).toBeGreaterThan(0);
  expect(
    rim.every(
      ({ x, z, nx, nz }) =>
        !inside(zone.outline, x + 0.2 * nx, z + 0.2 * nz) && inside(zone.outline, x - 0.2 * nx, z - 0.2 * nz)
    )
  ).toBe(true);
  for (const s of routes) {
    expect(Math.min(...rim.map((o) => distance(s, o) - o.span * 0.5))).toBeGreaterThanOrEqual(s.halfWidth || 3.7);
  }
});

test('the orbit rotates and normalizes only the horizontal input', () => {
  const east = direction(0, -1, Math.PI / 2);
  expect(east.x).toBeCloseTo(1);
  expect(east.z).toBeCloseTo(0);
  for (let angle = 0; angle <= Math.PI * 2; angle += 0.11) {
    const v = direction(1, -1, angle);
    expect(Math.hypot(v.x, v.z)).toBeCloseTo(1);
  }
  expect(Math.hypot(...Object.values(direction(0, 0, 2)))).toBe(0);
});

test('Oakfold Rise continues the road and ground through both trail mouths', () => {
  const rise = zones.rise;
  expect(
    rise.sites
      .filter((s) => s.to)
      .map((s) => s.to)
      .sort()
  ).toEqual(['downs', 'wood']);
  for (const road of rise.sites.filter((s) => s.to)) {
    const other = zones[road.to].sites.find((s) => s.to === 'rise');
    expect(road.nz).toBe(-other.nz);
    for (const offset of [-6, -3, 0, 3, 6]) {
      expect(pathX('rise', road.z + offset)).toBeCloseTo(pathX(road.to, other.z + offset), 6);
      for (let x = -5; x <= 5; x++) {
        expect(ground('rise', x, road.z + offset)).toBeCloseTo(ground(road.to, x, other.z + offset), 6);
      }
    }
  }
});

test('pasture gives way to mixed cover then a pine wood, with a continuous change in light', () => {
  const trees = zones.rise.solids.filter((s) => s.kind === 'pine' || s.kind === 'oak');
  const parts = [1, 0, -1].map((i) => trees.filter((s) => Math.floor((s.z + 22) / 44) === i));
  const [south, middle, north] = parts;
  expect(south.length).toBeGreaterThan(0);
  expect(middle.length).toBeGreaterThan(south.length);
  expect(north.length).toBeGreaterThan(middle.length);
  expect(south.every((s) => s.kind === 'oak')).toBe(true);
  expect(new Set(middle.map((s) => s.kind)).size).toBe(2);
  expect(north.filter((s) => s.kind === 'pine').length).toBeGreaterThan(north.length / 2);
  expect([66, 58, 0, -58, -66].map(woodland)).toEqual([0, 0, 0.5, 1, 1]);
  for (let z = 66; z > -66; z--) {
    expect(woodland(z - 1) - woodland(z)).toBeGreaterThanOrEqual(0);
    expect(woodland(z - 1) - woodland(z)).toBeLessThan(0.014);
  }
});

test('corner movement slides along a thin rail without tunnelling', () => {
  const zone = { ...court, solids: [{ x: 2, z: 0, width: 0.2, depth: 12, height: 1.1 }] };
  const p = { x: 0, z: 0 };
  walk(zone, p, 5, 3);
  expect(p.z).toBeCloseTo(3);
  expect(p.x).toBeLessThan(1.56);
  expect(free(zone, p.x, p.z)).toBe(true);
  expect(clearLine(zone, p, { x: 3, z: 3 })).toBe(false);
});

test.each(Object.keys(zones))('%s field has traversable meetings, roads and patrols', (field) => {
  const world = new World();
  const zone = zones[field];
  const people = world.people[field];
  for (const s of zone.sites) {
    if (s.to) {
      for (let i = -12; i <= 12; i++) {
        const side = (s.halfWidth * i) / 12;
        const x = -s.nz * side,
          z = s.nx * side;
        expect(free(zone, s.x - s.nx * 0.1 + x, s.z - s.nz * 0.1 + z)).toBe(true);
        expect(free(zones[s.to], s.arrivalX + x, s.arrivalZ + z)).toBe(true);
      }
    } else expect(free(zone, s.x, s.z)).toBe(true);
  }
  const enemies = world.foes[field];
  const stops = new Set();
  let blocked = false;
  for (let now = 0; now < 60000; now += TICK_MS) {
    residents(zone, people, [], now);
    for (const person of people) if (person.wait > now) stops.add(person.name + '-' + person.next);
    for (const e of enemies) updateEnemy(zone, e, [], now);
    for (const actor of [...people, ...enemies]) {
      if (!free(zone, actor.x, actor.z, 0.3) || !Number.isFinite(ground(field, actor.x, actor.z))) blocked = true;
    }
  }
  expect(blocked).toBe(false);
  expect(stops.size).toEqual(people.reduce((n, p) => n + (p.route?.length || 0), 0));
  for (const e of enemies) expect(e.course).toBeGreaterThan(6);
});

test('a walking resident stops, faces a visitor, then carries on', () => {
  const pell = new World().people.downs[0];
  const initial = { ...pell };
  residents(zones.downs, [pell], [], 5000);
  expect(distance(initial, pell)).toBeGreaterThan(0.2);
  const stop = { ...pell };
  residents(zones.downs, [pell], [{ x: pell.x + 1, z: pell.z }], 5250);
  expect(pell.angle).toBeCloseTo(Math.PI / 2);
  expect(distance(stop, pell)).toBe(0);
  residents(zones.downs, [pell], [], 5500);
  expect(distance(stop, pell)).toBeGreaterThan(0.2);
});

test('hares never initiate, copperbacks see a forward cone through clear air', () => {
  const boar = stationary();
  expect(senses(court, stationary('downs', 0), visitor, 5000)).toBe(false);
  expect(senses(court, boar, visitor, 5000)).toBe(true);
  expect(senses(withCover, boar, visitor, 5000)).toBe(false);
  for (const sign of [-1, 1]) {
    expect(senses(court, boar, { ...visitor, x: sign * 4 }, 5000)).toBe(true);
    expect(senses(court, boar, { ...visitor, x: sign * 5 }, 5000)).toBe(false);
  }
  expect(senses(court, boar, { ...visitor, z: -1 }, 5000)).toBe(false);
  expect(senses(court, boar, { ...visitor, z: 0 }, 5000)).toBe(true);
  expect(senses(court, boar, { ...visitor, z: 8.01 }, 5000)).toBe(false);
  expect(senses(court, boar, { ...visitor, safeUntil: 5001 }, 5000)).toBe(false);
  expect(senses(court, boar, visitor, 1500)).toBe(false);
});

test('walking and stopping cancel a moth warning, a running player is pursued', () => {
  const moth = stationary('wood', 0);
  const player = { ...visitor, z: -5 };
  updateEnemy(court, moth, [player], 3000);
  expect(moth.phase).toBe('roam');
  player.loudUntil = 3470;
  updateEnemy(court, moth, [player], 3250);
  expect(moth).toMatchObject({ phase: 'notice', watch: 1 });
  updateEnemy(court, moth, [player], 3500);
  expect(moth).toMatchObject({ phase: 'roam', watch: null });
  player.loudUntil = 5500;
  for (let t = 3750; t < 4750; t += 250) {
    updateEnemy(court, moth, [player], t);
    expect(moth.phase).toBe('notice');
  }
  updateEnemy(court, moth, [player], 4750);
  expect(moth).toMatchObject({ phase: 'pursue', focus: 1, watch: null });
});

test('the Hart warns, chooses the closer eligible player, strikes, then visibly withdraws', () => {
  const hart = stationary('wood', 3);
  const strike = jest.fn();
  const player = { ...visitor, z: 7 };
  const second = { ...visitor, id: 2, z: 7.05 };
  updateEnemy(court, hart, [second], 3000, strike);
  expect(hart.phase).toBe('roam');
  second.z = 6;
  for (let t = 3250; t <= 5750; t += 250) updateEnemy(court, hart, [player, second], t, strike);
  expect(strike).toHaveBeenCalledTimes(1);
  expect(strike).toHaveBeenCalledWith(second);
  expect(hart.phase).toBe('strike');
  second.z = 35;
  updateEnemy(court, hart, [player, second], 6000, strike);
  expect(hart).toMatchObject({ phase: 'return', focus: null, trail: expect.any(Array) });
  const start = hart.z;
  updateEnemy(court, hart, [], 6250, strike);
  expect(hart.z).toBeGreaterThan(0);
  expect(hart.z).toBeLessThan(start);
  for (let t = 6500; t < 8000; t += 250) updateEnemy(court, hart, [], t, strike);
  expect(hart).toMatchObject({ phase: 'roam', z: 0, x: 0, trail: [] });
  expect(strike).toHaveBeenCalledTimes(1);
});

test('authoritative movement generates footfall noise. No client flag can claim stealth at running speed', () => {
  const world = new World();
  const run = { x: 0, z: -1, action: '' };
  world.play('a', run, 0);
  const actor = world.characters.get('a');
  Object.assign(actor, { zone: 'wood', x: -11, z: 24 });
  const moth = world.foes.wood[0];
  moth.wait = Infinity;
  world.play('a', { ...run, walk: true }, 3000);
  expect(actor.z).toBeCloseTo(24 - 1.65 / 4);
  expect(actor.loudUntil).toBe(0);
  world.play('a', run, 3250);
  expect(actor.z).toBeCloseTo(24 - 1.65 / 4 - 1.5);
  expect(moth.phase).toBe('roam');
  world.play('a', { ...run, walk: true }, 3500);
  expect(moth.phase).toBe('notice');
  world.play('a', { ...run, walk: true }, 3750);
  expect(moth.phase).toBe('roam');
});

test('battle cues and selected targets stay in the current field and expire', () => {
  const world = new World();
  const idle = { action: '', x: 0, z: 0 };
  for (const id of ['a', 'b', 'c']) world.play(id, idle, 1000);
  for (const id of ['a', 'b']) Object.assign(world.characters.get(id), { zone: 'downs', x: 1, z: 60 });
  const reject = world.play('a', { ...idle, action: 'attack', target: 'wood-0-1' }, 1250);
  expect(reject.state.me.target).toBeNull();
  const select = world.play('a', { ...idle, action: 'skill', target: 'downs-0-1' }, 1500);
  const hit = { source: 1, target: 'downs-0-1', action: 'guard', amount: 18 };
  expect(select.state.events[0]).toMatchObject(hit);
  expect(world.play('b', idle, 1500).state.events[0]).toMatchObject(hit);
  expect(world.play('c', idle, 1500).state.events).toEqual([]);
  expect(world.play('b', idle, 3000).state.events.some((e) => e.action === 'guard')).toBe(false);
});

test('the Hart can attack first without moving through the courier, who can still flee', () => {
  const world = new World();
  const idle = { x: 0, z: 0, action: '' };
  world.play('traveller', idle, 0);
  const player = world.characters.get('traveller');
  const hart = world.foes.wood[3];
  Object.assign(player, { zone: 'wood', x: 0, z: -29.5 });
  hart.wait = Infinity;
  let struck = false;
  for (let t = 2000; t < 5000; t += 250) {
    const { state } = world.play('traveller', idle, t);
    if (state.events.some((e) => e.source === hart.key && e.target === player.id)) struck = true;
    expect(state.me.target).toBeNull();
    expect(distance(player, hart)).toBeGreaterThanOrEqual(1.95);
  }
  expect(struck).toBe(true);
  expect(player.hp).toBeLessThan(78);
  for (let t = 5000; t <= 5750; t += 250) {
    world.play('traveller', { ...idle, z: -1 }, t);
    expect(distance(player, hart)).toBeGreaterThanOrEqual(1.95);
  }
  for (let t = 6000; t <= 10000; t += 250) world.play('traveller', { ...idle, z: 1 }, t);
  expect(player.zone).toBe('wood');
  expect(hart.focus).toBe(player.id);
  expect(distance(hart, hart.home)).toBeGreaterThan(15);
  for (let t = 10250; t <= 26000; t += 250) world.play('traveller', { ...idle, z: 1 }, t);
  expect(hart.focus).toBeNull();
  expect(distance(player, hart)).toBeGreaterThan(28);
});

test('a crowd cannot push a roaming resident away from the route', () => {
  const pell = new World().people.downs[0];
  residents(zones.downs, [pell], [], 5000);
  const anchor = { ...pell };
  for (let t = 5250; t < 10000; t += 250) {
    residents(zones.downs, [pell], [{ x: pell.x - 0.15, z: pell.z }], t);
    expect(distance(anchor, pell)).toBeLessThan(0.82);
  }
  expect(distance(anchor, pell)).toBeGreaterThan(0.2);
  for (let t = 10000; t < 16750; t += 250) residents(zones.downs, [pell], [], t);
  expect(pell.next).not.toBe(anchor.next);
});

test('a peaceful hare makes room for boots without leaving its nest or starting combat', () => {
  const hare = stationary('downs', 0);
  const actor = { ...visitor, z: 0.1 };
  const strike = jest.fn();
  updateEnemy(court, hare, [actor], 3000, strike);
  expect(hare.z).toBeLessThan(0);
  for (let t = 3250; t < 8500; t += 250) {
    actor.z = hare.z + 0.1;
    updateEnemy(court, hare, [actor], t, strike);
    expect(distance(hare, hare.home)).toBeLessThanOrEqual(1.75);
  }
  expect(hare).toMatchObject({ phase: 'roam', watch: null, focus: null });
  expect(strike).not.toHaveBeenCalled();
});

test('lock bearing is independent of orbit, follows a moving target and stops before passing it', () => {
  const { lockedDirection } = require('../../../multiplayer/bellward/js/field');
  const p = { x: 4, z: -2 };
  for (let i = 0; i < 32; i++) {
    const t = (i * Math.PI) / 16;
    const e = { x: p.x + 7 * Math.sin(t), z: p.z + 7 * Math.cos(t) };
    const forward = lockedDirection(0, -1, p, e, 1.1, false);
    const right = lockedDirection(1, 0, p, e, 1.1, false);
    expect(forward.x).toBeCloseTo(Math.sin(t));
    expect(forward.z).toBeCloseTo(Math.cos(t));
    expect(forward.x * right.x + forward.z * right.z).toBeCloseTo(0);
    const back = lockedDirection(0, 1, p, e, 1.1, false);
    expect(back.x).toBeCloseTo(-forward.x);
    expect(back.z).toBeCloseTo(-forward.z);
    const near = { x: p.x + 1.3 * Math.sin(t), z: p.z + 1.3 * Math.cos(t) };
    const approach = lockedDirection(0, -1, p, near, 1.1, false);
    expect(distance(near, { x: p.x + 1.5 * approach.x, z: p.z + 1.5 * approach.z })).toBeCloseTo(1.1);
  }
});
